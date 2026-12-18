<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { FileText, List, MoreVertical, Save } from 'lucide-vue-next';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import BaseTabs, { type BaseTabItem } from '../../components/BaseTabs.vue';
import BaseAlert from '../../components/BaseAlert.vue';
import BaseCollapsible from '../../components/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/BaseDropdownMenu.vue';
import FormClearUndoButton from '../../components/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/SaveStateBadge.vue';
import FormInput from '../../components/FormInput.vue';
import FormSelect from '../../components/FormSelect.vue';
import FormCheckbox from '../../components/FormCheckbox.vue';
import FormRichText from '../../components/FormRichText.vue';
import FormFileUpload from '../../components/FormFileUpload.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/DynamicSubTable.vue';
import {
  supplierReturnsStore,
  goodsReceiptsStore,
  goodsInspectionsStore,
  type SupplierReturnRecord,
  type SupplierReturnLineRecord,
  type SupplierReturnType,
  type DocumentFileEntry,
  supplierReturnTypeOptions,
  storeLocationOptions,
  getSupplierClaimOptions,
  getPurchaseOrderById,
  getAvailableReturnableQty,
  formatCurrency,
  stripRichHtml,
  toDateTimeLocalInput,
  nowDateTimeLocal
} from './goodsReceiptData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editingId = computed(() => (route.params.id ? Number(route.params.id) : null));
const existingReturn = computed(() =>
  editingId.value ? supplierReturnsStore.value.find((r) => r.id === editingId.value) ?? null : null
);
const isEditMode = computed(() => Boolean(existingReturn.value));

const isLockedReturn = computed(() =>
  Boolean(
    existingReturn.value &&
      (existingReturn.value.status !== 'draft' || Boolean(existingReturn.value.posted_at))
  )
);

// â”€â”€â”€ Optional Deep-Link Query Prefills (?grn=, ?insp=, ?return_type=) â”€â”€â”€â”€â”€â”€â”€
const queryGrn = (route.query.grn as string) || '';
const queryInsp = (route.query.insp as string) || '';
const queryReturnType = (route.query.return_type as SupplierReturnType) || '';

const isValidReturnType = (v: string): v is SupplierReturnType =>
  supplierReturnTypeOptions.some((o) => o.value === v);

const initialReturnType: SupplierReturnType =
  existingReturn.value?.return_type ||
  (isValidReturnType(queryReturnType) ? queryReturnType : 'quality');

const returnableGrnsForType = (returnType: SupplierReturnType) =>
  goodsReceiptsStore.value.filter((g) => {
    if (existingReturn.value && g.id === existingReturn.value.goods_receipt_id) return true;
    if (queryGrn && (g.receipt_number === queryGrn || String(g.id) === queryGrn)) return true;
    if (returnType === 'receipt_reversal') return g.status === 'posted';
    return g.status !== 'draft' && g.status !== 'cancelled';
  });

const deepLinkedGrn = computed(() => {
  if (!queryGrn) return null;
  return (
    goodsReceiptsStore.value.find(
      (g) => g.receipt_number === queryGrn || String(g.id) === queryGrn
    ) ?? null
  );
});

const isGrnLockedFromLink = computed(() => Boolean(queryGrn && deepLinkedGrn.value));

const isSaved = ref(Boolean(existingReturn.value));
const isDraftState = ref(Boolean(existingReturn.value && existingReturn.value.status === 'draft'));
const isHydrating = ref(false);
const isDocumentsOpen = ref(false);

const uploadedFiles = ref<DocumentFileEntry[]>(
  existingReturn.value?.document_files
    ? existingReturn.value.document_files.map((f) => ({ ...f }))
    : []
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Returns', to: '/procurement/returns' },
  {
    label: existingReturn.value
      ? `Edit ${existingReturn.value.return_number}`
      : 'Create Supplier Return'
  }
]);

// â”€â”€â”€ Form State (100% SQL-Backed Columns â€” Zero Phantom Booleans) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const createDefaultForm = () => {
  if (existingReturn.value) {
    const rec = existingReturn.value;
    return {
      goods_receipt_id: String(rec.goods_receipt_id),
      goods_receipt_number: rec.goods_receipt_number,
      goods_inspection_id: rec.goods_inspection_id ? String(rec.goods_inspection_id) : '',
      goods_inspection_number: rec.goods_inspection_number || '',
      supplier_claim_id: rec.supplier_claim_id ? String(rec.supplier_claim_id) : '',
      supplier_claim_number: rec.supplier_claim_number || '',
      purchase_order_id: rec.purchase_order_id ?? 0,
      purchase_order_number: rec.purchase_order_number,
      supplier_id: rec.supplier_id ?? 0,
      supplier_name: rec.supplier_name,
      location_id: String(rec.location_id),
      return_type: rec.return_type as SupplierReturnType,
      returned_at: toDateTimeLocalInput(rec.returned_at) || nowDateTimeLocal(),
      replacement_due_date: rec.replacement_due_date || '',
      expects_credit_note: Boolean(rec.expects_credit_note),
      reason: rec.reason || ''
    };
  }

  const src = deepLinkedGrn.value;
  const matchedInsp =
    src && queryInsp
      ? goodsInspectionsStore.value.find(
          (i) =>
            (i.inspection_number === queryInsp || String(i.id) === queryInsp) &&
            i.goods_receipt_id === src.id
        )
      : null;

  if (src) {
    return {
      goods_receipt_id: String(src.id),
      goods_receipt_number: src.receipt_number,
      goods_inspection_id: matchedInsp ? String(matchedInsp.id) : '',
      goods_inspection_number: matchedInsp?.inspection_number ?? '',
      supplier_claim_id: '',
      supplier_claim_number: '',
      purchase_order_id: src.purchase_order_id,
      purchase_order_number: src.purchase_order_number,
      supplier_id: src.supplier_id,
      supplier_name: src.supplier_name,
      location_id: String(src.location_id),
      return_type: initialReturnType,
      returned_at: nowDateTimeLocal(),
      replacement_due_date: '',
      expects_credit_note: true,
      reason:
        initialReturnType === 'receipt_reversal'
          ? `Receipt reversal for posted ${src.receipt_number} (StockOperation #${src.stock_operation_id || 'â€”'}).`
          : ''
    };
  }

  return {
    goods_receipt_id: '',
    goods_receipt_number: '',
    goods_inspection_id: '',
    goods_inspection_number: '',
    supplier_claim_id: '',
    supplier_claim_number: '',
    purchase_order_id: 0,
    purchase_order_number: '',
    supplier_id: 0,
    supplier_name: '',
    location_id: '',
    return_type: initialReturnType,
    returned_at: nowDateTimeLocal(),
    replacement_due_date: '',
    expects_credit_note: true,
    reason: ''
  };
};

const form = ref(createDefaultForm());
const fieldErrors = ref<Record<string, string>>({});

const clearError = (key: string) => {
  if (fieldErrors.value[key]) delete fieldErrors.value[key];
};

const isReceiptReversal = computed(() => form.value.return_type === 'receipt_reversal');

const selectedGrn = computed(() =>
  form.value.goods_receipt_id
    ? goodsReceiptsStore.value.find((g) => String(g.id) === form.value.goods_receipt_id) ?? null
    : null
);

const linkedPo = computed(() =>
  selectedGrn.value ? getPurchaseOrderById(selectedGrn.value.purchase_order_id) : null
);

const currencyCode = computed(() => linkedPo.value?.currency_code || 'ETB');

const grnOptions = computed(() =>
  returnableGrnsForType(form.value.return_type).map((g) => ({
    value: String(g.id),
    label: `${g.receipt_number} â€” ${g.supplier_name} (${g.purchase_order_number})`
  }))
);

const inspectionRefOptions = computed(() => {
  const grnId = Number(form.value.goods_receipt_id || 0);
  if (!grnId) return [];
  return goodsInspectionsStore.value
    .filter((i) => i.goods_receipt_id === grnId)
    .map((i) => ({
      value: String(i.id),
      label: `${i.inspection_number} â€” ${i.overall_result} (${i.status})`
    }));
});

const claimOptions = computed(() =>
  form.value.supplier_id ? getSupplierClaimOptions(form.value.supplier_id) : []
);

const grnLineOptions = computed(() => {
  const src = selectedGrn.value;
  if (!src) return [];
  return src.lines.map((l) => {
    const avail = getAvailableReturnableQty(l, editingId.value);
    return {
      value: String(l.id),
      label: `Line #${l.line_number} â€” ${l.po_line_description} (Avail: ${avail} ${l.unit})`
    };
  });
});

// â”€â”€â”€ Inline Date Validation for Optional SQL replacement_due_date â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const replacementDueError = computed(() => {
  if (fieldErrors.value.replacement_due_date) return fieldErrors.value.replacement_due_date;
  const returnedDay = (form.value.returned_at || '').slice(0, 10);
  if (
    form.value.replacement_due_date &&
    returnedDay &&
    form.value.replacement_due_date < returnedDay
  ) {
    return 'Replacement due date must be on or after the returned date.';
  }
  return '';
});

// â”€â”€â”€ Typed Draft Line Model (Zero Editable replaced_quantity / credited_amount) â”€â”€
interface ReturnLineDraft {
  id: number;
  goods_receipt_line_id: string;
  line_number: number;
  item_description: string;
  available_qty: number;
  returned_quantity: number;
  unit: string;
  conversion_factor: number;
  unit_price: number;
  product_batch_id: string;
  batch_number: string;
  reason: string;
  _synced_grn_line_id?: string;
}

const makeBlankDefaultLine = (idx = 0): ReturnLineDraft => ({
  id: Date.now() + idx + Math.floor(Math.random() * 1000),
  goods_receipt_line_id: '',
  line_number: idx + 1,
  item_description: '',
  available_qty: 0,
  returned_quantity: 0,
  unit: 'â€”',
  conversion_factor: 1,
  unit_price: 0,
  product_batch_id: '',
  batch_number: '',
  reason: '',
  _synced_grn_line_id: ''
});

const makeLineFromGrnLine = (idx = 0): ReturnLineDraft => {
  const src = selectedGrn.value;
  if (!src || src.lines.length === 0) return makeBlankDefaultLine(idx);
  const usedIds = new Set(linesList.value.map((l) => l.goods_receipt_line_id));
  const candidate =
    src.lines.find(
      (l) => !usedIds.has(String(l.id)) && getAvailableReturnableQty(l, editingId.value) > 0
    ) ?? src.lines[0];
  if (!candidate) return makeBlankDefaultLine(idx);

  const avail = getAvailableReturnableQty(candidate, editingId.value);
  return {
    id: Date.now() + idx + Math.floor(Math.random() * 1000),
    goods_receipt_line_id: String(candidate.id),
    line_number: idx + 1,
    item_description: candidate.po_line_description,
    available_qty: avail,
    returned_quantity:
      avail > 0 ? Math.min(avail, Math.max(1, Number(candidate.rejected_quantity || 1))) : 0,
    unit: candidate.unit,
    conversion_factor: Number(candidate.conversion_factor || 1),
    unit_price: Number(candidate.unit_price || 0),
    product_batch_id: candidate.product_batch_id ? String(candidate.product_batch_id) : '',
    batch_number: candidate.batch_number || '',
    reason: candidate.rejection_reason || '',
    _synced_grn_line_id: String(candidate.id)
  };
};

// Always returns at least 1 default/example row for DynamicSubTable
const buildLinesFromGrn = (
  grnIdStr: string,
  returnType: SupplierReturnType,
  inspIdStr?: string
): ReturnLineDraft[] => {
  if (!grnIdStr) return [makeBlankDefaultLine(0)];
  const src = goodsReceiptsStore.value.find((g) => String(g.id) === grnIdStr);
  if (!src || src.lines.length === 0) return [makeBlankDefaultLine(0)];

  const insp = inspIdStr
    ? goodsInspectionsStore.value.find(
        (i) => String(i.id) === inspIdStr && i.goods_receipt_id === src.id
      )
    : null;

  if (insp) {
    const failedInspLines = insp.lines.filter((il) => Number(il.failed_quantity || 0) > 0);
    if (failedInspLines.length > 0) {
      return failedInspLines.map((il, idx) => {
        const gl = src.lines.find((l) => l.id === il.goods_receipt_line_id) ?? src.lines[0];
        const avail = getAvailableReturnableQty(gl, editingId.value);
        const qty = Math.min(avail > 0 ? avail : il.failed_quantity, il.failed_quantity);
        return {
          id: Date.now() + idx + 1,
          goods_receipt_line_id: String(gl.id),
          line_number: idx + 1,
          item_description: gl.po_line_description,
          available_qty: avail,
          returned_quantity: qty,
          unit: gl.unit,
          conversion_factor: Number(gl.conversion_factor || 1),
          unit_price: Number(gl.unit_price || 0),
          product_batch_id: gl.product_batch_id ? String(gl.product_batch_id) : '',
          batch_number: gl.batch_number || '',
          reason: il.inspector_comment || `Failed quality inspection ${insp.inspection_number}`,
          _synced_grn_line_id: String(gl.id)
        };
      });
    }
  }

  if (returnType === 'receipt_reversal') {
    return src.lines.map((l, idx) => {
      const avail = getAvailableReturnableQty(l, editingId.value);
      const targetQty = Math.min(avail, Number(l.accepted_quantity || l.received_quantity || 0));
      return {
        id: Date.now() + idx + 1,
        goods_receipt_line_id: String(l.id),
        line_number: idx + 1,
        item_description: l.po_line_description,
        available_qty: avail,
        returned_quantity: targetQty > 0 ? targetQty : avail,
        unit: l.unit,
        conversion_factor: Number(l.conversion_factor || 1),
        unit_price: Number(l.unit_price || 0),
        product_batch_id: l.product_batch_id ? String(l.product_batch_id) : '',
        batch_number: l.batch_number || '',
        reason: `Receipt reversal of posted ${src.receipt_number}`,
        _synced_grn_line_id: String(l.id)
      };
    });
  }

  const rejected = src.lines.filter((l) => Number(l.rejected_quantity || 0) > 0);
  const chosen = rejected.length > 0 ? rejected : src.lines.slice(0, 1);
  return chosen.map((l, idx) => {
    const avail = getAvailableReturnableQty(l, editingId.value);
    const defaultQty =
      Number(l.rejected_quantity || 0) > 0
        ? Math.min(avail || Number(l.rejected_quantity), Number(l.rejected_quantity))
        : Math.min(avail, Math.max(1, Number(l.received_quantity || 1)));
    return {
      id: Date.now() + idx + 1,
      goods_receipt_line_id: String(l.id),
      line_number: idx + 1,
      item_description: l.po_line_description,
      available_qty: avail,
      returned_quantity: defaultQty,
      unit: l.unit,
      conversion_factor: Number(l.conversion_factor || 1),
      unit_price: Number(l.unit_price || 0),
      product_batch_id: l.product_batch_id ? String(l.product_batch_id) : '',
      batch_number: l.batch_number || '',
      reason: l.rejection_reason || 'Returned from receiving dock',
      _synced_grn_line_id: String(l.id)
    };
  });
};

const createInitialLines = (): ReturnLineDraft[] => {
  if (existingReturn.value && existingReturn.value.lines.length > 0) {
    const grn = goodsReceiptsStore.value.find(
      (g) => g.id === existingReturn.value!.goods_receipt_id
    );
    return existingReturn.value.lines.map((l, idx) => {
      const gl = grn?.lines.find((line) => line.id === l.goods_receipt_line_id);
      return {
        id: l.id,
        goods_receipt_line_id: String(l.goods_receipt_line_id),
        line_number: l.line_number || idx + 1,
        item_description: l.item_description,
        available_qty: gl
          ? getAvailableReturnableQty(gl, existingReturn.value!.id)
          : l.returned_quantity,
        returned_quantity: Number(l.returned_quantity || 0),
        unit: l.unit,
        conversion_factor: Number(l.conversion_factor || gl?.conversion_factor || 1),
        unit_price: Number(l.unit_price || 0),
        product_batch_id: l.product_batch_id ? String(l.product_batch_id) : '',
        batch_number: l.batch_number || '',
        reason: l.reason || '',
        _synced_grn_line_id: String(l.goods_receipt_line_id)
      };
    });
  }
  return buildLinesFromGrn(
    form.value.goods_receipt_id,
    form.value.return_type,
    form.value.goods_inspection_id
  );
};

// Always initialize with at least 1 default/example row
const linesList = ref<ReturnLineDraft[]>(createInitialLines());

const totalReturnValue = computed(() =>
  linesList.value.reduce(
    (sum, l) => sum + Number(l.returned_quantity || 0) * Number(l.unit_price || 0),
    0
  )
);

const documentsStatusNote = computed(() => {
  const count = uploadedFiles.value.length;
  return `${count} ${count === 1 ? 'file' : 'files'}`;
});

// â”€â”€â”€ Reactive Cascade Handlers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const handleSourceGrnChange = (val: string | number | (string | number)[]) => {
  const idStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  form.value.goods_receipt_id = idStr;
  clearError('goods_receipt_id');
  form.value.goods_inspection_id = '';
  form.value.goods_inspection_number = '';
  form.value.supplier_claim_id = '';
  form.value.supplier_claim_number = '';

  const src = idStr ? goodsReceiptsStore.value.find((g) => String(g.id) === idStr) : null;
  if (!src) {
    form.value.goods_receipt_number = '';
    form.value.purchase_order_id = 0;
    form.value.purchase_order_number = '';
    form.value.supplier_id = 0;
    form.value.supplier_name = '';
    form.value.location_id = '';
    if (!existingReturn.value) {
      linesList.value = [makeBlankDefaultLine(0)];
    }
    return;
  }

  form.value.goods_receipt_number = src.receipt_number;
  form.value.purchase_order_id = src.purchase_order_id;
  form.value.purchase_order_number = src.purchase_order_number;
  form.value.supplier_id = src.supplier_id;
  form.value.supplier_name = src.supplier_name;
  form.value.location_id = String(src.location_id);
  clearError('location_id');

  if (!existingReturn.value) {
    linesList.value = buildLinesFromGrn(idStr, form.value.return_type);
  }
};

const handleInspectionChange = (val: string | number | (string | number)[]) => {
  const idStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  form.value.goods_inspection_id = idStr;
  const insp = idStr ? goodsInspectionsStore.value.find((i) => String(i.id) === idStr) : null;
  form.value.goods_inspection_number = insp?.inspection_number || '';
  if (!existingReturn.value && form.value.goods_receipt_id) {
    linesList.value = buildLinesFromGrn(
      form.value.goods_receipt_id,
      form.value.return_type,
      idStr || undefined
    );
  }
};

const handleClaimChange = (val: string | number | (string | number)[]) => {
  const idStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  form.value.supplier_claim_id = idStr;
  const opt = claimOptions.value.find((c) => c.value === idStr);
  form.value.supplier_claim_number = opt && 'claim_number' in opt ? opt.claim_number : '';
};

watch(
  () => form.value.return_type,
  (nextType) => {
    clearError('return_type');
    if (existingReturn.value || isHydrating.value) return;
    const allowedPool = returnableGrnsForType(nextType);
    if (
      form.value.goods_receipt_id &&
      !allowedPool.some((g) => String(g.id) === form.value.goods_receipt_id)
    ) {
      handleSourceGrnChange('');
    } else if (nextType === 'receipt_reversal' && form.value.goods_receipt_id) {
      linesList.value = buildLinesFromGrn(form.value.goods_receipt_id, nextType);
    }
  }
);

watch(
  () => [form.value.returned_at, form.value.replacement_due_date],
  () => {
    if (form.value.returned_at) clearError('returned_at');
    const returnedDay = (form.value.returned_at || '').slice(0, 10);
    if (
      !form.value.replacement_due_date ||
      !returnedDay ||
      form.value.replacement_due_date >= returnedDay
    ) {
      clearError('replacement_due_date');
    }
  }
);

const syncReturnLinesFromGrn = (rows: ReturnLineDraft[]) => {
  const src = selectedGrn.value;
  rows.forEach((row, idx) => {
    if (row.line_number !== idx + 1) row.line_number = idx + 1;
    const glIdStr = String(row.goods_receipt_line_id || '');
    if (glIdStr !== String(row._synced_grn_line_id || '')) {
      row._synced_grn_line_id = glIdStr;
      const gl = src?.lines.find((l) => String(l.id) === glIdStr);
      if (gl) {
        const avail = getAvailableReturnableQty(gl, editingId.value);
        row.item_description = gl.po_line_description;
        row.available_qty = avail;
        row.unit = gl.unit;
        row.conversion_factor = Number(gl.conversion_factor || 1);
        row.unit_price = Number(gl.unit_price || 0);
        row.product_batch_id = gl.product_batch_id ? String(gl.product_batch_id) : '';
        row.batch_number = gl.batch_number || '';
        if (
          Number(row.returned_quantity || 0) <= 0 ||
          Number(row.returned_quantity || 0) > avail
        ) {
          row.returned_quantity =
            avail > 0 ? Math.min(avail, Math.max(1, Number(gl.rejected_quantity || 1))) : 0;
        }
        if (!row.reason && gl.rejection_reason) {
          row.reason = gl.rejection_reason;
        }
      }
    }
  });
};

watch(
  linesList,
  (rows) => {
    if (!isHydrating.value) syncReturnLinesFromGrn(rows);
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

// â”€â”€â”€ Inline Validation Helpers (Expand Modal) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const getReturnQtyError = (row: Record<string, any>): string => {
  const qty = Number(row.returned_quantity || 0);
  const avail = Number(row.available_qty || 0);
  if (row.goods_receipt_line_id && qty <= 0) return 'Returned quantity must be greater than 0.';
  if (row.goods_receipt_line_id && qty > avail) {
    return `Exceeds available unreturned GRN quantity (${avail} ${row.unit || ''}).`;
  }
  return '';
};

const getReturnQtyHint = (row: Record<string, any>): string => {
  if (getReturnQtyError(row)) return '';
  if (row.goods_receipt_line_id) {
    return `Available to return: ${row.available_qty || 0} ${row.unit || ''}`;
  }
  return '';
};

// â”€â”€â”€ Primary Rounded Capsule Tabs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
type TabId = 'details' | 'lines';
const activeTab = ref<TabId>('details');

const tabOptions = computed<BaseTabItem<TabId>[]>(() => [
  { id: 'details', label: 'Return Details', icon: FileText },
  { id: 'lines', label: 'Returned Lines', icon: List, count: linesList.value.length }
]);

// â”€â”€â”€ DynamicSubTable Columns (5 Inline Scanning Columns) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const lineTableColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'goods_receipt_line_id',
    label: 'GRN Line / Item',
    type: 'select',
    options: grnLineOptions.value,
    unique: true,
    placeholder: 'Select GRN Line',
    minWidth: '240px',
    align: 'left',
    disabled: isLockedReturn.value || !form.value.goods_receipt_id
  },
  {
    key: 'returned_quantity',
    label: 'Returned Qty',
    type: 'number',
    min: 0,
    error: getReturnQtyError,
    width: '125px',
    align: 'left',
    disabled: isLockedReturn.value
  },
  {
    key: 'unit',
    label: 'Unit',
    type: 'readonly',
    width: '90px',
    align: 'left'
  },
  {
    key: 'available_qty',
    label: 'Available Qty',
    type: 'readonly',
    width: '110px',
    align: 'left'
  },
  {
    key: 'reason',
    label: 'Line Return Reason',
    type: 'text',
    minWidth: '210px',
    align: 'left',
    disabled: isLockedReturn.value
  }
]);

const clearForm = () => {
  if (isLockedReturn.value) return;
  isHydrating.value = true;
  form.value = createDefaultForm();
  linesList.value = createInitialLines();
  uploadedFiles.value = existingReturn.value?.document_files
    ? existingReturn.value.document_files.map((f) => ({ ...f }))
    : [];
  fieldErrors.value = {};
  isSaved.value = false;
  isHydrating.value = false;
  toast.info('Form reset to default values.');
};

const validateForm = (isDraftOnly: boolean): boolean => {
  fieldErrors.value = {};
  if (!form.value.goods_receipt_id) {
    fieldErrors.value.goods_receipt_id = 'Select the source Goods Receipt.';
  }
  if (!form.value.location_id) {
    fieldErrors.value.location_id = 'Select the dispatching store.';
  }
  if (!form.value.return_type) {
    fieldErrors.value.return_type = 'Select a return type.';
  }
  if (!form.value.returned_at) {
    fieldErrors.value.returned_at = 'Returned date & time is required.';
  }
  const returnedDay = (form.value.returned_at || '').slice(0, 10);
  if (
    form.value.replacement_due_date &&
    returnedDay &&
    form.value.replacement_due_date < returnedDay
  ) {
    fieldErrors.value.replacement_due_date =
      'Replacement due date must be on or after the returned date.';
  }
  if (!isDraftOnly && !stripRichHtml(form.value.reason)) {
    fieldErrors.value.reason = 'Return justification is required.';
  }

  if (Object.keys(fieldErrors.value).length > 0) {
    activeTab.value = 'details';
    toast.error('Complete all required fields in Return Details.');
    return false;
  }

  const activeRows = linesList.value.filter(
    (l) => Boolean(l.goods_receipt_line_id) || Number(l.returned_quantity || 0) > 0
  );
  if (activeRows.length === 0) {
    activeTab.value = 'lines';
    toast.error('Specify at least one line to return.');
    return false;
  }

  const grn = selectedGrn.value;
  for (let i = 0; i < activeRows.length; i++) {
    const l = activeRows[i];
    if (!l.goods_receipt_line_id) {
      activeTab.value = 'lines';
      toast.error(`Line #${i + 1}: select a GRN Line / Item.`);
      return false;
    }
    const qty = Number(l.returned_quantity || 0);
    if (qty <= 0) {
      activeTab.value = 'lines';
      toast.error(`Line #${i + 1}: Returned quantity must be greater than 0.`);
      return false;
    }
    const gl = grn?.lines.find((line) => String(line.id) === String(l.goods_receipt_line_id));
    if (gl) {
      const maxAvail = getAvailableReturnableQty(gl, editingId.value);
      if (qty > maxAvail) {
        activeTab.value = 'lines';
        toast.error(
          `Line #${i + 1} (${l.item_description}): Returned Qty (${qty}) exceeds available GRN quantity (${maxAvail}).`
        );
        return false;
      }
    }
    if (!isDraftOnly && !l.reason.trim()) {
      activeTab.value = 'lines';
      toast.error(`Line #${i + 1}: line return reason is required.`);
      return false;
    }
  }

  return true;
};

const persistReturn = (isQuickDraft = false) => {
  if (isLockedReturn.value) {
    toast.error('Approved, dispatched, or settled supplier returns cannot be edited.');
    return;
  }
  if (!validateForm(isQuickDraft)) return;

  const locationLabel =
    storeLocationOptions.find((l) => l.value === form.value.location_id)?.label || 'Main Store 40';
  const cleanReason = stripRichHtml(form.value.reason);

  const validDraftLines = linesList.value.filter(
    (l) => Boolean(l.goods_receipt_line_id) && Number(l.returned_quantity || 0) > 0
  );

  const builtLines = (returnId: number): SupplierReturnLineRecord[] =>
    validDraftLines.map((l, idx) => ({
      id: Number(l.id) || Date.now() + idx,
      supplier_return_id: returnId,
      goods_receipt_line_id: Number(l.goods_receipt_line_id),
      line_number: idx + 1,
      item_description: l.item_description || `Returned Line #${idx + 1}`,
      returned_quantity: Number(l.returned_quantity || 0),
      unit: l.unit || 'pcs',
      conversion_factor: Number(l.conversion_factor || 1),
      unit_price: Number(l.unit_price || 0),
      replaced_quantity: 0,
      credited_amount: 0,
      product_batch_id: l.product_batch_id.trim() || null,
      batch_number: l.batch_number.trim() || null,
      reason: l.reason.trim() || cleanReason || 'Returned to vendor',
      state: 'active'
    }));

  const computedTotal = validDraftLines.reduce(
    (sum, l) => sum + Number(l.returned_quantity || 0) * Number(l.unit_price || 0),
    0
  );

  if (existingReturn.value) {
    const rec = existingReturn.value;
    rec.goods_receipt_id = Number(form.value.goods_receipt_id);
    rec.goods_receipt_number = form.value.goods_receipt_number;
    rec.goods_inspection_id = form.value.goods_inspection_id
      ? Number(form.value.goods_inspection_id)
      : null;
    rec.goods_inspection_number = form.value.goods_inspection_number || null;
    rec.supplier_claim_id = form.value.supplier_claim_id
      ? Number(form.value.supplier_claim_id)
      : null;
    rec.supplier_claim_number = form.value.supplier_claim_number || null;
    rec.purchase_order_id = form.value.purchase_order_id;
    rec.purchase_order_number = form.value.purchase_order_number;
    rec.supplier_id = form.value.supplier_id;
    rec.supplier_name = form.value.supplier_name;
    rec.location_id = Number(form.value.location_id);
    rec.location_name = locationLabel;
    rec.return_type = form.value.return_type;
    rec.returned_at = form.value.returned_at || nowDateTimeLocal();
    rec.replacement_due_date = form.value.replacement_due_date || null;
    rec.expects_credit_note = form.value.expects_credit_note;
    rec.reason = cleanReason || 'Pending return justification.';
    rec.document_files = uploadedFiles.value.map((f) => ({
      ...f,
      document_id: rec.document_id || 8000 + rec.id
    }));
    rec.status = 'draft';
    rec.total_return_value = computedTotal;
    rec.lines = builtLines(rec.id);

    isDraftState.value = true;
    isSaved.value = true;
    toast.success(`Saved draft changes to ${rec.return_number}.`);
    router.push('/procurement/returns');
    return;
  }

  const nextId = Math.max(882, ...supplierReturnsStore.value.map((r) => r.id)) + 1;
  const docId = 8000 + nextId;
  const newReturn: SupplierReturnRecord = {
    id: nextId,
    uuid: `rtv-uuid-${nextId}`,
    entity_id: selectedGrn.value?.entity_id ?? 1,
    document_id: docId,
    document_files: uploadedFiles.value.map((f) => ({ ...f, document_id: docId })),
    return_number: `RTV-2026-${nextId - 870}`,
    returned_at: form.value.returned_at || nowDateTimeLocal(),
    goods_receipt_id: Number(form.value.goods_receipt_id),
    goods_receipt_number: form.value.goods_receipt_number,
    goods_inspection_id: form.value.goods_inspection_id
      ? Number(form.value.goods_inspection_id)
      : null,
    goods_inspection_number: form.value.goods_inspection_number || null,
    supplier_claim_id: form.value.supplier_claim_id ? Number(form.value.supplier_claim_id) : null,
    supplier_claim_number: form.value.supplier_claim_number || null,
    gate_pass_id: null,
    gate_pass_number: null,
    purchase_order_id: form.value.purchase_order_id,
    purchase_order_number: form.value.purchase_order_number,
    supplier_id: form.value.supplier_id,
    supplier_name: form.value.supplier_name,
    location_id: Number(form.value.location_id),
    location_name: locationLabel,
    return_type: form.value.return_type,
    reason: cleanReason || 'Pending return justification.',
    replacement_due_date: form.value.replacement_due_date || null,
    expects_credit_note: form.value.expects_credit_note,
    supplier_acknowledged_at: null,
    posted_at: null,
    stock_operation_id: null,
    supplier_debit_note_id: null,
    status: 'draft',
    total_return_value: computedTotal,
    state: 'active',
    approvals: [
      {
        id: docId + 1,
        document_id: docId,
        step_order: 1,
        step_name: 'Return Authorization',
        approver_name: 'Yonas Alemu',
        approver_role: 'Procurement Supervisor',
        decision: 'pending',
        decided_at: null,
        remark: null
      },
      {
        id: docId + 2,
        document_id: docId,
        step_order: 2,
        step_name: 'PURCHASE_RETURN Dispatch & Gate Exit',
        approver_name: 'Almaz Mengistu',
        approver_role: 'Warehouse Supervisor',
        decision: 'pending',
        decided_at: null,
        remark: null
      }
    ],
    status_logs: [
      {
        id: Date.now(),
        from_status: null,
        to_status: 'draft',
        changed_at: new Date().toISOString(),
        changed_by: 'Meseret Tadesse',
        reason: isReceiptReversal.value
          ? `Drafted receipt reversal RTV against posted ${form.value.goods_receipt_number}.`
          : `Drafted supplier return against ${form.value.goods_receipt_number}.`
      }
    ],
    lines: builtLines(nextId)
  };

  supplierReturnsStore.value.unshift(newReturn);
  isDraftState.value = true;
  isSaved.value = true;
  toast.success(`Created ${newReturn.return_number} (Draft).`);
  router.push('/procurement/returns');
};

const topBarMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    disabled: isLockedReturn.value,
    onClick: () => persistReturn(true)
  }
]);
</script>

<template>
  <div class="create-page">
    <!-- Transparent Top Breadcrumb & Actions Row -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :is-saved="isSaved" :is-draft="isDraftState" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <BaseDropdownMenu :items="topBarMenuItems" align="right" minWidth="180px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="sm"
              :iconOnly="true"
              aria-label="More options"
              :disabled="isLockedReturn"
              @click.stop="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <FormClearUndoButton
          :is-undo="canUndo"
          size="sm"
          :disabled="isLockedReturn"
          @clear="clearForm"
          @undo="undoChanges"
        />

        <AppButton
          variant="primary"
          size="sm"
          :disabled="isLockedReturn"
          @click="persistReturn(false)"
        >
          {{ editingId ? 'Save Changes' : 'Save' }}
        </AppButton>
      </div>
    </div>

    <!-- Primary Rounded Capsule Tabs -->
    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="tabOptions" type="rounded" />
    </div>

    <!-- TAB 1: RETURN DETAILS (Zero section titles/descriptions inside form-card) -->
    <div v-show="activeTab === 'details'" class="tab-stack">
      <div class="form-card">
        <BaseAlert
          v-if="isLockedReturn"
          type="subtle"
          status="warning"
          title="Supplier Return Locked"
          description="Approved, dispatched, or settled supplier returns cannot be edited. Track handover and settlement on the detail page."
        />

        <BaseAlert
          v-else-if="isReceiptReversal"
          type="subtle"
          status="info"
          title="Posted Receipt Reversal"
          description="Only posted Goods Receipts are eligible. Dispatching posts an offsetting PURCHASE_RETURN StockOperation without deleting ledger rows."
        />

        <div class="form-grid-3">
          <FormSelect
            v-model="form.return_type"
            label="Return Type"
            placeholder="Select Return Type"
            :options="supplierReturnTypeOptions"
            :error="fieldErrors.return_type"
            :required="true"
            :disabled="isLockedReturn"
            :teleport="true"
          />

          <FormSelect
            :model-value="form.goods_receipt_id"
            label="Goods Receipt (GRN)"
            placeholder="Select Goods Receipt"
            :options="grnOptions"
            :searchable="true"
            :clearable="!editingId && !isGrnLockedFromLink"
            :error="fieldErrors.goods_receipt_id"
            :required="true"
            :disabled="isLockedReturn || Boolean(editingId) || isGrnLockedFromLink"
            :teleport="true"
            @update:model-value="handleSourceGrnChange"
          />

          <FormSelect
            :model-value="form.goods_inspection_id"
            label="Quality Inspection"
            placeholder="Select Inspection"
            :options="inspectionRefOptions"
            :clearable="true"
            :disabled="isLockedReturn || !form.goods_receipt_id"
            :teleport="true"
            @update:model-value="handleInspectionChange"
          />

          <FormSelect
            :model-value="form.supplier_claim_id"
            label="Supplier Claim"
            placeholder="Select Claim"
            :options="claimOptions"
            :clearable="true"
            :disabled="isLockedReturn || !form.goods_receipt_id"
            :teleport="true"
            @update:model-value="handleClaimChange"
          />

          <FormInput
            :model-value="form.purchase_order_number || 'â€”'"
            label="Purchase Order"
            :disabled="true"
          />

          <FormInput
            :model-value="form.supplier_name || 'â€”'"
            label="Supplier"
            :disabled="true"
          />

          <FormSelect
            v-model="form.location_id"
            label="Dispatching Store"
            placeholder="Select Store"
            :options="storeLocationOptions"
            :error="fieldErrors.location_id"
            :required="true"
            :disabled="isLockedReturn"
            :teleport="true"
            @update:model-value="clearError('location_id')"
          />

          <FormInput
            v-model="form.returned_at"
            type="datetime-local"
            label="Returned Date & Time"
            :error="fieldErrors.returned_at"
            :required="true"
            :disabled="isLockedReturn"
          />

          <FormInput
            v-model="form.replacement_due_date"
            type="date"
            label="Replacement Due Date"
            :error="replacementDueError"
            :disabled="isLockedReturn"
          />
        </div>

        <div class="checkbox-row">
          <FormCheckbox
            v-model="form.expects_credit_note"
            label="Expects Supplier Credit Note"
            description="Track an incoming supplier credit note to offset payable balances for returned items."
            :disabled="isLockedReturn"
          />
        </div>
      </div>

      <!-- Return Justification (`reason`) -->
      <div class="form-card">
        <FormRichText
          v-model="form.reason"
          label="Return Justification"
          required
          placeholder=""
          :max-length="5000"
          :error="fieldErrors.reason"
          :disabled="isLockedReturn"
          @update:model-value="clearError('reason')"
        />
      </div>

      <!-- Collapsed by Default: Supporting Documents (`document_id`) -->
      <BaseCollapsible
        v-model="isDocumentsOpen"
        title="Supporting Documents"
        :default-open="false"
        radius="lg"
      >
        <template v-if="uploadedFiles.length > 0" #header-right>
          <span class="collapsible-note">{{ documentsStatusNote }}</span>
        </template>

        <FormFileUpload
          v-model="uploadedFiles"
          title="Upload Signed Return Note, Defect Photos, or Recall Notice"
          helper-text="PDF, PNG, JPG, DOCX, XLSX Â· Linked to this return's core document"
          :disabled="isLockedReturn"
          :document-id="existingReturn?.document_id || undefined"
          uploaded-by="Meseret Tadesse"
        />
      </BaseCollapsible>
    </div>

    <!-- TAB 2: RETURNED LINES (DynamicSubTable always pre-populated with at least 1 row) -->
    <div v-show="activeTab === 'lines'" class="tab-stack">
      <div class="subtable-card">
        <div class="subtable-summary-bar">
          <div class="subtable-heading">
            <h2 class="subtable-title">Returned Line Items</h2>
            <p class="subtable-desc">
              {{
                form.goods_receipt_id
                  ? `Select quantities and reasons to return from ${form.goods_receipt_number}.`
                  : 'Select a Goods Receipt in Return Details to load returnable lines.'
              }}
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Return Total</span>
            <span class="subtable-stat-value tabular-nums">
              <MoneyValue :value="formatCurrency(totalReturnValue, currencyCode)" />
            </span>
          </div>
        </div>

        <DynamicSubTable
          v-model="linesList"
          :columns="lineTableColumns"
          entity-name="Return Line"
          :default-initial-row="true"
          :new-row-factory="() => makeLineFromGrnLine(linesList.length)"
          :can-add-row="!isLockedReturn"
          :can-delete="!isLockedReturn"
          :can-duplicate="!isLockedReturn"
        >
          <template #expand-modal="{ row, onChange, getRowOptions }">
            <div class="expand-modal-stack">
              <div class="modal-grid-2">
                <FormSelect
                  :model-value="row.goods_receipt_line_id"
                  label="GRN Line / Item"
                  placeholder="Select GRN Line"
                  :options="getRowOptions('goods_receipt_line_id')"
                  :required="true"
                  :disabled="isLockedReturn || !form.goods_receipt_id"
                  :teleport="true"
                  @update:model-value="
                    (v) => {
                      const str = String(v || '');
                      onChange('goods_receipt_line_id', str);
                      onChange('_synced_grn_line_id', str);
                      const gl = selectedGrn?.lines.find((l) => String(l.id) === str);
                      if (gl) {
                        const avail = getAvailableReturnableQty(gl, editingId);
                        onChange('item_description', gl.po_line_description);
                        onChange('available_qty', avail);
                        onChange('unit', gl.unit);
                        onChange('conversion_factor', Number(gl.conversion_factor || 1));
                        onChange('unit_price', Number(gl.unit_price || 0));
                        onChange(
                          'product_batch_id',
                          gl.product_batch_id ? String(gl.product_batch_id) : ''
                        );
                        onChange('batch_number', gl.batch_number || '');
                        onChange(
                          'returned_quantity',
                          avail > 0
                            ? Math.min(avail, Math.max(1, Number(gl.rejected_quantity || 1)))
                            : 0
                        );
                        if (gl.rejection_reason) onChange('reason', gl.rejection_reason);
                      }
                    }
                  "
                />

                <FormInput
                  :model-value="row.returned_quantity"
                  type="number"
                  :min="0"
                  label="Returned Quantity"
                  :error="getReturnQtyError(row)"
                  :hint="getReturnQtyHint(row)"
                  :required="true"
                  :disabled="isLockedReturn"
                  @update:model-value="
                    (v) => onChange('returned_quantity', v === '' ? 0 : Number(v))
                  "
                />

                <FormInput
                  :model-value="row.unit || 'â€”'"
                  label="Order Unit"
                  :disabled="true"
                />

                <FormInput
                  :model-value="formatCurrency(Number(row.unit_price || 0), currencyCode)"
                  label="Unit Price"
                  :disabled="true"
                />

                <FormInput
                  :model-value="row.product_batch_id"
                  label="Product Batch ID"
                  :disabled="isLockedReturn"
                  @update:model-value="(v) => onChange('product_batch_id', String(v))"
                />

                <FormInput
                  :model-value="row.batch_number"
                  label="Supplier Batch / Lot #"
                  :disabled="isLockedReturn"
                  @update:model-value="(v) => onChange('batch_number', String(v))"
                />
              </div>

              <FormInput
                :model-value="row.reason"
                label="Line Return Reason"
                :required="true"
                :disabled="isLockedReturn"
                @update:model-value="(v) => onChange('reason', String(v))"
              />
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  font-family: var(--qmt-font-family-sans);
}

.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  background: transparent;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tabs-row {
  display: flex;
  align-items: center;
}

.tab-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 1024px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}

.checkbox-row {
  display: flex;
  align-items: center;
  padding-top: 4px;
}

.collapsible-note {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
}

.subtable-summary-bar {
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

.subtable-desc {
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
}

.expand-modal-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 640px) {
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}
</style>
