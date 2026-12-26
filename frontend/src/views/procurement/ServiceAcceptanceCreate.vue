<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { FileText, ListChecks, MoreVertical, Save } from 'lucide-vue-next';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormFileUpload, { type UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { todayIso } from '../../utils/dateFormat';
import {
  serviceAcceptancesStore,
  type ServiceAcceptanceRecord,
  type ServiceAcceptanceLineRecord,
  type ServiceAcceptanceType,
  type ServiceAcceptanceStatus,
  serviceAcceptanceTypeOptions,
  serviceOwnerSelectOptions,
  getServicePoOptions,
  getPurchaseOrderById,
  getRemainingServicePoLineQty,
  findContractForPurchaseOrder,
  getContractMilestoneOptions,
  getSupplierPriceListItemOptions,
  formatCurrency,
  stripRichHtml
} from './goodsReceiptData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editingId = computed(() => (route.params.id ? Number(route.params.id) : null));
const existingAcceptance = computed(() =>
  editingId.value
    ? serviceAcceptancesStore.value.find((a) => a.id === editingId.value) ?? null
    : null
);
const isEditMode = computed(() => Boolean(existingAcceptance.value));
const isLockedAcceptance = computed(() =>
  Boolean(
    existingAcceptance.value &&
      existingAcceptance.value.status !== 'draft' &&
      existingAcceptance.value.status !== 'returned'
  )
);

const queryPoId = (route.query.po as string) || '';
const deepLinkedPo = computed(() => (queryPoId ? getPurchaseOrderById(Number(queryPoId)) : null));
const isPoLockedFromLink = computed(() => Boolean(queryPoId && deepLinkedPo.value));

const servicePoOptions = computed(() => [
  ...(isPoLockedFromLink.value || isEditMode.value
    ? []
    : [{ value: '', label: 'Select Service PO' }]),
  ...getServicePoOptions(
    existingAcceptance.value?.purchase_order_id ?? deepLinkedPo.value?.id ?? null
  )
]);

const isSaved = ref(Boolean(existingAcceptance.value));
const isDraftState = ref(Boolean(existingAcceptance.value && existingAcceptance.value.status === 'draft'));
const isHydrating = ref(false);
const isDeliverableOpen = ref(false);
const isEvidenceOpen = ref(false);
const isPerformanceOpen = ref(false);
const isDocumentsOpen = ref(false);

const uploadedFiles = ref<UploadedDocumentFile[]>(
  existingAcceptance.value?.document_files
    ? existingAcceptance.value.document_files.map((f) => ({ ...f }))
    : []
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Service Acceptances', to: '/procurement/service-acceptances' },
  {
    label: existingAcceptance.value
      ? `Edit ${existingAcceptance.value.acceptance_number}`
      : 'Create Service Acceptance'
  }
]);

// ─── Form State (1:1 procurement-v4.sql ServiceAcceptance; zero phantom booleans) ───
const createDefaultForm = () => {
  if (existingAcceptance.value) {
    const rec = existingAcceptance.value;
    return {
      purchase_order_id: String(rec.purchase_order_id),
      purchase_order_number: rec.purchase_order_number,
      supplier_id: rec.supplier_id ?? 0,
      supplier_name: rec.supplier_name,
      procurement_contract_id: rec.procurement_contract_id
        ? String(rec.procurement_contract_id)
        : '',
      procurement_contract_number: rec.procurement_contract_number || '',
      service_period_from: rec.service_period_from,
      service_period_to: rec.service_period_to,
      acceptance_type: rec.acceptance_type as ServiceAcceptanceType,
      is_final_acceptance: rec.is_final_acceptance,
      service_owner_employee_id: String(rec.service_owner_employee_id || ''),
      service_owner_name: rec.service_owner_name,
      retention_percent: Number(rec.retention_percent || 0),
      retention_amount: Number(rec.retention_amount || 0),
      deliverable_description: rec.deliverable_description,
      completion_evidence: rec.completion_evidence,
      performance_note: rec.performance_note || ''
    };
  }
  const po = deepLinkedPo.value;
  if (po) {
    const contract = findContractForPurchaseOrder(po);
    return {
      purchase_order_id: String(po.id),
      purchase_order_number: po.order_number,
      supplier_id: po.supplier_id,
      supplier_name: po.supplier_name,
      procurement_contract_id: contract ? String(contract.id) : '',
      procurement_contract_number: contract?.contract_number ?? '',
      service_period_from: todayIso(),
      service_period_to: '',
      acceptance_type: 'periodic' as ServiceAcceptanceType,
      is_final_acceptance: false,
      service_owner_employee_id: '',
      service_owner_name: '',
      retention_percent: Number(contract?.retention_percent || 0),
      retention_amount: 0,
      deliverable_description: po.lines[0]?.description || '',
      completion_evidence: '',
      performance_note: ''
    };
  }
  return {
    purchase_order_id: '',
    purchase_order_number: '',
    supplier_id: 0,
    supplier_name: '',
    procurement_contract_id: '',
    procurement_contract_number: '',
    service_period_from: todayIso(),
    service_period_to: '',
    acceptance_type: 'periodic' as ServiceAcceptanceType,
    is_final_acceptance: false,
    service_owner_employee_id: '',
    service_owner_name: '',
    retention_percent: 0,
    retention_amount: 0,
    deliverable_description: '',
    completion_evidence: '',
    performance_note: ''
  };
};

interface ServiceLineDraft {
  id: number;
  line_number: number;
  purchase_order_line_id: string;
  description: string;
  accepted_quantity: string | number;
  accepted_percent: string | number;
  unit: string;
  unit_price: number;
  accepted_amount: number;
  deduction_amount: number;
  deduction_reason: string;
  contract_milestone_id: string;
  contract_milestone_label: string;
  supplier_price_list_item_id: string;
  supplier_price_list_item_label: string;
  _synced_po_line_id?: string;
  _synced_milestone_id?: string;
  _synced_price_list_id?: string;
  _synced_qty?: string;
}

const form = ref(createDefaultForm());
const fieldErrors = ref<Record<string, string>>({});

const clearError = (key: string) => {
  if (fieldErrors.value[key]) delete fieldErrors.value[key];
};

const selectedPo = computed(() =>
  form.value.purchase_order_id ? getPurchaseOrderById(Number(form.value.purchase_order_id)) : null
);
const linkedContract = computed(() => findContractForPurchaseOrder(selectedPo.value));
const hasContractRetention = computed(() => Boolean(form.value.procurement_contract_id));
const currencyCode = computed(() => selectedPo.value?.currency_code || 'ETB');

const makeNewLineForSelectedPo = (idx = 0): ServiceLineDraft => {
  const po = selectedPo.value;
  const firstPoLine = po?.lines[0];
  const unitPrice = Number(firstPoLine?.unit_price || 0);
  const poLineIdStr = firstPoLine ? String(firstPoLine.id) : '';
  return {
    id: Date.now() + idx + Math.floor(Math.random() * 1000),
    line_number: idx + 1,
    purchase_order_line_id: poLineIdStr,
    description: firstPoLine?.description || '',
    accepted_quantity: 1,
    accepted_percent: '',
    unit: firstPoLine?.measurement_unit || 'month',
    unit_price: unitPrice,
    accepted_amount: unitPrice,
    deduction_amount: 0,
    deduction_reason: '',
    contract_milestone_id: firstPoLine?.contract_milestone_id
      ? String(firstPoLine.contract_milestone_id)
      : '',
    contract_milestone_label: '',
    supplier_price_list_item_id: '',
    supplier_price_list_item_label: '',
    _synced_po_line_id: poLineIdStr,
    _synced_milestone_id: firstPoLine?.contract_milestone_id
      ? String(firstPoLine.contract_milestone_id)
      : '',
    _synced_price_list_id: '',
    _synced_qty: '1'
  };
};

const buildLinesForPo = (
  poIdStr: string,
  accType: ServiceAcceptanceType = 'periodic'
): ServiceLineDraft[] => {
  const po = poIdStr ? getPurchaseOrderById(Number(poIdStr)) : null;
  if (!po || po.lines.length === 0) return [];
  const contract = findContractForPurchaseOrder(po);
  const contractMilestones = contract ? getContractMilestoneOptions(contract.id) : [];

  return po.lines.map((pl, idx) => {
    const remaining = getRemainingServicePoLineQty(
      po.id,
      pl.id,
      existingAcceptance.value?.id ?? null
    );
    const defaultQty =
      accType === 'full'
        ? remaining > 0
          ? remaining
          : Number(pl.ordered_quantity || 1)
        : remaining > 0 && remaining < 1
          ? remaining
          : 1;
    const unitPrice = Number(pl.unit_price || 0);
    const msIdStr = pl.contract_milestone_id ? String(pl.contract_milestone_id) : '';
    const msOpt = msIdStr ? contractMilestones.find((m) => m.value === msIdStr) : undefined;
    return {
      id: Date.now() + idx + 1,
      line_number: idx + 1,
      purchase_order_line_id: String(pl.id),
      description: pl.description,
      accepted_quantity: defaultQty,
      accepted_percent: msOpt?.milestone_percent ?? '',
      unit: pl.measurement_unit || 'month',
      unit_price: unitPrice,
      accepted_amount: Number(
        (msOpt ? Number(msOpt.milestone_value || 0) : defaultQty * unitPrice).toFixed(2)
      ),
      deduction_amount: 0,
      deduction_reason: '',
      contract_milestone_id: msIdStr,
      contract_milestone_label: msOpt?.label || '',
      supplier_price_list_item_id: '',
      supplier_price_list_item_label: '',
      _synced_po_line_id: String(pl.id),
      _synced_milestone_id: msIdStr,
      _synced_price_list_id: '',
      _synced_qty: String(defaultQty)
    };
  });
};

const createInitialLines = (): ServiceLineDraft[] => {
  if (existingAcceptance.value && existingAcceptance.value.lines.length > 0) {
    const po = getPurchaseOrderById(existingAcceptance.value.purchase_order_id);
    return existingAcceptance.value.lines.map((l, idx) => {
      const poLine = po?.lines.find((pl) => pl.id === l.purchase_order_line_id);
      const qty =
        l.accepted_quantity !== null && l.accepted_quantity !== undefined
          ? l.accepted_quantity
          : '';
      const unitPrice = Number(
        poLine?.unit_price || (Number(qty) > 0 ? Number(l.accepted_amount || 0) / Number(qty) : 0)
      );
      return {
        id: l.id,
        line_number: l.line_number || idx + 1,
        purchase_order_line_id: l.purchase_order_line_id ? String(l.purchase_order_line_id) : '',
        description: l.description,
        accepted_quantity: qty,
        accepted_percent:
          l.accepted_percent !== null && l.accepted_percent !== undefined
            ? l.accepted_percent
            : '',
        unit: l.unit || poLine?.measurement_unit || 'month',
        unit_price: unitPrice,
        accepted_amount: Number(l.accepted_amount || 0),
        deduction_amount: Number(l.deduction_amount || 0),
        deduction_reason: l.deduction_reason || '',
        contract_milestone_id: l.contract_milestone_id ? String(l.contract_milestone_id) : '',
        contract_milestone_label: l.contract_milestone_label || '',
        supplier_price_list_item_id: l.supplier_price_list_item_id
          ? String(l.supplier_price_list_item_id)
          : '',
        supplier_price_list_item_label: l.supplier_price_list_item_label || '',
        _synced_po_line_id: l.purchase_order_line_id ? String(l.purchase_order_line_id) : '',
        _synced_milestone_id: l.contract_milestone_id ? String(l.contract_milestone_id) : '',
        _synced_price_list_id: l.supplier_price_list_item_id
          ? String(l.supplier_price_list_item_id)
          : '',
        _synced_qty: String(qty)
      };
    });
  }
  return buildLinesForPo(form.value.purchase_order_id);
};

// Always initialize with at least 1 default/example row for DynamicSubTable
const linesList = ref<ServiceLineDraft[]>(createInitialLines());

// ─── Reference Select Options ────────────────────────────────────────────────
const selectedPoLineOptions = computed(() => {
  const po = selectedPo.value;
  if (!po) return [];
  return po.lines.map((pl) => ({
    value: String(pl.id),
    label: `Line #${pl.line_number} — ${pl.description}`
  }));
});

const contractMilestoneOptions = computed(() => [
  { value: '', label: 'None' },
  ...getContractMilestoneOptions(
    form.value.procurement_contract_id ? Number(form.value.procurement_contract_id) : null
  )
]);
const hasAvailableMilestones = computed(() => contractMilestoneOptions.value.length > 1);

const priceListOptions = computed(() => [
  { value: '', label: 'None (Use PO Line Rate)' },
  ...getSupplierPriceListItemOptions(form.value.supplier_id || null)
]);

const isMilestoneType = computed(() => form.value.acceptance_type === 'milestone');

// ─── Financial Rollups & Bidirectional Retention Sync ────────────────────────
const grossTotal = computed(() =>
  linesList.value.reduce((acc, l) => acc + Number(l.accepted_amount || 0), 0)
);
const deductionTotal = computed(() =>
  linesList.value.reduce((acc, l) => acc + Number(l.deduction_amount || 0), 0)
);
const netBeforeRetention = computed(() => Math.max(0, grossTotal.value - deductionTotal.value));

const isSyncingRetention = ref(false);

const updateRetentionFromPercent = (pctVal: string | number | null) => {
  isSyncingRetention.value = true;
  const pct = pctVal === '' || pctVal === null ? 0 : Math.min(100, Math.max(0, Number(pctVal)));
  form.value.retention_percent = pct;
  form.value.retention_amount = Number(((netBeforeRetention.value * pct) / 100).toFixed(2));
  isSyncingRetention.value = false;
};

const updateRetentionFromAmount = (amtVal: string | number | null) => {
  isSyncingRetention.value = true;
  const amt =
    amtVal === '' || amtVal === null
      ? 0
      : Math.min(netBeforeRetention.value, Math.max(0, Number(amtVal)));
  form.value.retention_amount = amt;
  form.value.retention_percent =
    netBeforeRetention.value > 0
      ? Number(((amt / netBeforeRetention.value) * 100).toFixed(2))
      : 0;
  isSyncingRetention.value = false;
};

watch(
  netBeforeRetention,
  () => {
    if (isSyncingRetention.value || isHydrating.value) return;
    if (!hasContractRetention.value) {
      form.value.retention_percent = 0;
      form.value.retention_amount = 0;
      return;
    }
    form.value.retention_amount = Number(
      ((netBeforeRetention.value * Number(form.value.retention_percent || 0)) / 100).toFixed(2)
    );
  },
  { immediate: !isEditMode.value }
);

const netTotal = computed(() =>
  Math.max(0, netBeforeRetention.value - Number(form.value.retention_amount || 0))
);

const periodToError = computed(() => {
  if (fieldErrors.value.service_period_to) return fieldErrors.value.service_period_to;
  if (
    form.value.service_period_from &&
    form.value.service_period_to &&
    form.value.service_period_to < form.value.service_period_from
  ) {
    return 'Service Period To must be on or after Service Period From.';
  }
  return '';
});

const retentionHint = computed(() => {
  const baseRate = Number(linkedContract.value?.retention_percent || 0);
  return baseRate > 0 ? `Contract default retention: ${baseRate}%.` : 'Contract specifies 0% retention.';
});

// ─── Cascading Handlers ──────────────────────────────────────────────────────
const handleSourcePoChange = (val: string | number | (string | number)[] | null) => {
  const idStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  form.value.purchase_order_id = idStr;
  clearError('purchase_order_id');

  const po = idStr ? getPurchaseOrderById(Number(idStr)) : null;
  if (!po) {
    form.value.purchase_order_number = '';
    form.value.supplier_id = 0;
    form.value.supplier_name = '';
    form.value.procurement_contract_id = '';
    form.value.procurement_contract_number = '';
    form.value.retention_percent = 0;
    form.value.retention_amount = 0;
    if (!existingAcceptance.value) {
      form.value.deliverable_description = '';
      linesList.value = [];
    }
    return;
  }

  form.value.purchase_order_number = po.order_number;
  form.value.supplier_id = po.supplier_id;
  form.value.supplier_name = po.supplier_name;

  const contract = findContractForPurchaseOrder(po);
  form.value.procurement_contract_id = contract ? String(contract.id) : '';
  form.value.procurement_contract_number = contract?.contract_number ?? '';
  form.value.retention_percent = contract ? Number(contract.retention_percent || 0) : 0;
  if (!contract) form.value.retention_amount = 0;

  if (!existingAcceptance.value) {
    form.value.deliverable_description = po.lines[0]?.description || '';
    linesList.value = buildLinesForPo(idStr, form.value.acceptance_type);
  }
};

const handleOwnerChange = (val: string | number | (string | number)[] | null) => {
  const empIdStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  form.value.service_owner_employee_id = empIdStr;
  clearError('service_owner_employee_id');
  const found = serviceOwnerSelectOptions.find((o) => o.value === empIdStr);
  form.value.service_owner_name = found ? found.label.split(' (')[0] : '';
};

watch(
  () => form.value.acceptance_type,
  (nextType, prevType) => {
    if (isHydrating.value) return;
    if (nextType === 'final') form.value.is_final_acceptance = true;
    else if (prevType === 'final') form.value.is_final_acceptance = false;

    if (nextType === 'full' && !existingAcceptance.value && selectedPo.value) {
      const po = selectedPo.value;
      linesList.value.forEach((row) => {
        const poLine = po.lines.find((pl) => String(pl.id) === String(row.purchase_order_line_id));
        if (!poLine) return;
        const rem = getRemainingServicePoLineQty(po.id, poLine.id, null);
        const fullQty = rem > 0 ? rem : Number(poLine.ordered_quantity || 1);
        row.accepted_quantity = fullQty;
        row._synced_qty = String(fullQty);
        if (!row.contract_milestone_id && Number(row.unit_price || 0) > 0) {
          row.accepted_amount = Number((fullQty * Number(row.unit_price)).toFixed(2));
        }
      });
    }
  }
);

const syncServiceLineCascades = (rows: ServiceLineDraft[]) => {
  const po = selectedPo.value;
  const milestones = getContractMilestoneOptions(
    form.value.procurement_contract_id ? Number(form.value.procurement_contract_id) : null
  );
  const priceItems = getSupplierPriceListItemOptions(form.value.supplier_id || null);

  rows.forEach((row, idx) => {
    if (row.line_number !== idx + 1) row.line_number = idx + 1;

    const poLineIdStr = String(row.purchase_order_line_id || '');
    if (poLineIdStr !== String(row._synced_po_line_id || '')) {
      row._synced_po_line_id = poLineIdStr;
      const poLine = po?.lines.find((pl) => String(pl.id) === poLineIdStr);
      if (poLine) {
        row.description = poLine.description;
        row.unit = poLine.measurement_unit || 'month';
        row.unit_price = Number(poLine.unit_price || 0);
        const qty = Number(row.accepted_quantity || 1);
        row.accepted_amount = Number((qty * row.unit_price).toFixed(2));
        if (poLine.contract_milestone_id && !row.contract_milestone_id) {
          row.contract_milestone_id = String(poLine.contract_milestone_id);
        }
      }
    }

    const msIdStr = String(row.contract_milestone_id || '');
    if (msIdStr !== String(row._synced_milestone_id || '')) {
      row._synced_milestone_id = msIdStr;
      const ms = milestones.find((m) => m.value === msIdStr);
      if (ms) {
        row.contract_milestone_label = ms.label;
        row.accepted_amount = Number(ms.milestone_value || 0);
        if (ms.milestone_percent !== null) row.accepted_percent = ms.milestone_percent;
      } else {
        row.contract_milestone_label = '';
      }
    }

    const plIdStr = String(row.supplier_price_list_item_id || '');
    if (plIdStr !== String(row._synced_price_list_id || '')) {
      row._synced_price_list_id = plIdStr;
      const plItem = priceItems.find((p) => p.value === plIdStr);
      if (plItem) {
        row.supplier_price_list_item_label = plItem.label;
        row.unit = plItem.measurement || row.unit;
        row.unit_price = Number(plItem.unit_price || 0);
        const qty = Number(row.accepted_quantity || 1);
        row.accepted_amount = Number((qty * row.unit_price).toFixed(2));
      } else {
        row.supplier_price_list_item_label = '';
      }
    }

    const qtyStr = String(row.accepted_quantity ?? '');
    if (qtyStr !== String(row._synced_qty ?? '')) {
      row._synced_qty = qtyStr;
      if (qtyStr !== '' && Number(row.unit_price || 0) > 0 && !row.contract_milestone_id) {
        row.accepted_amount = Number(
          (Math.max(0, Number(qtyStr)) * Number(row.unit_price)).toFixed(2)
        );
      }
    }

    if (Number(row.deduction_amount || 0) <= 0 && row.deduction_reason) {
      row.deduction_reason = '';
    }
  });
};

watch(
  linesList,
  (rows) => {
    if (!isHydrating.value) syncServiceLineCascades(rows);
  },
  { deep: true }
);

watch(
  [form, linesList, uploadedFiles],
  () => {
    if (!isHydrating.value) isSaved.value = false;
  },
  { deep: true }
);

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft: isDraftState,
  isHydrating,
  captureState: () => ({
    form: form.value,
    linesList: linesList.value,
    uploadedFiles: uploadedFiles.value
  }),
  restoreState: (snap) => {
    form.value = snap.form;
    linesList.value = snap.linesList;
    uploadedFiles.value = snap.uploadedFiles;
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});
captureBaseline();

// ─── Primary Capsule Tabs ────────────────────────────────────────────────────
type TabId = 'details' | 'lines';
const activeTab = ref<TabId>('details');

const tabOptions = computed<BaseTabItem<TabId>[]>(() => [
  { id: 'details', label: 'Acceptance Details', icon: FileText },
  { id: 'lines', label: 'Service Lines', icon: ListChecks, count: linesList.value.length }
]);

// 5 Core Scanning Columns Inline + Full SQL Fieldset in #expand-modal
const lineTableColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'purchase_order_line_id',
    label: 'PO Line',
    type: 'select',
    options: selectedPoLineOptions.value,
    unique: true,
    width: '185px',
    disabled: isLockedAcceptance.value || !form.value.purchase_order_id
  },
  ...(isMilestoneType.value && hasAvailableMilestones.value
    ? [
        {
          key: 'contract_milestone_id',
          label: 'Milestone',
          type: 'select' as const,
          options: contractMilestoneOptions.value,
          placeholder: 'Select Milestone',
          minWidth: '200px',
          disabled: isLockedAcceptance.value
        }
      ]
    : []),
  {
    key: 'description',
    label: 'Deliverable',
    type: 'text',
    minWidth: '220px',
    disabled: isLockedAcceptance.value
  },
  {
    key: 'accepted_quantity',
    label: 'Qty',
    type: 'number',
    min: 0,
    width: '100px',
    disabled: isLockedAcceptance.value
  },
  {
    key: 'accepted_amount',
    label: `Gross (${currencyCode.value})`,
    type: 'number',
    min: 0,
    width: '140px',
    disabled: isLockedAcceptance.value
  },
  {
    key: 'deduction_amount',
    label: `SLA Deduction (${currencyCode.value})`,
    type: 'number',
    min: 0,
    width: '150px',
    disabled: isLockedAcceptance.value
  },
  ...(linesList.value.some((l) => Number(l.deduction_amount || 0) > 0)
    ? [
        {
          key: 'deduction_reason',
          label: 'Deduction Reason',
          type: 'text' as const,
          minWidth: '220px',
          disabled: (row: Record<string, any>) =>
            isLockedAcceptance.value || !(Number(row.deduction_amount || 0) > 0)
        }
      ]
    : []),
]);

const getDeductionError = (row: ServiceLineDraft): string => {
  const gross = Number(row.accepted_amount || 0);
  const ded = Number(row.deduction_amount || 0);
  if (ded < 0) return 'SLA Deduction cannot be negative.';
  if (ded > gross) return `Deduction cannot exceed gross (${formatCurrency(gross, currencyCode.value)}).`;
  return '';
};

const getPercentError = (row: ServiceLineDraft): string => {
  if (row.accepted_percent === '' || row.accepted_percent === null || row.accepted_percent === undefined) {
    return '';
  }
  const pct = Number(row.accepted_percent);
  return pct < 0 || pct > 100 ? 'Completion % must be between 0 and 100.' : '';
};

// ─── Save / Draft / Clear ────────────────────────────────────────────────────
const draftMenuItems: DropdownMenuItem[] = [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    onClick: () => persistAcceptance('draft')
  }
];

const clearForm = () => {
  if (isLockedAcceptance.value) return;
  isHydrating.value = true;
  form.value = createDefaultForm();
  linesList.value = createInitialLines();
  uploadedFiles.value = [];
  fieldErrors.value = {};
  clearProblems();
  activeTab.value = 'details';
  isSaved.value = false;
  isHydrating.value = false;
  toast.info('Form cleared.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (isDraft: boolean): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.value.purchase_order_id) {
    errors.purchase_order_id = 'Service purchase order is required.';
  }
  if (!isDraft && !form.value.acceptance_type) errors.acceptance_type = 'Acceptance type is required.';
  if (!form.value.service_period_from) {
    errors.service_period_from = 'Service Period From is required.';
  }
  if (!isDraft && !form.value.service_period_to) {
    errors.service_period_to = 'Service Period To is required.';
  }
  if (
    form.value.service_period_from &&
    form.value.service_period_to &&
    form.value.service_period_to < form.value.service_period_from
  ) {
    errors.service_period_to = 'Service Period To must be on or after Service Period From.';
  }
  if (!form.value.service_owner_employee_id) {
    errors.service_owner_employee_id = 'Certifying service owner is required.';
  }
  if (!isDraft && !stripRichHtml(form.value.deliverable_description)) {
    errors.deliverable_description = 'Deliverable scope delivered is required.';
  }
  if (!isDraft && !stripRichHtml(form.value.completion_evidence)) {
    errors.completion_evidence = 'Completion evidence is required.';
  }
  return errors;
};

const goToLine = (index: number, key: string) => {
  activeTab.value = 'lines';
  focusProblemTarget(...rowTargets('lines', index, key));
};

const openFieldSection = (key: string) => {
  activeTab.value = 'details';
  if (key === 'deliverable_description') isDeliverableOpen.value = true;
  if (key === 'completion_evidence') isEvidenceOpen.value = true;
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

const collectProblems = (isDraft: boolean): ChecklistProblem[] => {
  const problems = fieldProblems(collectErrors(isDraft), openFieldSection);
  const isStarted = (l: ServiceLineDraft) => Boolean(l.purchase_order_line_id || l.description.trim());

  // On submit a blank row is listed on its own below
  if (linesList.value.length === 0 || (isDraft && !linesList.value.some(isStarted))) {
    problems.push({
      id: 'lines-none',
      text: 'Add at least one service line.',
      go: () => {
        activeTab.value = 'lines';
        focusProblemTarget('[data-problem="lines"]');
      }
    });
  }
  linesList.value.forEach((l, idx) => {
    if (isDraft && !isStarted(l)) return;
    const gross = Number(l.accepted_amount || 0);
    const deduction = Number(l.deduction_amount || 0);
    const needsMilestone = isMilestoneType.value && hasAvailableMilestones.value;
    const id = `line-${l.id}`;
    const found = rowProblem(
      id,
      `Line ${idx + 1}`,
      [
        [!l.purchase_order_line_id, 'purchase_order_line_id', 'a PO line'],
        [!l.description.trim(), 'description', 'a deliverable'],
        [!isDraft && gross <= 0, 'accepted_amount', 'a gross amount above 0'],
        [!isDraft && deduction > 0 && !l.deduction_reason.trim(), 'deduction_reason', 'an SLA deduction reason'],
        [!isDraft && needsMilestone && !l.contract_milestone_id, 'contract_milestone_id', 'a contract milestone']
      ],
      (key) => goToLine(idx, key)
    );
    problems.push(...found);
    if (found.length === 0 && (deduction < 0 || deduction > gross)) {
      problems.push({
        id,
        text: `Line ${idx + 1}: the SLA deduction must be between 0 and the gross amount.`,
        go: () => goToLine(idx, 'deduction_amount')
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

const validateForm = (isDraft: boolean): boolean => {
  fieldErrors.value = collectErrors(isDraft);
  if (checkProblems(isDraft)) return true;
  if (fieldErrors.value.deliverable_description) isDeliverableOpen.value = true;
  if (fieldErrors.value.completion_evidence) isEvidenceOpen.value = true;
  activeTab.value = Object.keys(fieldErrors.value).length > 0 ? 'details' : 'lines';
  return false;
};

const persistAcceptance = (targetStatus: ServiceAcceptanceStatus) => {
  if (isLockedAcceptance.value) {
    toast.error('Only Draft or Returned service acceptances can be modified.');
    return;
  }
  const isDraft = targetStatus === 'draft';
  if (!validateForm(isDraft)) return;

  const cleanDeliverable = stripRichHtml(form.value.deliverable_description);
  const cleanEvidence = stripRichHtml(form.value.completion_evidence);
  const cleanPerformance = stripRichHtml(form.value.performance_note);

  const normalizeLines = (acceptanceId: number): ServiceAcceptanceLineRecord[] =>
    linesList.value
      .filter((l) => l.purchase_order_line_id && l.description.trim())
      .map((l, idx) => {
        const mOpt = l.contract_milestone_id
          ? contractMilestoneOptions.value.find((m) => m.value === l.contract_milestone_id)
          : undefined;
        const plOpt = l.supplier_price_list_item_id
          ? priceListOptions.value.find((p) => p.value === l.supplier_price_list_item_id)
          : undefined;
        return {
          id: Number(l.id) || Date.now() + idx,
          service_acceptance_id: acceptanceId,
          line_number: idx + 1,
          purchase_order_line_id: Number(l.purchase_order_line_id),
          description: l.description.trim(),
          accepted_quantity:
            l.accepted_quantity !== '' &&
            l.accepted_quantity !== null &&
            l.accepted_quantity !== undefined
              ? Number(l.accepted_quantity)
              : null,
          accepted_percent:
            l.accepted_percent !== '' &&
            l.accepted_percent !== null &&
            l.accepted_percent !== undefined
              ? Number(l.accepted_percent)
              : null,
          unit: l.unit || 'month',
          accepted_amount: Number(l.accepted_amount || 0),
          deduction_amount: Number(l.deduction_amount || 0),
          deduction_reason:
            Number(l.deduction_amount || 0) > 0 ? l.deduction_reason.trim() || null : null,
          contract_milestone_id: l.contract_milestone_id ? Number(l.contract_milestone_id) : null,
          contract_milestone_label: mOpt?.label || l.contract_milestone_label || null,
          supplier_price_list_item_id: l.supplier_price_list_item_id
            ? Number(l.supplier_price_list_item_id)
            : null,
          supplier_price_list_item_label: plOpt?.label || l.supplier_price_list_item_label || null,
          state: 'active'
        };
      });

  const nowIso = new Date().toISOString();

  if (existingAcceptance.value) {
    const rec = existingAcceptance.value;
    const prev = rec.status;
    rec.purchase_order_id = Number(form.value.purchase_order_id);
    rec.purchase_order_number = form.value.purchase_order_number;
    rec.supplier_id = form.value.supplier_id;
    rec.supplier_name = form.value.supplier_name;
    rec.procurement_contract_id = form.value.procurement_contract_id
      ? Number(form.value.procurement_contract_id)
      : null;
    rec.procurement_contract_number = form.value.procurement_contract_number || null;
    rec.service_period_from = form.value.service_period_from;
    rec.service_period_to = form.value.service_period_to || form.value.service_period_from;
    rec.acceptance_type = form.value.acceptance_type;
    rec.is_final_acceptance = form.value.is_final_acceptance;
    rec.service_owner_employee_id = Number(form.value.service_owner_employee_id);
    rec.service_owner_name = form.value.service_owner_name || 'Service Owner';
    rec.deliverable_description = cleanDeliverable || 'Pending deliverable scope entry.';
    rec.completion_evidence = cleanEvidence || 'Pending completion evidence.';
    rec.performance_note = cleanPerformance || null;
    rec.total_accepted_amount = grossTotal.value;
    rec.total_deduction_amount = deductionTotal.value;
    rec.retention_percent = hasContractRetention.value ? Number(form.value.retention_percent || 0) : 0;
    rec.retention_amount = hasContractRetention.value ? Number(form.value.retention_amount || 0) : 0;
    rec.net_amount = netTotal.value;
    const docId = rec.document_id ?? 8600 + rec.id;
    rec.document_id = docId;
    rec.document_files = uploadedFiles.value.map((f) => ({ ...f, document_id: docId }));
    rec.lines = normalizeLines(rec.id);
    rec.status = targetStatus;
    if (!rec.status_logs) rec.status_logs = [];
    if (prev !== targetStatus) {
      rec.status_logs.push({
        id: Date.now(),
        from_status: prev,
        to_status: targetStatus,
        changed_at: nowIso,
        changed_by: rec.service_owner_name,
        reason: targetStatus === 'draft' ? 'Saved as draft.' : 'Submitted for approval.'
      });
    }
    if (targetStatus === 'submitted' && rec.approvals) {
      if (rec.approvals[0]) {
        rec.approvals[0].decision = 'approved';
        rec.approvals[0].decided_at = nowIso.slice(0, 16).replace('T', ' ');
      }
      if (rec.approvals[1] && rec.approvals[1].decision === 'returned') {
        rec.approvals[1].decision = 'pending';
        rec.approvals[1].decided_at = null;
        rec.approvals[1].remark = null;
      }
    }

    isDraftState.value = targetStatus === 'draft';
    isSaved.value = true;
    toast.success(
      targetStatus === 'draft'
        ? `Saved ${rec.acceptance_number} as Draft.`
        : `Submitted ${rec.acceptance_number} for approval.`
    );
    router.push('/procurement/service-acceptances');
    return;
  }

  const nextId = Math.max(614, ...serviceAcceptancesStore.value.map((a) => a.id)) + 1;
  const docId = 8600 + nextId;
  const ownerName = form.value.service_owner_name || 'Service Owner';
  const created: ServiceAcceptanceRecord = {
    id: nextId,
    uuid: `srn-uuid-${nextId}`,
    entity_id: selectedPo.value?.entity_id ?? 2,
    document_id: docId,
    document_files: uploadedFiles.value.map((f) => ({ ...f, document_id: docId })),
    acceptance_number: `SRN-2026-${nextId - 604}`,
    purchase_order_id: Number(form.value.purchase_order_id),
    purchase_order_number: form.value.purchase_order_number,
    supplier_id: form.value.supplier_id,
    supplier_name: form.value.supplier_name,
    procurement_contract_id: form.value.procurement_contract_id
      ? Number(form.value.procurement_contract_id)
      : null,
    procurement_contract_number: form.value.procurement_contract_number || null,
    service_period_from: form.value.service_period_from,
    service_period_to: form.value.service_period_to || form.value.service_period_from,
    accepted_at: null,
    deliverable_description: cleanDeliverable || 'Pending deliverable scope entry.',
    completion_evidence: cleanEvidence || 'Pending completion evidence.',
    performance_note: cleanPerformance || null,
    is_final_acceptance: form.value.is_final_acceptance,
    acceptance_type: form.value.acceptance_type,
    service_owner_employee_id: Number(form.value.service_owner_employee_id),
    service_owner_name: ownerName,
    status: targetStatus,
    total_accepted_amount: grossTotal.value,
    total_deduction_amount: deductionTotal.value,
    retention_percent: hasContractRetention.value ? Number(form.value.retention_percent || 0) : 0,
    retention_amount: hasContractRetention.value ? Number(form.value.retention_amount || 0) : 0,
    net_amount: netTotal.value,
    state: 'active',
    approvals: [
      {
        id: docId * 10 + 1,
        document_id: docId,
        step_order: 1,
        step_name: 'Service Owner Verification',
        approver_name: ownerName,
        approver_role: 'Service Owner',
        decision: targetStatus === 'submitted' ? 'approved' : 'pending',
        decided_at: targetStatus === 'submitted' ? nowIso.slice(0, 16).replace('T', ' ') : null,
        remark: targetStatus === 'submitted' ? 'Deliverables and evidence verified.' : null
      },
      {
        id: docId * 10 + 2,
        document_id: docId,
        step_order: 2,
        step_name: 'Operations Head Acceptance Sign-Off',
        approver_name: 'Selamawit Bekele',
        approver_role: 'Head of Operations',
        decision: 'pending',
        decided_at: null,
        remark: null
      }
    ],
    status_logs: [
      {
        id: Date.now(),
        from_status: null,
        to_status: targetStatus,
        changed_at: nowIso,
        changed_by: ownerName,
        reason:
          targetStatus === 'draft'
            ? `Drafted service acceptance against ${form.value.purchase_order_number}.`
            : `Submitted service acceptance against ${form.value.purchase_order_number}.`
      }
    ],
    lines: normalizeLines(nextId)
  };

  serviceAcceptancesStore.value.unshift(created);
  isDraftState.value = targetStatus === 'draft';
  isSaved.value = true;
  toast.success(
    targetStatus === 'draft'
      ? `Saved ${created.acceptance_number} as Draft.`
      : `Created ${created.acceptance_number} and submitted for approval.`
  );
  router.push('/procurement/service-acceptances');
};
</script>

<template>
  <div class="create-page">
    <!-- Transparent Top Header Bar -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraftState" />
        </template>
      </AppBreadcrumb>

      <div class="header-actions">
        <BaseDropdownMenu
          v-if="!isLockedAcceptance"
          :items="draftMenuItems"
          align="right"
          minWidth="185px"
        >
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="md" aria-label="More options" @click="toggle">
              <MoreVertical :size="18" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          :disabled="isLockedAcceptance"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton
          variant="primary"
          size="md"
          :disabled="isLockedAcceptance"
          @click="persistAcceptance('submitted')"
        >
          Submit
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : 'Submit'"
      @select="goToProblem"
      @action="persistAcceptance(problemsAsDraft ? 'draft' : 'submitted')"
      @close="clearProblems"
    />

    <!-- Primary Capsule Tabs (Tabular 1:N Separation) -->
    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="tabOptions" type="rounded" />
    </div>

    <!-- TAB 1: ACCEPTANCE DETAILS (Zero Section Titles/Descriptions on Create Cards) -->
    <template v-if="activeTab === 'details'">
      <section class="form-card">
        <BaseAlert
          v-if="isLockedAcceptance"
          type="subtle"
          status="warning"
          title="Acceptance Certificate Locked"
          description="Only Draft or Returned service acceptance certificates can be modified directly."
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">Read-Only</BaseBadge>
          </template>
        </BaseAlert>

        <div class="form-grid-3">
          <FormSelect
            :model-value="form.purchase_order_id"
            label="Service Purchase Order"
            placeholder="Select Service PO"
            :options="servicePoOptions"
            :error="fieldErrors.purchase_order_id"
            data-problem="purchase_order_id"
            :disabled="isLockedAcceptance || isPoLockedFromLink || isEditMode"
            searchable
            :teleport="true"
            required
            @update:model-value="handleSourcePoChange"
          />
          <FormInput :model-value="form.supplier_name || '—'" label="Supplier" disabled />
          <FormInput
            :model-value="form.procurement_contract_number || 'None'"
            label="Linked Contract"
            disabled
          />
          <FormSelect
            v-model="form.acceptance_type"
            label="Acceptance Type"
            :error="fieldErrors.acceptance_type"
            data-problem="acceptance_type"
            placeholder="Select Type"
            :options="serviceAcceptanceTypeOptions"
            :disabled="isLockedAcceptance"
            :teleport="true"
            required
          />
          <FormSelect
            :model-value="form.service_owner_employee_id"
            label="Certifying Service Owner"
            placeholder="Select Service Owner"
            :options="serviceOwnerSelectOptions"
            :error="fieldErrors.service_owner_employee_id"
            data-problem="service_owner_employee_id"
            :disabled="isLockedAcceptance"
            searchable
            :teleport="true"
            required
            @update:model-value="handleOwnerChange"
          />
          <FormInput
            v-model="form.service_period_from"
            label="Service Period From"
            type="date"
            :error="fieldErrors.service_period_from"
            data-problem="service_period_from"
            :disabled="isLockedAcceptance"
            required
            @update:model-value="clearError('service_period_from')"
          />
          <FormInput
            v-model="form.service_period_to"
            label="Service Period To"
            type="date"
            :error="periodToError"
            data-problem="service_period_to"
            :disabled="isLockedAcceptance"
            required
            @update:model-value="clearError('service_period_to')"
          />
          <FormInput
            v-if="hasContractRetention"
            :model-value="form.retention_percent"
            label="Contract Retention (%)"
            type="number"
            min="0"
            max="100"
            step="0.5"
            :hint="retentionHint"
            :disabled="isLockedAcceptance"
            @update:model-value="updateRetentionFromPercent"
          />
          <FormInput
            v-if="hasContractRetention"
            :model-value="form.retention_amount"
            :label="`Retention Amount (${currencyCode})`"
            type="number"
            min="0"
            step="0.01"
            :disabled="isLockedAcceptance"
            @update:model-value="updateRetentionFromAmount"
          />
        </div>

        <!-- Standalone Real SQL Boolean (`ServiceAcceptance.is_final_acceptance`) -->
        <div class="checkbox-row">
          <FormCheckbox
            v-model="form.is_final_acceptance"
            label="Final Acceptance"
            description="Closes open PO service lines and starts the defect-liability and warranty clock."
            :disabled="isLockedAcceptance"
          />
        </div>

        <!-- Quiet Computed Financial Certification Rollup Strip -->
        <div class="totals-strip">
          <div class="total-cell">
            <span class="total-label">Gross Accepted</span>
            <span class="total-val tabular-nums">
              <MoneyValue :value="formatCurrency(grossTotal, currencyCode)" />
            </span>
          </div>
          <div class="total-cell">
            <span class="total-label">SLA Deductions</span>
            <span class="total-val tabular-nums">
              -<MoneyValue :value="formatCurrency(deductionTotal, currencyCode)" />
            </span>
          </div>
          <div class="total-cell">
            <span class="total-label">Contract Retention</span>
            <span class="total-val tabular-nums">
              -<MoneyValue :value="formatCurrency(form.retention_amount, currencyCode)" />
            </span>
          </div>
          <div class="total-cell">
            <span class="total-label">Net Payable</span>
            <span class="total-val total-val--strong tabular-nums">
              <MoneyValue :value="formatCurrency(netTotal, currencyCode)" />
            </span>
          </div>
        </div>
      </section>

      <!-- Collapsed-by-Default Rich Text & Document Accordions -->
      <BaseCollapsible
        v-model="isDeliverableOpen"
        title="Deliverable Scope Delivered"
        :default-open="false"
        radius="lg"
      >
        <FormRichText
          v-model="form.deliverable_description"
          placeholder=""
          :error="fieldErrors.deliverable_description"
          data-problem="deliverable_description"
          :disabled="isLockedAcceptance"
          :max-length="5000"
        />
      </BaseCollapsible>

      <BaseCollapsible
        v-model="isEvidenceOpen"
        title="Completion Evidence"
        :default-open="false"
        radius="lg"
      >
        <FormRichText
          v-model="form.completion_evidence"
          placeholder=""
          :error="fieldErrors.completion_evidence"
          data-problem="completion_evidence"
          :disabled="isLockedAcceptance"
          :max-length="5000"
        />
      </BaseCollapsible>

      <BaseCollapsible
        v-model="isPerformanceOpen"
        title="Performance & SLA Notes"
        :default-open="false"
        radius="lg"
      >
        <FormRichText
          v-model="form.performance_note"
          placeholder=""
          :disabled="isLockedAcceptance"
          :max-length="5000"
        />
      </BaseCollapsible>

      <BaseCollapsible
        v-model="isDocumentsOpen"
        title="Supporting Documents"
        :default-open="false"
        radius="lg"
      >
        <FormFileUpload
          v-model="uploadedFiles"
          :disabled="isLockedAcceptance"
          :uploaded-by="form.service_owner_name || 'Service Owner'"
        />
      </BaseCollapsible>
    </template>

    <!-- TAB 2: 1:N SERVICE LINES & SLA DEDUCTIONS (`DynamicSubTable`, + Add Row Only) -->
    <section v-else class="form-card" data-problem="lines">
      <div class="dynamic-head-row">
        <div class="dynamic-head">
          <h2 class="dynamic-title">Service Lines &amp; SLA Deductions</h2>
          <p class="dynamic-subtitle">
            Enter certified quantities, gross accepted value, and any SLA penalties. Expand any row for completion percentage, contract milestones, and deduction reasons.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Service Lines</span>
          <span class="subtable-stat-value tabular-nums">{{ linesList.length }}</span>
        </div>
      </div>

      <DynamicSubTable
        v-model="linesList"
        :columns="lineTableColumns"
        entity-name="Service Line"

        :new-row-factory="() => makeNewLineForSelectedPo(linesList.length)"
        :can-add-row="!isLockedAcceptance"
        :can-delete="!isLockedAcceptance"
        :can-duplicate="!isLockedAcceptance"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="expand-grid-2">
            <FormSelect
              v-model="(row as ServiceLineDraft).purchase_order_line_id"
              label="Source PO Line"
              placeholder="Select PO Line"
              :options="getRowOptions('purchase_order_line_id')"
              :disabled="isLockedAcceptance || !form.purchase_order_id"
              :teleport="true"
              required
            />
            <FormInput
              v-model="(row as ServiceLineDraft).description"
              label="Deliverable Description"
              :disabled="isLockedAcceptance"
              required
            />
            <FormInput
              v-model.number="(row as ServiceLineDraft).accepted_quantity"
              label="Accepted Quantity"
              type="number"
              min="0"
              step="0.01"
              :disabled="isLockedAcceptance"
            />
            <FormInput :model-value="(row as ServiceLineDraft).unit" label="Unit" disabled />
            <FormInput
              v-model="(row as ServiceLineDraft).accepted_percent"
              label="Completion (%)"
              type="number"
              min="0"
              max="100"
              step="1"
              :error="getPercentError(row as ServiceLineDraft)"
              :disabled="isLockedAcceptance"
            />
            <FormInput
              v-model.number="(row as ServiceLineDraft).accepted_amount"
              :label="`Gross Accepted (${currencyCode})`"
              type="number"
              min="0"
              step="0.01"
              :disabled="isLockedAcceptance"
              required
            />
            <FormSelect
              v-if="hasAvailableMilestones"
              v-model="(row as ServiceLineDraft).contract_milestone_id"
              label="Contract Milestone"
              :options="contractMilestoneOptions"
              :disabled="isLockedAcceptance"
              :teleport="true"
            />
            <FormSelect
              v-if="priceListOptions.length > 1"
              v-model="(row as ServiceLineDraft).supplier_price_list_item_id"
              label="Supplier Price List Rate"
              :options="priceListOptions"
              :disabled="isLockedAcceptance"
              searchable
              :teleport="true"
            />
            <FormInput
              v-model.number="(row as ServiceLineDraft).deduction_amount"
              :label="`SLA Deduction (${currencyCode})`"
              type="number"
              min="0"
              step="0.01"
              :error="getDeductionError(row as ServiceLineDraft)"
              :disabled="isLockedAcceptance"
            />
          </div>
          <FormTextarea
            v-if="Number((row as ServiceLineDraft).deduction_amount || 0) > 0"
            v-model="(row as ServiceLineDraft).deduction_reason"
            label="SLA Deduction Reason"
            :rows="2"
            :disabled="isLockedAcceptance"
            required
          />
        </template>
      </DynamicSubTable>
    </section>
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
  gap: 8px;
}

.tabs-row {
  display: flex;
  align-items: center;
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

.expand-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.checkbox-row {
  display: flex;
  align-items: center;
}

.totals-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  padding: 16px 20px;
  border-radius: 10px;
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.total-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.total-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.total-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.total-val--strong {
  font-weight: 600;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.dynamic-head-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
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
}

.dynamic-head {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.dynamic-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.dynamic-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

@media (max-width: 1024px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .totals-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3,
  .expand-grid-2,
  .totals-strip {
    grid-template-columns: 1fr;
  }
}
</style>
