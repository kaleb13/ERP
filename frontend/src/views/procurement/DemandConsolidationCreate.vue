<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Layers, ListChecks, MoreVertical, ChevronDown, ChevronRight, Save } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  fieldProblems,
  focusProblemTarget,
  rowTargets,
  useProblemChecklist,
  type ChecklistProblem
} from '../../composables/useProblemChecklist';
import { formatDisplayDate } from '../../utils/dateFormat';
import {
  demandConsolidationsStore,
  demandConsolidationLinesStore,
  type ConsolidationBasis,
  consolidationBasisOptions,
  getConsolidatableRequisitionLines,
  generateConsolidationCode
} from './demandConsolidationData';
import {
  getRequisitionById,
  getRequisitionLineById,
  getLineOpenQuantity,
  entityOptions,
  procurementUnitOptions,
  categoryOptions,
  currencyOptions,
  getDepartmentLabel,
  formatMoney
} from './purchaseRequisitionData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existingWorksheet = computed(() =>
  editId.value !== null
    ? demandConsolidationsStore.value.find((w) => w.id === editId.value) ?? null
    : null
);

const isSaved = ref(isEditMode.value);
const isDraftState = ref(
  Boolean(existingWorksheet.value && existingWorksheet.value.consolidation_status_lookup_value_id === 'draft')
);
const activeTab = ref<'details' | 'lines'>('details');
const isNotesOpen = ref(false);

const todayIso = () => new Date().toISOString().split('T')[0];

const form = ref({
  name: existingWorksheet.value?.name ?? '',
  basis_lookup_value_id: (existingWorksheet.value?.basis_lookup_value_id ?? 'by_product') as ConsolidationBasis,
  entity_id: existingWorksheet.value?.entity_id ?? 'ENT-SA',
  procurement_unit_id: existingWorksheet.value?.procurement_unit_id ?? '',
  procurement_category_id: existingWorksheet.value?.procurement_category_id ?? '',
  currency_id: existingWorksheet.value?.currency_id ?? 'ETB',
  window_from: existingWorksheet.value?.window_from ?? todayIso(),
  window_to: existingWorksheet.value?.window_to ?? '',
  notes: existingWorksheet.value?.notes ?? ''
});

interface WorksheetLineDraft {
  id: number;
  purchase_requisition_line_id: string;
  _lastPrLineId?: string;
  consolidated_quantity: number;
  // Derived readonly metadata joined from PurchaseRequisitionLine
  department_label: string;
  open_qty_label: string;
  open_qty: number;
  uom: string;
  unit_price: number;
  requisition_number: string;
  item_description: string;
  required_date: string;
}

const availablePrLines = computed(() => getConsolidatableRequisitionLines(editId.value));

const prLineSelectOptions = computed(() =>
  availablePrLines.value.map((l) => {
    const pr = getRequisitionById(l.purchase_requisition_id);
    const openQty = getLineOpenQuantity(l);
    return {
      value: String(l.id),
      label: `${pr?.requisition_number ?? `PR-${l.purchase_requisition_id}`} · ${l.description} (${openQty} ${l.measurement_id || 'pcs'} open)`
    };
  })
);

const hydrateRowFromPrLine = (prLineIdStr: string, existingQty?: number): Omit<WorksheetLineDraft, 'id'> => {
  const prLineId = Number(prLineIdStr);
  const prLine = prLineId ? getRequisitionLineById(prLineId) : null;
  if (!prLine) {
    return {
      purchase_requisition_line_id: '',
      _lastPrLineId: '',
      consolidated_quantity: 0,
      department_label: '—',
      open_qty_label: '—',
      open_qty: 0,
      uom: '',
      unit_price: 0,
      requisition_number: '—',
      item_description: '—',
      required_date: ''
    };
  }
  const pr = getRequisitionById(prLine.purchase_requisition_id);
  const openQty = getLineOpenQuantity(prLine);
  const uom = prLine.measurement_id || 'pcs';
  return {
    purchase_requisition_line_id: String(prLine.id),
    _lastPrLineId: String(prLine.id),
    consolidated_quantity: existingQty !== undefined ? existingQty : openQty,
    department_label: getDepartmentLabel(pr?.organization_unit_id ?? null),
    open_qty_label: `${openQty} ${uom}`,
    open_qty: openQty,
    uom,
    unit_price: prLine.estimated_unit_price,
    requisition_number: pr?.requisition_number ?? `PR-${prLine.purchase_requisition_id}`,
    item_description: prLine.description,
    required_date: prLine.required_date ?? pr?.required_date ?? ''
  };
};

const createDefaultRow = (): WorksheetLineDraft => {
  const alreadyPicked = new Set(lines.value.map((r) => r.purchase_requisition_line_id));
  const nextAvailable = availablePrLines.value.find((l) => !alreadyPicked.has(String(l.id)));
  const id = Date.now() + Math.floor(Math.random() * 10000);
  if (nextAvailable) {
    return { id, ...hydrateRowFromPrLine(String(nextAvailable.id)) };
  }
  return { id, ...hydrateRowFromPrLine('') };
};

const lines = ref<WorksheetLineDraft[]>([]);

const buildInitialLines = (): WorksheetLineDraft[] => {
  if (editId.value !== null) {
    const existing = demandConsolidationLinesStore.value.filter(
      (l) => l.demand_consolidation_id === editId.value && !l.excluded_at
    );
    if (existing.length > 0) {
      return existing.map((l) => ({
        id: l.id,
        ...hydrateRowFromPrLine(String(l.purchase_requisition_line_id), l.consolidated_quantity)
      }));
    }
  }

  // Pre-populate when coming from Purchase Requisition "Consolidate Open Lines"
  const queryIds = String(route.query.lines || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  if (queryIds.length > 0) {
    const matched = queryIds
      .map((idStr) => ({
        id: Date.now() + Number(idStr),
        ...hydrateRowFromPrLine(idStr)
      }))
      .filter((r) => Boolean(r.purchase_requisition_line_id));
    if (matched.length > 0) return matched;
  }

  return [];
};

lines.value = buildInitialLines();

// Keep derived readonly fields synced whenever user switches the selected PR line
watch(
  lines,
  (rows) => {
    rows.forEach((row) => {
      if (row.purchase_requisition_line_id !== row._lastPrLineId) {
        const hydrated = hydrateRowFromPrLine(row.purchase_requisition_line_id);
        Object.assign(row, hydrated);
      }
    });
  },
  { deep: true }
);

watch(
  [form, lines],
  () => {
    isSaved.value = false;
  },
  { deep: true }
);

const fieldErrors = ref<Record<string, string>>({});

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft: isDraftState,
  captureState: () => ({
    form: form.value,
    lines: lines.value
  }),
  restoreState: (snap) => {
    form.value = snap.form;
    lines.value = snap.lines;
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});
captureBaseline();

const formTabs = computed<BaseTabItem<'details' | 'lines'>[]>(() => [
  { id: 'details', label: 'Consolidation Details', icon: Layers },
  { id: 'lines', label: 'Consolidated Lines', icon: ListChecks, count: lines.value.length }
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Demand Consolidation', to: '/procurement/demand-consolidation' },
  { label: isEditMode.value ? `Edit ${existingWorksheet.value?.code ?? ''}` : 'Create Consolidation' }
]);

const lineColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'purchase_requisition_line_id',
    label: 'Requisition Line',
    type: 'select',
    options: prLineSelectOptions.value,
    unique: true,
    placeholder: 'Select Requisition Line',
    searchable: true,
    minWidth: '300px',
    tooltipTitle: 'Approved Requisition Line',
    tooltipDesc: 'Select an approved open requisition line. Each live line can belong to only one active worksheet.'
  },
  {
    key: 'department_label',
    label: 'Department',
    type: 'readonly',
    minWidth: '170px'
  },
  {
    key: 'open_qty_label',
    label: 'Open Qty',
    type: 'readonly',
    minWidth: '115px'
  },
  {
    key: 'consolidated_quantity',
    label: 'Consolidated Qty',
    type: 'number',
    min: 1,
    max: (row) => (Number(row.open_qty) > 0 ? Number(row.open_qty) : undefined),
    error: (row) =>
      Number(row.open_qty) > 0 && Number(row.consolidated_quantity) > Number(row.open_qty)
        ? `Exceeds open qty (${Number(row.open_qty).toLocaleString()} ${row.uom || ''})`.trim()
        : undefined,
    step: 1,
    minWidth: '145px'
  }
]);

const combinedTotal = computed(() =>
  lines.value.reduce(
    (sum, r) => sum + Math.max(0, Number(r.consolidated_quantity) || 0) * (Number(r.unit_price) || 0),
    0
  )
);

// ─── Live Pre-Submit Quantity & Uniqueness Guardrails ───────────────────────
const qtyCapViolations = computed(() => {
  const issues: { rowNum: number; prNumber: string; qty: number; openQty: number; uom: string }[] = [];
  lines.value.forEach((row, idx) => {
    if (!row.purchase_requisition_line_id) return;
    const qty = Number(row.consolidated_quantity) || 0;
    if (row.open_qty > 0 && qty > row.open_qty) {
      issues.push({
        rowNum: idx + 1,
        prNumber: row.requisition_number || `Line #${idx + 1}`,
        qty,
        openQty: row.open_qty,
        uom: row.uom || 'pcs'
      });
    }
  });
  return issues;
});

const duplicateLineNumbers = computed(() => {
  const seen = new Set<string>();
  const dupes: number[] = [];
  lines.value.forEach((row, idx) => {
    if (!row.purchase_requisition_line_id) return;
    if (seen.has(row.purchase_requisition_line_id)) {
      dupes.push(idx + 1);
    } else {
      seen.add(row.purchase_requisition_line_id);
    }
  });
  return dupes;
});

const topBarMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    onClick: () => handleSave(true)
  }
]);

const clearForm = () => {
  form.value = {
    name: '',
    basis_lookup_value_id: 'by_product',
    entity_id: 'ENT-SA',
    procurement_unit_id: '',
    procurement_category_id: '',
    currency_id: 'ETB',
    window_from: todayIso(),
    window_to: '',
    notes: ''
  };
  lines.value = [];
  fieldErrors.value = {};
  clearProblems();
  isSaved.value = false;
  toast.info('Form cleared.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (isDraft: boolean): Record<string, string> => {
  const errs: Record<string, string> = {};
  if (!isDraft && !form.value.entity_id) errs.entity_id = 'Entity is required.';
  if (!form.value.name.trim()) errs.name = 'Worksheet name is required.';
  if (!isDraft) {
    if (!form.value.basis_lookup_value_id) errs.basis_lookup_value_id = 'Consolidation basis is required.';
    if (!form.value.procurement_unit_id) errs.procurement_unit_id = 'Procurement unit is required.';
    if (!form.value.currency_id) errs.currency_id = 'Currency is required.';
    if (!form.value.window_from) errs.window_from = 'Window start date is required.';
    if (!form.value.window_to) errs.window_to = 'Window end date is required.';
    else if (form.value.window_from && form.value.window_to < form.value.window_from) {
      errs.window_to = 'Window end date must be on or after window start date.';
    }
  }
  return errs;
};

const goToLine = (index: number, key?: string) => () => {
  activeTab.value = 'lines';
  focusProblemTarget(...rowTargets('lines', index, key));
};

const collectProblems = (isDraft: boolean): ChecklistProblem[] => {
  const problems = fieldProblems(collectErrors(isDraft), () => {
    activeTab.value = 'details';
  });

  if (!isDraft && lines.value.length === 0) {
    problems.push({
      id: 'lines',
      text: 'Add at least one approved requisition line to consolidate.',
      go: goToLine(0)
    });
  }

  const seen = new Set<string>();
  lines.value.forEach((row, idx) => {
    if (!row.purchase_requisition_line_id) {
      if (!isDraft) {
        problems.push({
          id: `line-${row.id}-requisition`,
          text: `Line ${idx + 1}: select a requisition line.`,
          go: goToLine(idx, 'purchase_requisition_line_id')
        });
      }
      return;
    }
    if (seen.has(row.purchase_requisition_line_id)) {
      problems.push({
        id: `line-${row.id}-duplicate`,
        text: `Line ${idx + 1}: this requisition line is already in the worksheet.`,
        go: goToLine(idx, 'purchase_requisition_line_id')
      });
    }
    seen.add(row.purchase_requisition_line_id);
    const qty = Number(row.consolidated_quantity);
    if (!(qty > 0)) {
      problems.push({
        id: `line-${row.id}-quantity`,
        text: `Line ${idx + 1}: enter a consolidated quantity greater than zero.`,
        go: goToLine(idx, 'consolidated_quantity')
      });
    } else if (row.open_qty > 0 && qty > row.open_qty) {
      problems.push({
        id: `line-${row.id}-quantity`,
        text: `Line ${idx + 1}: consolidated quantity (${qty}) exceeds the open approved quantity (${row.open_qty}).`,
        go: goToLine(idx, 'consolidated_quantity')
      });
    }
  });
  return problems;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(collectProblems);

// An inline error goes away once its field is fixed.
watch(
  () => collectErrors(problemsAsDraft.value),
  (live) => {
    Object.keys(fieldErrors.value).forEach((key) => {
      if (!live[key]) delete fieldErrors.value[key];
    });
  }
);

const validate = (isDraft: boolean): boolean => {
  fieldErrors.value = collectErrors(isDraft);
  return checkProblems(isDraft);
};

const handleSave = (isDraft = false) => {
  if (!validate(isDraft)) return;

  const nextStatus = isDraft ? 'draft' : 'confirmed';
  const validLines = lines.value.filter((l) => Boolean(l.purchase_requisition_line_id));

  const persistLines = (dcId: number) => {
    demandConsolidationLinesStore.value = [
      ...demandConsolidationLinesStore.value.filter((l) => l.demand_consolidation_id !== dcId),
      ...validLines.map((l, idx) => ({
        id: l.id || dcId * 10 + idx + 1,
        uuid: `dcl-${dcId}-${idx + 1}`,
        demand_consolidation_id: dcId,
        purchase_requisition_line_id: Number(l.purchase_requisition_line_id),
        consolidated_quantity: Number(l.consolidated_quantity) || 0,
        excluded_at: null,
        exclusion_reason: '',
        state: 'active' as const
      }))
    ];
  };

  if (isEditMode.value && existingWorksheet.value) {
    Object.assign(existingWorksheet.value, {
      name: form.value.name.trim(),
      basis_lookup_value_id: form.value.basis_lookup_value_id,
      entity_id: form.value.entity_id,
      procurement_unit_id: form.value.procurement_unit_id,
      procurement_category_id: form.value.procurement_category_id || null,
      currency_id: form.value.currency_id,
      window_from: form.value.window_from || existingWorksheet.value.window_from,
      window_to: form.value.window_to || existingWorksheet.value.window_to,
      notes: form.value.notes,
      consolidation_status_lookup_value_id: nextStatus
    });
    persistLines(existingWorksheet.value.id);
    isDraftState.value = isDraft;
    isSaved.value = true;
    toast.success(`${existingWorksheet.value.code} updated.`);
    router.push('/procurement/demand-consolidation');
    return;
  }

  const newId = Date.now();
  const code = generateConsolidationCode();
  demandConsolidationsStore.value.unshift({
    id: newId,
    uuid: `dc-${newId}`,
    code,
    name: form.value.name.trim(),
    window_from: form.value.window_from || '2026-12-01',
    window_to: form.value.window_to || '2026-12-10',
    notes: form.value.notes,
    basis_lookup_value_id: form.value.basis_lookup_value_id,
    procurement_unit_id: form.value.procurement_unit_id,
    procurement_category_id: form.value.procurement_category_id || null,
    entity_id: form.value.entity_id,
    currency_id: form.value.currency_id,
    consolidation_status_lookup_value_id: nextStatus,
    converted_rfq_number: null,
    state: 'active'
  });

  persistLines(newId);
  isDraftState.value = isDraft;
  isSaved.value = true;
  toast.success(isDraft ? `${code} saved as draft.` : `${code} confirmed for sourcing.`);
  router.push('/procurement/demand-consolidation');
};
</script>

<template>
  <div class="dc-create-page">
    <!-- Top Bar directly on transparent canvas -->
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraftState" />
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
          Submit
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : 'Submit'"
      @select="goToProblem"
      @action="handleSave(problemsAsDraft)"
      @close="clearProblems"
    />

    <div class="tabs-header-wrap">
      <BaseTabs v-model="activeTab" :tabs="formTabs" />
    </div>

    <!-- TAB 1: CONSOLIDATION DETAILS (DemandConsolidation) -->
    <div v-show="activeTab === 'details'" class="tab-panel-stack">
      <div class="clean-card form-card-body">
        <div class="form-grid-3">
          <FormEntitySelect
            v-model="form.entity_id"
            :error="fieldErrors.entity_id"
            data-problem="entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            required
          />
          <FormInput
            v-model="form.name"
            label="Worksheet Name"
            :error="fieldErrors.name"
            data-problem="name"
            required
          />
          <FormSelect
            v-model="form.basis_lookup_value_id"
            :error="fieldErrors.basis_lookup_value_id"
            data-problem="basis_lookup_value_id"
            label="Consolidation Basis"
            placeholder="Select Basis"
            :options="consolidationBasisOptions"
            required
          />
        </div>

        <div class="card-row-divider"></div>

        <div class="form-grid-3">
          <FormSelect
            v-model="form.procurement_unit_id"
            :error="fieldErrors.procurement_unit_id"
            data-problem="procurement_unit_id"
            label="Procurement Unit"
            placeholder="Select Unit"
            :options="procurementUnitOptions"
            required
          />
          <FormSelect
            v-model="form.procurement_category_id"
            label="Category Scope"
            placeholder="Select Scope"
            :options="[{ value: '', label: 'Any Category' }, ...categoryOptions]"
          />
          <FormSelect
            v-model="form.currency_id"
            :error="fieldErrors.currency_id"
            data-problem="currency_id"
            label="Currency"
            placeholder="Select Currency"
            :options="currencyOptions"
            required
          />
        </div>

        <div class="card-row-divider"></div>

        <div class="form-grid-3">
          <FormInput
            v-model="form.window_from"
            type="date"
            label="Window From"
            :error="fieldErrors.window_from"
            data-problem="window_from"
            required
          />
          <FormInput
            v-model="form.window_to"
            type="date"
            label="Window To"
            :error="fieldErrors.window_to"
            data-problem="window_to"
            required
          />
        </div>
      </div>

      <!-- Dedicated Collapsible Rich Text Card: Buyer Notes -->
      <div class="clean-card accordion-card">
        <div
          class="card-accordion-header"
          :class="{ 'is-collapsed': !isNotesOpen }"
          @click="isNotesOpen = !isNotesOpen"
        >
          <span class="card-accordion-title">Buyer Notes</span>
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

    <!-- TAB 2: CONSOLIDATED LINES (DemandConsolidationLine) -->
    <div v-show="activeTab === 'lines'" class="tab-panel-stack">
      <div class="clean-card subtable-card-container" data-problem="lines">
        <div class="subtable-summary-bar">
          <div>
            <h3 class="subtable-heading">Consolidated Lines</h3>
            <p class="subtable-subheading">
              Select approved open requisition lines and specify the quantity to gather into this worksheet (up to each line's open quantity).
            </p>
          </div>
          <div class="total-badge-box">
            <span class="total-label">Combined Estimate:</span>
            <span class="total-value"><MoneyValue :value="formatMoney(combinedTotal, form.currency_id)" /></span>
          </div>
        </div>

        <DynamicSubTable
          v-model="lines"
          :columns="lineColumns"
          entityName="Consolidation Line"
          entityNamePlural="Consolidation Lines"

          :newRowFactory="createDefaultRow"
        >
          <template #expand-modal="{ row, getRowOptions }">
            <div class="modal-expand-grid">
              <div class="form-grid-2">
                <FormSelect
                  v-model="row.purchase_requisition_line_id"
                  label="Requisition Line"
                  placeholder="Select Requisition Line"
                  :options="getRowOptions('purchase_requisition_line_id')"
                  :searchable="true"
                  required
                />
                <FormInput
                  v-model.number="row.consolidated_quantity"
                  type="number"
                  label="Consolidated Quantity"
                  :min="1"
                  :max="row.open_qty > 0 ? row.open_qty : undefined"
                  :step="1"
                  :error="row.open_qty > 0 && Number(row.consolidated_quantity) > row.open_qty ? `Cannot exceed open approved quantity (${row.open_qty.toLocaleString()} ${row.uom})` : ''"
                  :helper-text="row.open_qty > 0 ? `Maximum open quantity: ${row.open_qty} ${row.uom}` : ''"
                  required
                />
              </div>

              <div class="form-grid-2">
                <FormInput
                  :model-value="row.requisition_number || '—'"
                  label="Source Requisition"
                  disabled
                />
                <FormInput
                  :model-value="row.department_label || '—'"
                  label="Requesting Department"
                  disabled
                />
              </div>

              <div class="form-grid-2">
                <FormInput
                  :model-value="row.required_date ? formatDisplayDate(row.required_date) : '—'"
                  label="Required Date"
                  disabled
                />
                <FormInput
                  :model-value="formatMoney((Number(row.consolidated_quantity) || 0) * (Number(row.unit_price) || 0), form.currency_id)"
                  label="Estimated Line Value"
                  disabled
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
.dc-create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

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
  border-radius: var(--alias-radius-2xl, 16px);
  overflow: hidden;
}

.form-card-body {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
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

/* Collapsible Accordion Card */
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
  border-radius: inherit;
}

/* DynamicSubTable Container (24px inset padding) */
.subtable-card-container {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.live-alert-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.subtable-summary-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.subtable-heading {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.subtable-subheading {
  margin: 4px 0 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.total-badge-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
}

.total-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.total-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.modal-expand-grid {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.modal-readonly-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.modal-readonly-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.modal-readonly-box {
  min-height: 38px;
  display: flex;
  align-items: center;
  padding: 0 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

@media (max-width: 960px) {
  .form-grid-2,
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
