<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  FileText, ListChecks, MoreVertical, ChevronDown, ChevronRight, Save
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import {
  purchaseRequisitionsStore,
  purchaseRequisitionLinesStore,
  purchaseRequisitionStatusLogsStore,
  type RequisitionType,
  type RequisitionSource,
  type RequisitionUrgency,
  type ProcurementOrigin,
  requisitionTypeOptions,
  requisitionSourceOptions,
  requisitionUrgencyOptions,
  originOptions,
  departmentOptions,
  entityOptions,
  procurementUnitOptions,
  categoryOptions,
  employeeOptions,
  fiscalYearOptions,
  locationOptions,
  currencyOptions,
  uomOptions,
  productOptions,
  planLineOptions,
  budgetLineOptions,
  getPlanLineMeta,
  getBudgetLineMeta,
  costCenterOptions,
  projectOptions,
  assetCategoryOptions,
  suggestedSupplierOptions,
  getEmployeeProfile,
  getProductById,
  generateRequisitionNumber,
  formatMoney
} from './purchaseRequisitionData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existingRecord = computed(() =>
  editId.value !== null
    ? purchaseRequisitionsStore.value.find((r) => r.id === editId.value) ?? null
    : null
);

const isSaved = ref(isEditMode.value);
const isDraftState = ref(
  Boolean(existingRecord.value && existingRecord.value.requisition_status_lookup_value_id === 'draft')
);
const activeTab = ref<'details' | 'lines'>('details');
const isJustificationOpen = ref(false);
const isNotesOpen = ref(false);

const createEmptyForm = () => ({
  title: existingRecord.value?.title ?? '',
  type_lookup_value_id: (existingRecord.value?.type_lookup_value_id ?? 'purchase') as RequisitionType,
  source_lookup_value_id: (existingRecord.value?.source_lookup_value_id ?? 'manual') as RequisitionSource,
  urgency_lookup_value_id: (existingRecord.value?.urgency_lookup_value_id ?? 'normal') as RequisitionUrgency,
  origin_lookup_value_id: (existingRecord.value?.origin_lookup_value_id ?? 'local') as ProcurementOrigin,
  entity_id: existingRecord.value?.entity_id ?? 'ENT-SA',
  organization_unit_id: existingRecord.value?.organization_unit_id ?? '',
  requester_employee_id: existingRecord.value?.requester_employee_id ?? '',
  fiscal_year_id: existingRecord.value?.fiscal_year_id ?? 'FY-2026',
  required_date: existingRecord.value?.required_date ?? '',
  procurement_category_id: existingRecord.value?.procurement_category_id ?? '',
  procurement_unit_id: existingRecord.value?.procurement_unit_id ?? '',
  delivery_location_id: existingRecord.value?.delivery_location_id ?? '',
  currency_id: existingRecord.value?.currency_id ?? 'ETB',
  service_owner_employee_id: existingRecord.value?.service_owner_employee_id ?? '',
  source_reference: existingRecord.value?.source_reference ?? '',
  justification: existingRecord.value?.justification ?? '',
  notes: existingRecord.value?.notes ?? ''
});

const form = ref(createEmptyForm());

const stripHtml = (val: string) =>
  (val || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

interface LineRow {
  id: number;
  product_id: string;
  _lastProductId?: string;
  description: string;
  procurement_category_id: string;
  requested_quantity: number;
  measurement_id: string;
  stock_measurement_id: string;
  estimated_unit_price: number;
  conversion_factor: number;
  procurement_plan_version_line_id: string;
  required_date: string;
  budget_line_id: string;
  cost_center_dimension_id: string;
  project_dimension_id: string;
  location_id: string;
  suggested_supplier_id: string;
  asset_category_id: string;
  custodian_employee_id: string;
  service_period_from: string;
  service_period_to: string;
  specification: string;
}

const createDefaultLine = (): LineRow => ({
  id: Date.now() + Math.floor(Math.random() * 10000),
  product_id: '',
  _lastProductId: '',
  description: '',
  procurement_category_id: form.value.procurement_category_id || '',
  requested_quantity: 0,
  measurement_id: '',
  stock_measurement_id: '',
  estimated_unit_price: 0,
  conversion_factor: 1,
  procurement_plan_version_line_id: '',
  required_date: form.value.required_date || '',
  budget_line_id: '',
  cost_center_dimension_id: '',
  project_dimension_id: '',
  location_id: form.value.delivery_location_id || '',
  suggested_supplier_id: '',
  asset_category_id: '',
  custodian_employee_id: '',
  service_period_from: '',
  service_period_to: '',
  specification: ''
});

const buildInitialLines = (): LineRow[] => {
  if (editId.value !== null) {
    const existing = purchaseRequisitionLinesStore.value.filter(
      (l) => l.purchase_requisition_id === editId.value
    );
    if (existing.length > 0) {
      return existing.map((l) => ({
        id: l.id,
        product_id: l.product_id ?? '',
        _lastProductId: l.product_id ?? '',
        description: l.description,
        procurement_category_id: l.procurement_category_id,
        requested_quantity: l.requested_quantity,
        measurement_id: l.measurement_id ?? 'pcs',
        stock_measurement_id: l.stock_measurement_id ?? l.measurement_id ?? 'pcs',
        estimated_unit_price: l.estimated_unit_price,
        conversion_factor: l.conversion_factor || 1,
        procurement_plan_version_line_id: l.procurement_plan_version_line_id ?? '',
        required_date: l.required_date ?? form.value.required_date,
        budget_line_id: l.budget_line_id ?? '',
        cost_center_dimension_id: l.cost_center_dimension_id ?? '',
        project_dimension_id: l.project_dimension_id ?? '',
        location_id: l.location_id ?? '',
        suggested_supplier_id: l.suggested_supplier_id ?? '',
        asset_category_id: l.asset_category_id ?? '',
        custodian_employee_id: l.custodian_employee_id ?? '',
        service_period_from: l.service_period_from ?? '',
        service_period_to: l.service_period_to ?? '',
        specification: l.specification
      }));
    }
  }
  return [];
};

const lines = ref<LineRow[]>(buildInitialLines());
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

// Auto-fill product defaults when a catalogued product is chosen in a row
watch(
  lines,
  (rows) => {
    rows.forEach((row) => {
      if (row.product_id !== row._lastProductId) {
        row._lastProductId = row.product_id;
        const catalog = getProductById(row.product_id);
        if (catalog) {
          row.description = catalog.description;
          row.procurement_category_id = catalog.category_id;
          row.measurement_id = catalog.uom;
          row.stock_measurement_id = catalog.uom;
          row.estimated_unit_price = catalog.unit_price;
        }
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

const formTabs = computed<BaseTabItem<'details' | 'lines'>[]>(() => [
  { id: 'details', label: 'Requisition Details', icon: FileText },
  { id: 'lines', label: 'Requisition Lines', icon: ListChecks, count: lines.value.length }
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Purchase Requisitions', to: '/procurement/requisitions' },
  { label: isEditMode.value ? `Edit ${existingRecord.value?.requisition_number ?? ''}` : 'Create Requisition' }
]);

const isPurchaseRequestType = computed(() => form.value.type_lookup_value_id === 'purchase');

const planLineSelectOptions = computed(() =>
  planLineOptions.map((o) => {
    const meta = getPlanLineMeta(o.value);
    if (!meta) return o;
    return {
      value: o.value,
      label: `${o.label} (Rem: ${formatMoney(meta.remaining_amount, form.value.currency_id)} · ${meta.remaining_qty.toLocaleString()} ${meta.uom})`
    };
  })
);

const lineColumns = computed<DynamicTableColumn[]>(() => {
  const cols: DynamicTableColumn[] = [
    {
      key: 'product_id',
      label: 'Item / Product',
      type: 'select',
      options: productOptions,
      placeholder: 'Select Product',
      searchable: true,
      minWidth: '220px',
      tooltipTitle: 'Catalogued Product',
      tooltipDesc: 'Select a product from the catalog, or choose Free-Text Item and enter an item description.'
    },
    {
      key: 'description',
      label: 'Item Description',
      type: 'text',
      minWidth: '220px'
    },
    {
      key: 'procurement_category_id',
      label: 'Category',
      type: 'select',
      options: categoryOptions,
      placeholder: 'Select Category',
      searchable: true,
      minWidth: '180px'
    }
  ];

  if (isPurchaseRequestType.value) {
    cols.push({
      key: 'procurement_plan_version_line_id',
      label: 'Plan Line',
      type: 'select',
      options: planLineSelectOptions.value,
      placeholder: 'Select Plan Line',
      searchable: true,
      minWidth: '210px'
    });
  }

  cols.push(
    {
      key: 'requested_quantity',
      label: 'Requested Qty',
      type: 'number',
      min: 1,
      step: 1,
      minWidth: '125px'
    },
    {
      key: 'measurement_id',
      label: 'UOM',
      type: 'select',
      options: uomOptions,
      placeholder: 'Select UOM',
      minWidth: '110px'
    },
    {
      key: 'estimated_unit_price',
      label: 'Est. Unit Price',
      type: 'number',
      min: 0,
      step: 1,
      minWidth: '140px'
    },
    {
      key: 'estimated_amount',
      label: 'Est. Amount',
      type: 'readonly',
      minWidth: '140px'
    }
  );

  return cols;
});

const totalEstimatedAmount = computed(() =>
  lines.value.reduce(
    (sum, r) => sum + Math.max(0, Number(r.requested_quantity) || 0) * Math.max(0, Number(r.estimated_unit_price) || 0),
    0
  )
);

// ─── Live Plan & Budget Control Checks (Purchase Request Type Only) ─────────

const budgetLineSelectOptions = computed(() =>
  budgetLineOptions.map((o) => {
    const meta = getBudgetLineMeta(o.value);
    if (!meta) return o;
    return {
      value: o.value,
      label: `${o.label} (Avail: ${formatMoney(meta.available_amount, form.value.currency_id)})`
    };
  })
);

const liveBudgetBreaches = computed(() => {
  if (!isPurchaseRequestType.value) return [];
  const totals = new Map<string, { requested: number; lineNums: number[] }>();
  lines.value.forEach((row, idx) => {
    if (!row.budget_line_id) return;
    const amt = Math.max(0, Number(row.requested_quantity) || 0) * Math.max(0, Number(row.estimated_unit_price) || 0);
    const prev = totals.get(row.budget_line_id) ?? { requested: 0, lineNums: [] };
    prev.requested += amt;
    prev.lineNums.push(idx + 1);
    totals.set(row.budget_line_id, prev);
  });
  const breaches: { budgetLineId: string; label: string; requested: number; available: number; excess: number; lineNums: number[] }[] = [];
  for (const [blId, info] of totals.entries()) {
    const meta = getBudgetLineMeta(blId);
    if (meta && info.requested > meta.available_amount) {
      breaches.push({
        budgetLineId: blId,
        label: meta.label,
        requested: info.requested,
        available: meta.available_amount,
        excess: info.requested - meta.available_amount,
        lineNums: info.lineNums
      });
    }
  }
  return breaches;
});

const livePlanBreaches = computed(() => {
  if (!isPurchaseRequestType.value) return [];
  const totals = new Map<string, { requestedAmt: number; requestedQty: number; lineNums: number[] }>();
  lines.value.forEach((row, idx) => {
    if (!row.procurement_plan_version_line_id) return;
    const qty = Math.max(0, Number(row.requested_quantity) || 0);
    const amt = qty * Math.max(0, Number(row.estimated_unit_price) || 0);
    const prev = totals.get(row.procurement_plan_version_line_id) ?? { requestedAmt: 0, requestedQty: 0, lineNums: [] };
    prev.requestedAmt += amt;
    prev.requestedQty += qty;
    prev.lineNums.push(idx + 1);
    totals.set(row.procurement_plan_version_line_id, prev);
  });
  const breaches: {
    planLineId: string;
    label: string;
    requestedAmt: number;
    remainingAmt: number;
    excessAmt: number;
    requestedQty: number;
    remainingQty: number;
    uom: string;
    lineNums: number[];
  }[] = [];
  for (const [plId, info] of totals.entries()) {
    const meta = getPlanLineMeta(plId);
    if (meta && (info.requestedAmt > meta.remaining_amount || info.requestedQty > meta.remaining_qty)) {
      breaches.push({
        planLineId: plId,
        label: meta.label,
        requestedAmt: info.requestedAmt,
        remainingAmt: meta.remaining_amount,
        excessAmt: Math.max(0, info.requestedAmt - meta.remaining_amount),
        requestedQty: info.requestedQty,
        remainingQty: meta.remaining_qty,
        uom: meta.uom,
        lineNums: info.lineNums
      });
    }
  }
  return breaches;
});

const liveUnplannedLineNumbers = computed(() => {
  if (!isPurchaseRequestType.value) return [];
  return lines.value
    .map((row, idx) => (!row.procurement_plan_version_line_id ? idx + 1 : null))
    .filter((n): n is number => n !== null);
});

const hasLivePolicyWarning = computed(
  () =>
    liveBudgetBreaches.value.length > 0 ||
    livePlanBreaches.value.length > 0 ||
    liveUnplannedLineNumbers.value.length > 0
);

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
    title: '',
    type_lookup_value_id: 'purchase',
    source_lookup_value_id: 'manual',
    urgency_lookup_value_id: 'normal',
    origin_lookup_value_id: 'local',
    entity_id: 'ENT-SA',
    organization_unit_id: '',
    requester_employee_id: '',
    fiscal_year_id: 'FY-2026',
    required_date: '',
    procurement_category_id: '',
    procurement_unit_id: '',
    delivery_location_id: '',
    currency_id: 'ETB',
    service_owner_employee_id: '',
    source_reference: '',
    justification: '',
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
  if (!form.value.title.trim()) errs.title = 'Requisition name is required.';
  if (!isDraft) {
    if (!form.value.procurement_category_id) errs.procurement_category_id = 'Procurement category is required.';
    if (!form.value.required_date) errs.required_date = 'Required date is required.';
    if (!form.value.entity_id) errs.entity_id = 'Entity is required.';
    if (!form.value.requester_employee_id) errs.requester_employee_id = 'Requester is required.';
    if (!form.value.fiscal_year_id) errs.fiscal_year_id = 'Fiscal year is required.';
    if (!form.value.currency_id) errs.currency_id = 'Currency is required.';
    if (!form.value.type_lookup_value_id) errs.type_lookup_value_id = 'Requisition type is required.';
    if (!form.value.origin_lookup_value_id) errs.origin_lookup_value_id = 'Origin is required.';
    if (isPurchaseRequestType.value) {
      if (!form.value.urgency_lookup_value_id) errs.urgency_lookup_value_id = 'Urgency is required.';
      if (!form.value.source_lookup_value_id) errs.source_lookup_value_id = 'Demand source is required.';
    }
  }
  return errs;
};

const goToLine = (index: number, key: string) => {
  activeTab.value = 'lines';
  focusProblemTarget(...rowTargets('lines', index, key));
};

const collectProblems = (isDraft: boolean): ChecklistProblem[] => {
  const problems = fieldProblems(collectErrors(isDraft), () => (activeTab.value = 'details'));
  if (isDraft) return problems;

  if (lines.value.length === 0) {
    problems.push({
      id: 'lines-none',
      text: 'Add at least one requisition line.',
      go: () => {
        activeTab.value = 'lines';
        focusProblemTarget('[data-problem="lines"]');
      }
    });
  }
  lines.value.forEach((line, idx) => {
    const missing: { key: string; label: string }[] = [];
    if (!line.product_id && !stripHtml(line.description)) {
      missing.push({ key: 'description', label: 'a product or an item description' });
    }
    if (!line.procurement_category_id) missing.push({ key: 'procurement_category_id', label: 'a category' });
    if (!(Number(line.requested_quantity) > 0)) {
      missing.push({ key: 'requested_quantity', label: 'a requested quantity' });
    }
    const price = line.estimated_unit_price;
    if (String(price ?? '') === '' || Number(price) < 0) {
      missing.push({ key: 'estimated_unit_price', label: 'an estimated unit price of zero or more' });
    }
    if (missing.length === 0) return;
    const labels = missing.map((m) => m.label).join(', ').replace(/, ([^,]+)$/, ' and $1');
    problems.push({
      id: `line-${line.id}`,
      text: `Line ${idx + 1}: enter ${labels}.`,
      go: () => goToLine(idx, missing[0].key)
    });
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

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  form,
  () => {
    const left = collectErrors(problemsAsDraft.value);
    fieldErrors.value = Object.fromEntries(
      Object.entries(fieldErrors.value).filter(([key]) => left[key])
    );
  },
  { deep: true }
);

const validate = (isDraft: boolean) => {
  fieldErrors.value = collectErrors(isDraft);
  if (checkProblems(isDraft)) return true;
  activeTab.value = Object.keys(fieldErrors.value).length > 0 ? 'details' : 'lines';
  return false;
};

const handleSave = (isDraft = false) => {
  if (!validate(isDraft)) return;

  const total = totalEstimatedAmount.value;
  const status = isDraft ? 'draft' : 'submitted';
  const now = new Date();
  const timestamp = `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 5)}`;
  const reqProfile = getEmployeeProfile(form.value.requester_employee_id);

  const persistLines = (prId: number) => {
    purchaseRequisitionLinesStore.value = [
      ...purchaseRequisitionLinesStore.value.filter((l) => l.purchase_requisition_id !== prId),
      ...lines.value.map((l, i) => {
        const qty = Math.max(0, Number(l.requested_quantity) || 0);
        const unitPrice = Math.max(0, Number(l.estimated_unit_price) || 0);
        const factor = Math.max(0.0001, Number(l.conversion_factor) || 1);
        const catalog = getProductById(l.product_id);
        return {
          id: l.id || prId + i + 1,
          uuid: `prl-${prId}-${i + 1}`,
          purchase_requisition_id: prId,
          line_number: i + 1,
          product_id: l.product_id || null,
          description: stripHtml(l.description) || catalog?.description || 'Free-Text Item',
          specification: stripHtml(l.specification),
          requested_quantity: qty,
          approved_quantity: null,
          converted_quantity: 0,
          cancelled_quantity: 0,
          estimated_unit_price: unitPrice,
          estimated_amount: qty * unitPrice,
          conversion_factor: factor,
          requested_stock_quantity: qty * factor,
          required_date: l.required_date || form.value.required_date || null,
          on_hand_at_request: isDraft ? null : 0,
          on_order_at_request: isDraft ? null : 0,
          budget_available_at_request: isDraft
            ? null
            : getBudgetLineMeta(l.budget_line_id)?.available_amount ?? null,
          service_period_from: l.service_period_from || null,
          service_period_to: l.service_period_to || null,
          procurement_category_id: l.procurement_category_id || form.value.procurement_category_id || 'CAT-FB',
          procurement_plan_version_line_id: l.procurement_plan_version_line_id || null,
          split_from_line_id: null,
          rfq_line_id: null,
          measurement_id: l.measurement_id || null,
          stock_measurement_id: l.stock_measurement_id || l.measurement_id || null,
          location_id: l.location_id || form.value.delivery_location_id || null,
          budget_line_id: l.budget_line_id || null,
          cost_center_dimension_id: l.cost_center_dimension_id || null,
          project_dimension_id: l.project_dimension_id || null,
          asset_category_id: l.asset_category_id || null,
          custodian_employee_id: l.custodian_employee_id || null,
          suggested_supplier_id: l.suggested_supplier_id || null,
          requisition_line_status_lookup_value_id: 'pending' as const,
          state: 'active' as const
        };
      })
    ];
  };

  if (isEditMode.value && existingRecord.value) {
    Object.assign(existingRecord.value, {
      title: form.value.title.trim(),
      type_lookup_value_id: form.value.type_lookup_value_id,
      source_lookup_value_id: form.value.source_lookup_value_id,
      urgency_lookup_value_id: form.value.urgency_lookup_value_id,
      origin_lookup_value_id: form.value.origin_lookup_value_id,
      entity_id: form.value.entity_id,
      organization_unit_id: form.value.organization_unit_id || null,
      requester_employee_id: form.value.requester_employee_id || null,
      fiscal_year_id: form.value.fiscal_year_id,
      required_date: form.value.required_date,
      procurement_category_id: form.value.procurement_category_id,
      procurement_unit_id: form.value.procurement_unit_id || null,
      delivery_location_id: form.value.delivery_location_id || null,
      currency_id: form.value.currency_id,
      service_owner_employee_id: form.value.service_owner_employee_id || null,
      source_reference: form.value.source_reference.trim() || null,
      justification: form.value.justification,
      notes: form.value.notes,
      estimated_total: total,
      submitted_at: isDraft ? existingRecord.value.submitted_at : timestamp,
      requisition_status_lookup_value_id: status
    });
    persistLines(existingRecord.value.id);
    isDraftState.value = isDraft;
    isSaved.value = true;
    toast.success(
      isDraft
        ? `${existingRecord.value.requisition_number} saved as draft.`
        : `${existingRecord.value.requisition_number} submitted for approval.`
    );
    router.push('/procurement/requisitions');
    return;
  }

  const newId = Date.now();
  const prNumber = generateRequisitionNumber();
  purchaseRequisitionsStore.value.unshift({
    id: newId,
    uuid: `pr-${newId}`,
    requisition_number: prNumber,
    title: form.value.title.trim(),
    justification: form.value.justification,
    required_date: form.value.required_date || '2026-12-15',
    estimated_total: total,
    approved_total: 0,
    submitted_at: isDraft ? null : timestamp,
    approved_at: null,
    cancelled_at: null,
    assigned_at: null,
    assignment_note: '',
    source_reference: form.value.source_reference.trim() || null,
    notes: form.value.notes,
    type_lookup_value_id: form.value.type_lookup_value_id,
    source_lookup_value_id: form.value.source_lookup_value_id,
    urgency_lookup_value_id: form.value.urgency_lookup_value_id,
    origin_lookup_value_id: form.value.origin_lookup_value_id,
    procurement_unit_id: form.value.procurement_unit_id || null,
    procurement_category_id: form.value.procurement_category_id || 'CAT-FB',
    purchase_method_id: total >= 500000 ? 'OPEN_TENDER' : total >= 50000 ? 'RFQ' : 'DIRECT',
    demand_consolidation_id: null,
    split_from_requisition_id: null,
    entity_id: form.value.entity_id,
    organization_unit_id: form.value.organization_unit_id || null,
    requester_employee_id: form.value.requester_employee_id || null,
    assigned_buyer_employee_id: null,
    service_owner_employee_id: form.value.service_owner_employee_id || null,
    fiscal_year_id: form.value.fiscal_year_id,
    delivery_location_id: form.value.delivery_location_id || null,
    currency_id: form.value.currency_id,
    budget_commitment_id: null,
    document_id: `DOC-${prNumber}`,
    requisition_status_lookup_value_id: status,
    state: 'active'
  });

  persistLines(newId);

  purchaseRequisitionStatusLogsStore.value.unshift({
    id: Date.now(),
    uuid: `prsl-${Date.now()}`,
    purchase_requisition_id: newId,
    from_status_lookup_value_id: null,
    to_status_lookup_value_id: status,
    changed_by: form.value.requester_employee_id || null,
    changed_by_name: reqProfile.label,
    changed_at: timestamp,
    reason: isDraft ? 'Saved as draft.' : 'Submitted for approval workflow.'
  });

  isDraftState.value = isDraft;
  isSaved.value = true;
  toast.success(isDraft ? `${prNumber} saved as draft.` : `${prNumber} submitted for approval.`);
  router.push('/procurement/requisitions');
};
</script>

<template>
  <div class="pr-create-page">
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

    <!-- TAB 1: REQUISITION DETAILS (PurchaseRequisition) -->
    <div v-show="activeTab === 'details'" class="tab-panel-stack">
      <div class="clean-card form-card-body">
        <div class="form-grid-3">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            :error="fieldErrors.entity_id"
            data-problem="entity_id"
            required
          />
          <FormInput
            v-model="form.title"
            label="Requisition Name"
            :error="fieldErrors.title"
            data-problem="title"
            required
          />
          <FormSelect
            v-model="form.organization_unit_id"
            label="Requesting Department"
            placeholder="Select Department"
            :options="departmentOptions"
          />
        </div>

        <div class="form-grid-3">
          <FormSelect
            v-model="form.type_lookup_value_id"
            label="Requisition Type"
            :error="fieldErrors.type_lookup_value_id"
            data-problem="type_lookup_value_id"
            placeholder="Select Type"
            :options="requisitionTypeOptions"
            required
          />
          <FormSelect
            v-model="form.procurement_category_id"
            label="Procurement Category"
            placeholder="Select Category"
            :options="categoryOptions"
            :error="fieldErrors.procurement_category_id"
            data-problem="procurement_category_id"
            required
          />
          <FormInput
            v-model="form.required_date"
            type="date"
            label="Required Date"
            :error="fieldErrors.required_date"
            data-problem="required_date"
            required
          />
        </div>

        <div class="card-row-divider"></div>

        <div class="form-grid-3">
          <FormSelect
            v-model="form.fiscal_year_id"
            label="Fiscal Year"
            placeholder="Select Year"
            :options="fiscalYearOptions"
            :error="fieldErrors.fiscal_year_id"
            data-problem="fiscal_year_id"
            required
          />
          <FormSelect
            v-model="form.currency_id"
            label="Currency"
            placeholder="Select Currency"
            :options="currencyOptions"
            :error="fieldErrors.currency_id"
            data-problem="currency_id"
            required
          />
          <FormSelect
            v-model="form.origin_lookup_value_id"
            label="Origin"
            :error="fieldErrors.origin_lookup_value_id"
            data-problem="origin_lookup_value_id"
            placeholder="Select Origin"
            :options="originOptions"
            required
          />
        </div>

        <div class="form-grid-3">
          <FormSelect
            v-model="form.requester_employee_id"
            label="Requester"
            placeholder="Select Employee"
            :options="employeeOptions"
            :error="fieldErrors.requester_employee_id"
            data-problem="requester_employee_id"
          />
          <FormSelect
            v-model="form.procurement_unit_id"
            label="Procurement Unit"
            placeholder="Select Unit"
            :options="procurementUnitOptions"
          />
          <FormSelect
            v-model="form.delivery_location_id"
            label="Delivery Location"
            placeholder="Select Location"
            :options="locationOptions"
          />
        </div>

        <template v-if="form.type_lookup_value_id === 'purchase'">
          <div class="card-row-divider"></div>

          <div class="form-grid-3">
            <FormSelect
              v-model="form.urgency_lookup_value_id"
              label="Urgency"
              :error="fieldErrors.urgency_lookup_value_id"
              data-problem="urgency_lookup_value_id"
              placeholder="Select Urgency"
              :options="requisitionUrgencyOptions"
              required
            />
            <FormSelect
              v-model="form.source_lookup_value_id"
              label="Demand Source"
              :error="fieldErrors.source_lookup_value_id"
              data-problem="source_lookup_value_id"
              placeholder="Select Source"
              :options="requisitionSourceOptions"
              required
            />
            <FormSelect
              v-model="form.service_owner_employee_id"
              label="Service Owner"
              placeholder="Select Employee"
              :options="employeeOptions"
            />
          </div>

          <div v-if="form.source_lookup_value_id !== 'manual'" class="form-grid-3">
            <FormInput
              v-model="form.source_reference"
              label="Source Reference"
            />
          </div>
        </template>
      </div>

      <!-- Dedicated Collapsible Rich Text Card: Justification -->
      <div class="clean-card accordion-card">
        <div
          class="card-accordion-header"
          :class="{ 'is-collapsed': !isJustificationOpen }"
          @click="isJustificationOpen = !isJustificationOpen"
        >
          <span class="card-accordion-title">Justification</span>
          <ChevronDown v-if="isJustificationOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isJustificationOpen" class="card-accordion-body">
          <FormRichText
            v-model="form.justification"
            :max-length="5000"
          />
        </div>
      </div>

      <!-- Dedicated Collapsible Rich Text Card: Additional Notes -->
      <div class="clean-card accordion-card">
        <div
          class="card-accordion-header"
          :class="{ 'is-collapsed': !isNotesOpen }"
          @click="isNotesOpen = !isNotesOpen"
        >
          <span class="card-accordion-title">Additional Notes</span>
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

    <!-- TAB 2: REQUISITION LINES (PurchaseRequisitionLine) -->
    <div v-show="activeTab === 'lines'" class="tab-panel-stack">
      <div class="clean-card subtable-card-container" data-problem="lines">
        <div class="subtable-summary-bar">
          <div>
            <h3 class="subtable-heading">Requisition Lines</h3>
            <p class="subtable-subheading">
              Click the expand icon on any row to configure plan linkage, budget line, cost center, asset details, or technical specification.
            </p>
          </div>
          <div class="total-badge-box">
            <span class="total-label">Estimated Total:</span>
            <span class="total-value"><MoneyValue :value="formatMoney(totalEstimatedAmount, form.currency_id)" /></span>
            <BaseBadge
              v-if="isPurchaseRequestType && liveBudgetBreaches.length > 0"
              color="warning"
              size="sm"
            >
              Over Budget
            </BaseBadge>
            <BaseBadge
              v-else-if="isPurchaseRequestType && livePlanBreaches.length > 0"
              color="warning"
              size="sm"
            >
              Over Plan
            </BaseBadge>
            <BaseBadge
              v-else-if="isPurchaseRequestType && liveUnplannedLineNumbers.length > 0"
              color="warning"
              size="sm"
            >
              Unplanned
            </BaseBadge>
            <BaseBadge
              v-else-if="isPurchaseRequestType && totalEstimatedAmount > 0"
              color="success"
              size="sm"
            >
              Within Plan &amp; Budget
            </BaseBadge>
          </div>
        </div>

        <div v-if="hasLivePolicyWarning" class="live-alert-stack">
          <BaseAlert
            v-if="liveBudgetBreaches.length > 0"
            type="subtle"
            status="warning"
            title="Exceeds Budget Line Available Balance"
            :description="`${liveBudgetBreaches[0].label} (Line${liveBudgetBreaches[0].lineNums.length > 1 ? 's' : ''} #${liveBudgetBreaches[0].lineNums.join(', #')}): requested ${formatMoney(liveBudgetBreaches[0].requested, form.currency_id)} vs. available ${formatMoney(liveBudgetBreaches[0].available, form.currency_id)}${liveBudgetBreaches.length > 1 ? ` (+${liveBudgetBreaches.length - 1} more budget line${liveBudgetBreaches.length > 2 ? 's' : ''})` : ''}. You can still submit this requisition, but approval will require an Over Budget Policy Exception.`"
          >
            <template #title-badge>
              <BaseBadge color="warning" size="sm">
                +<MoneyValue :value="formatMoney(liveBudgetBreaches[0].excess, form.currency_id)" /> Over
              </BaseBadge>
            </template>
          </BaseAlert>

          <BaseAlert
            v-if="livePlanBreaches.length > 0"
            type="subtle"
            status="warning"
            title="Exceeds Procurement Plan Line Remaining Ceiling"
            :description="`${livePlanBreaches[0].label} (Line${livePlanBreaches[0].lineNums.length > 1 ? 's' : ''} #${livePlanBreaches[0].lineNums.join(', #')}): requested ${formatMoney(livePlanBreaches[0].requestedAmt, form.currency_id)} (${livePlanBreaches[0].requestedQty.toLocaleString()} ${livePlanBreaches[0].uom}) against remaining ${formatMoney(livePlanBreaches[0].remainingAmt, form.currency_id)} (${livePlanBreaches[0].remainingQty.toLocaleString()} ${livePlanBreaches[0].uom})${livePlanBreaches.length > 1 ? ` (+${livePlanBreaches.length - 1} more plan line${livePlanBreaches.length > 2 ? 's' : ''})` : ''}.`"
          >
            <template #title-badge>
              <BaseBadge color="warning" size="sm">
                {{
                  livePlanBreaches[0].excessAmt > 0
                    ? `+${formatMoney(livePlanBreaches[0].excessAmt, form.currency_id)} Over`
                    : `+${(livePlanBreaches[0].requestedQty - livePlanBreaches[0].remainingQty).toLocaleString()} ${livePlanBreaches[0].uom} Over`
                }}
              </BaseBadge>
            </template>
          </BaseAlert>

          <BaseAlert
            v-if="liveUnplannedLineNumbers.length > 0"
            type="subtle"
            status="warning"
            title="Unplanned Requisition Line Detected"
            :description="`Line${liveUnplannedLineNumbers.length > 1 ? 's' : ''} #${liveUnplannedLineNumbers.join(', #')} ${liveUnplannedLineNumbers.length > 1 ? 'are' : 'is'} not linked to an approved Procurement Plan Line. You can still submit, but approval will require an Unplanned Purchase Policy Exception.`"
          >
            <template #title-badge>
              <BaseBadge color="warning" size="sm">
                {{ liveUnplannedLineNumbers.length }} Unplanned Line{{ liveUnplannedLineNumbers.length === 1 ? '' : 's' }}
              </BaseBadge>
            </template>
          </BaseAlert>
        </div>

        <DynamicSubTable
          v-model="lines"
          :columns="lineColumns"
          entityName="Requisition Line"
          entityNamePlural="Requisition Lines"

          :newRowFactory="createDefaultLine"
        >
          <template #cell-estimated_amount="{ row }">
            <div class="cell-readonly-text">
              <MoneyValue
                :value="formatMoney((Number(row.requested_quantity) || 0) * (Number(row.estimated_unit_price) || 0), form.currency_id)"
              />
            </div>
          </template>

          <template #expand-modal="{ row }">
            <div class="modal-expand-grid">
              <div class="form-grid-2">
                <FormSelect
                  v-model="row.product_id"
                  label="Product"
                  placeholder="Select Product"
                  :options="productOptions"
                  :searchable="true"
                />
                <FormSelect
                  v-model="row.procurement_category_id"
                  label="Procurement Category"
                  placeholder="Select Category"
                  :options="categoryOptions"
                  required
                />
              </div>

              <div class="form-grid-2">
                <FormInput
                  v-model.number="row.requested_quantity"
                  type="number"
                  label="Requested Quantity"
                  :min="1"
                  :step="1"
                  required
                />
                <FormSelect
                  v-model="row.measurement_id"
                  label="Request Unit (UOM)"
                  placeholder="Select UOM"
                  :options="uomOptions"
                />
              </div>

              <div class="form-grid-2">
                <FormInput
                  v-model.number="row.estimated_unit_price"
                  type="number"
                  label="Estimated Unit Price"
                  :min="0"
                  :step="1"
                  required
                />
                <FormSelect
                  v-model="row.procurement_plan_version_line_id"
                  label="Procurement Plan Line"
                  placeholder="Select Plan Line"
                  :options="planLineSelectOptions"
                />
              </div>

              <div class="form-grid-2">
                <FormInput
                  v-model.number="row.conversion_factor"
                  type="number"
                  label="Stock Conversion Factor"
                  :min="0.0001"
                  :step="0.1"
                />
                <FormSelect
                  v-model="row.stock_measurement_id"
                  label="Stock Unit"
                  placeholder="Select UOM"
                  :options="uomOptions"
                />
              </div>

              <div class="form-grid-2">
                <FormInput
                  :model-value="`${((Number(row.requested_quantity) || 0) * (Number(row.conversion_factor) || 1)).toLocaleString()} ${row.stock_measurement_id || row.measurement_id || ''}`.trim()"
                  label="Requested Stock Quantity"
                  disabled
                />
                <FormInput
                  v-model="row.required_date"
                  type="date"
                  label="Line Required Date"
                />
              </div>

              <div class="form-grid-2">
                <FormSelect
                  v-model="row.budget_line_id"
                  label="Budget Line"
                  placeholder="Select Budget Line"
                  :options="budgetLineSelectOptions"
                />
                <FormSelect
                  v-model="row.cost_center_dimension_id"
                  label="Cost Center"
                  placeholder="Select Cost Center"
                  :options="costCenterOptions"
                />
              </div>

              <div class="form-grid-2">
                <FormSelect
                  v-model="row.project_dimension_id"
                  label="Project Dimension"
                  placeholder="Select Project"
                  :options="projectOptions"
                />
                <FormSelect
                  v-model="row.location_id"
                  label="Delivery Location"
                  placeholder="Select Location"
                  :options="locationOptions"
                />
              </div>

              <div class="form-grid-2">
                <FormSelect
                  v-model="row.suggested_supplier_id"
                  label="Suggested Supplier"
                  placeholder="Select Supplier"
                  :options="suggestedSupplierOptions"
                />
                <FormSelect
                  v-model="row.asset_category_id"
                  label="Asset Category"
                  placeholder="Select Asset"
                  :options="assetCategoryOptions"
                />
              </div>

              <div class="form-grid-2">
                <FormSelect
                  v-model="row.custodian_employee_id"
                  label="Asset Custodian"
                  placeholder="Select Employee"
                  :options="employeeOptions"
                />
                <FormInput v-model="row.service_period_from" type="date" label="Service Period From" />
              </div>

              <div class="form-grid-2">
                <FormInput v-model="row.service_period_to" type="date" label="Service Period To" />
              </div>

              <FormTextarea
                v-model="row.description"
                label="Item Description"
                :required="!row.product_id"
                :rows="3"
              />

              <FormTextarea
                v-model="row.specification"
                label="Technical Specification"
                :rows="3"
              />
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pr-create-page {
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

/* Collapsible Accordion Card (exact QMT / ProcurementPlanCreate standard) */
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
  gap: 6px;
}

.modal-readonly-label {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.modal-readonly-box {
  min-height: 40px;
  padding: 9px 12px;
  border-radius: 10px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  display: flex;
  align-items: center;
}

@media (max-width: 960px) {
  .form-grid-2,
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
