<script setup lang="ts">
import { ref, computed, nextTick, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  FileText,
  ClipboardCheck,
  ListChecks,
  Users,
  MoreVertical,
  Save
} from 'lucide-vue-next';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  fieldProblems,
  focusProblemTarget,
  rowTargets,
  useProblemChecklist,
  type ChecklistProblem
} from '../../composables/useProblemChecklist';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormFileUpload, { type UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import {
  goodsInspectionsStore,
  goodsReceiptsStore,
  inspectionChecklistsStore,
  type GoodsInspectionRecord,
  type GoodsInspectionLineRecord,
  type GoodsInspectionResultRecord,
  type InspectionAttendanceRecord,
  type InspectionType,
  type InspectionResult,
  type InspectionDisposition,
  type InspectionStatus,
  inspectionTypeOptions,
  dispositionOptions,
  coreCommitteeOptions,
  inspectionEmployeeSelectOptions,
  inspectionMeasurementSelectOptions,
  samplingBasisOptions,
  getInspectionEmployeeById,
  getInspectionEmployeeByName,
  getInspectionMeasurementById,
  getCommitteeMembersByCommitteeId,
  getSupplierSelectOptions,
  getPurchaseOrderById,
  findMatchingChecklistForCategory,
  formatCurrency,
  stripRichHtml,
  toDateTimeLocalInput,
  nowDateTimeLocal
} from './goodsReceiptData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editingId = computed(() => (route.params.id ? Number(route.params.id) : null));
const existingInspection = computed(() =>
  editingId.value ? goodsInspectionsStore.value.find((i) => i.id === editingId.value) ?? null : null
);
const isEditMode = computed(() => Boolean(existingInspection.value));
const isLockedInspection = computed(() =>
  Boolean(existingInspection.value && existingInspection.value.status !== 'draft')
);

const queryGrn = (route.query.grn as string) || '';

const inspectableGrns = computed(() =>
  goodsReceiptsStore.value.filter((g) => {
    if (existingInspection.value && g.id === existingInspection.value.goods_receipt_id) return true;
    if (queryGrn && (g.receipt_number === queryGrn || String(g.id) === queryGrn)) return true;
    return ['pending_inspection', 'received'].includes(g.status);
  })
);

const matchedInitialGrn = computed(() => {
  if (!queryGrn) return null;
  return (
    goodsReceiptsStore.value.find(
      (g) => g.receipt_number === queryGrn || String(g.id) === queryGrn
    ) ?? null
  );
});

const isGrnLockedFromLink = computed(() => Boolean(queryGrn && matchedInitialGrn.value));

const isSaved = ref(Boolean(existingInspection.value));
const isDraftState = ref(Boolean(existingInspection.value && existingInspection.value.status === 'draft'));
const isHydrating = ref(false);
const isConditionalOpen = ref(false);
const isSummaryOpen = ref(false);
const isExternalCertOpen = ref(false);
const isDocsOpen = ref(false);

const uploadedFiles = ref<UploadedDocumentFile[]>(
  existingInspection.value?.document_files
    ? existingInspection.value.document_files.map((f) => ({ ...f }))
    : []
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Quality Inspections', to: '/procurement/inspections' },
  {
    label: existingInspection.value
      ? `Edit ${existingInspection.value.inspection_number}`
      : 'Create Quality Inspection'
  }
]);

// ─── Select Options ───────────────────────────────────────────────────────────
const grnOptions = computed(() => [
  ...(isGrnLockedFromLink.value || isEditMode.value
    ? []
    : [{ value: '', label: 'Select Receipt' }]),
  ...inspectableGrns.value.map((g) => ({
    value: String(g.id),
    label: `${g.receipt_number} — ${g.supplier_name} (${g.purchase_order_number})`
  }))
]);

const checklistOptions = computed(() => {
  const today = new Date().toISOString().slice(0, 10);
  const currentId = existingInspection.value?.inspection_checklist_id ?? null;
  return [
    { value: '', label: 'None (Ad-hoc Inspection)' },
    ...inspectionChecklistsStore.value
      .filter((c) => {
        if (currentId && c.id === currentId) return true;
        if (c.state !== 'active') return false;
        if (c.effective_from && c.effective_from > today) return false;
        if (c.effective_to && c.effective_to < today) return false;
        return true;
      })
      .map((c) => ({
        value: String(c.id),
        label: `${c.name} (${c.code} v${c.version_number})`
      }))
  ];
});

const committeeSelectOptions = computed(() => [
  { value: '', label: 'None (Individual Inspector)' },
  ...coreCommitteeOptions.map((c) => ({ value: c.value, label: c.label }))
]);

const resultSelectOptions = [
  { value: 'passed', label: 'Passed Specification' },
  { value: 'conditional', label: 'Conditional Acceptance' },
  { value: 'failed', label: 'Failed Specification' }
];

const readingResultOptions = [
  { value: 'passed', label: 'Passed' },
  { value: 'conditional', label: 'Conditional' },
  { value: 'failed', label: 'Failed' }
];

const attendeeRoleOptions = [
  { value: 'chair', label: 'Committee Chair' },
  { value: 'member', label: 'Panel Member' },
  { value: 'secretary', label: 'Committee Secretary' },
  { value: 'technical_expert', label: 'Technical Expert' },
  { value: 'observer', label: 'Observer' },
  { value: 'auditor', label: 'Internal Auditor' },
  { value: 'bidder_representative', label: 'Supplier Representative' }
];

const attendanceStatusOptions = [
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' }
];

const signedStatusOptions = [
  { value: 'unsigned', label: 'Unsigned' },
  { value: 'signed', label: 'Signed' }
];

const attendeeEmployeeOptions = computed(() => [
  ...inspectionEmployeeSelectOptions,
  { value: 'external', label: 'External / Non-Employee Attendee' }
]);

const supplierOptions = computed(() => getSupplierSelectOptions());

// ─── Form State (1:1 procurement-v4.sql GoodsInspection; zero phantom booleans) ───
const createDefaultForm = () => {
  if (existingInspection.value) {
    const rec = existingInspection.value;
    const empByName = getInspectionEmployeeByName(rec.inspected_by);
    return {
      goods_receipt_id: String(rec.goods_receipt_id),
      goods_receipt_number: rec.goods_receipt_number,
      purchase_order_id: rec.purchase_order_id ?? 0,
      purchase_order_number: rec.purchase_order_number,
      supplier_id: rec.supplier_id ?? 0,
      supplier_name: rec.supplier_name,
      inspection_checklist_id: rec.inspection_checklist_id
        ? String(rec.inspection_checklist_id)
        : '',
      checklist_name: rec.checklist_name || '',
      committee_id: rec.committee_id ? String(rec.committee_id) : '',
      inspection_type: rec.inspection_type as InspectionType | '',
      inspected_at: toDateTimeLocalInput(rec.inspected_at) || nowDateTimeLocal(),
      sample_size:
        rec.sample_size !== null && rec.sample_size !== undefined ? String(rec.sample_size) : '',
      sample_basis: rec.sample_basis || '',
      inspected_by_id: empByName ? String(empByName.id) : '',
      inspector_name: rec.inspector_name || '',
      certificate_reference: rec.certificate_reference || '',
      overall_result: rec.overall_result as InspectionResult | '',
      conditional_note: rec.conditional_note || '',
      summary_note: rec.summary_note || ''
    };
  }

  const src = matchedInitialGrn.value;
  const po = src ? getPurchaseOrderById(src.purchase_order_id) : null;
  const autoChecklist = src ? findMatchingChecklistForCategory(po?.procurement_category_id) : null;
  const defaultType = (autoChecklist?.inspection_type ?? '') as InspectionType | '';

  return {
    goods_receipt_id: src ? String(src.id) : '',
    goods_receipt_number: src?.receipt_number ?? '',
    purchase_order_id: src?.purchase_order_id ?? 0,
    purchase_order_number: src?.purchase_order_number ?? '',
    supplier_id: src?.supplier_id ?? 0,
    supplier_name: src?.supplier_name ?? '',
    inspection_checklist_id: autoChecklist ? String(autoChecklist.id) : '',
    checklist_name: autoChecklist?.name ?? '',
    committee_id: '',
    inspection_type: defaultType,
    inspected_at: nowDateTimeLocal(),
    sample_size: '',
    sample_basis: '',
    inspected_by_id: '',
    inspector_name: '',
    certificate_reference: '',
    overall_result: (src ? 'passed' : '') as InspectionResult | '',
    conditional_note: '',
    summary_note: ''
  };
};

const form = ref(createDefaultForm());
const fieldErrors = ref<Record<string, string>>({});

if (existingInspection.value?.conditional_note || form.value.overall_result === 'conditional') {
  isConditionalOpen.value = true;
}

const clearError = (key: string) => {
  if (fieldErrors.value[key]) delete fieldErrors.value[key];
};

const selectedGrn = computed(() =>
  form.value.goods_receipt_id
    ? goodsReceiptsStore.value.find((g) => String(g.id) === form.value.goods_receipt_id) ?? null
    : null
);

const selectedChecklist = computed(() =>
  form.value.inspection_checklist_id
    ? inspectionChecklistsStore.value.find(
        (c) => String(c.id) === form.value.inspection_checklist_id
      ) ?? null
    : null
);

const resolvedRecordingOfficerName = computed(() => {
  const emp = getInspectionEmployeeById(form.value.inspected_by_id);
  return emp?.name || 'Meseret Tadesse';
});

// ─── Typed Child Draft Rows (Lines, Readings, Committee Attendance) ───────────
interface DispositionDraft {
  id: number;
  goods_receipt_line_id: number;
  item_description: string;
  sku: string;
  unit: string;
  batch_number: string;
  received_quantity: number;
  unit_price: number;
  inspected_quantity: number;
  passed_quantity: number;
  failed_quantity: number;
  concession_percent: string | number;
  concession_amount: number;
  result: InspectionResult;
  disposition: InspectionDisposition;
  inspector_comment: string;
  _prev_failed?: number;
  _prev_disposition?: InspectionDisposition;
}

interface ReadingDraft {
  id: number;
  goods_inspection_line_id: string;
  inspection_checklist_item_id: string;
  checklist_item_code: string;
  checklist_item_description: string;
  inspection_method: string;
  expected_result: string;
  is_mandatory: boolean;
  allowed_result: InspectionResult | null;
  requires_measurement: boolean;
  measurement_id: string;
  measured_value: string | number;
  measured_display: string;
  min_value: number | null;
  max_value: number | null;
  measurement_unit: string;
  finding: string;
  result: InspectionResult;
  inspected_by_id: string;
  _synced_item_id?: string;
  _last_measured_value?: string;
}

interface AttendanceDraft {
  id: number;
  committee_member_id: number | null;
  employee_id: string;
  supplier_id: string;
  attendee_name: string;
  role: InspectionAttendanceRecord['role'];
  attendance_status: 'present' | 'absent';
  is_present: boolean;
  signed_status: 'signed' | 'unsigned';
  signed_at: string;
  remark: string;
  _synced_employee_id?: string;
  _synced_attendance_status?: 'present' | 'absent';
  _synced_signed_status?: 'signed' | 'unsigned';
}

const formatSpecBounds = (
  minVal: number | null | undefined,
  maxVal: number | null | undefined,
  unit?: string | null
): string => {
  const hasMin = minVal !== null && minVal !== undefined;
  const hasMax = maxVal !== null && maxVal !== undefined;
  const suffix = unit ? ` ${unit}` : '';
  if (hasMin && hasMax) return `${minVal} – ${maxVal}${suffix}`;
  if (hasMin) return `≥ ${minVal}${suffix}`;
  if (hasMax) return `≤ ${maxVal}${suffix}`;
  return '';
};

const formatReadingSpecDisplay = (r: Partial<ReadingDraft>): string => {
  if (!r.requires_measurement) return 'Visual Check';
  const unit =
    r.measurement_unit || getInspectionMeasurementById(Number(r.measurement_id))?.symbol || '';
  const boundsText = formatSpecBounds(r.min_value, r.max_value, unit);
  const bounds = boundsText ? ` (${boundsText})` : '';
  if (r.measured_value !== '' && r.measured_value !== null && r.measured_value !== undefined) {
    return `${r.measured_value}${unit ? ` ${unit}` : ''}${bounds}`;
  }
  return `Pending${bounds}`;
};

const checkReadingInRange = (row: Partial<ReadingDraft>): boolean => {
  if (!row.requires_measurement) return true;
  if (row.measured_value === '' || row.measured_value === null || row.measured_value === undefined) {
    return true;
  }
  const val = Number(row.measured_value);
  if (row.min_value !== null && row.min_value !== undefined && val < Number(row.min_value)) {
    return false;
  }
  if (row.max_value !== null && row.max_value !== undefined && val > Number(row.max_value)) {
    return false;
  }
  return true;
};

const isVisualAllowedResultBreach = (r: Partial<ReadingDraft>): boolean => {
  if (r.requires_measurement || !r.allowed_result) return false;
  if (r.result === 'failed') return true;
  if (r.allowed_result === 'passed' && r.result === 'conditional') return true;
  return false;
};

const computeSuggestedOverallResult = (
  lines: DispositionDraft[],
  readings: ReadingDraft[] = []
): InspectionResult | '' => {
  if (lines.length === 0) return '';
  const hasFailedMandatoryReading = readings.some((r) => {
    if (!r.is_mandatory) return false;
    const isFailed = r.result === 'failed' || (r.requires_measurement && !checkReadingInRange(r));
    if (!isFailed) return false;
    const linked = lines.find((l) => String(l.id) === String(r.goods_inspection_line_id));
    return !linked || linked.disposition !== 'accept_with_concession';
  });
  if (
    hasFailedMandatoryReading ||
    lines.some(
      (l) =>
        l.result === 'failed' ||
        (Number(l.failed_quantity || 0) > 0 && l.disposition !== 'accept_with_concession')
    )
  ) {
    return 'failed';
  }
  const hasConditionalMandatoryReading = readings.some(
    (r) =>
      r.is_mandatory &&
      (r.result === 'conditional' ||
        isVisualAllowedResultBreach(r) ||
        (r.result === 'failed' &&
          lines.some(
            (l) =>
              String(l.id) === String(r.goods_inspection_line_id) &&
              l.disposition === 'accept_with_concession'
          )))
  );
  if (
    hasConditionalMandatoryReading ||
    lines.some(
      (l) =>
        l.result === 'conditional' ||
        l.disposition === 'accept_with_concession' ||
        l.disposition === 'rework'
    )
  ) {
    return 'conditional';
  }
  return 'passed';
};

// ─── Hydration Builders ───────────────────────────────────────────────────────
const buildDispositionLinesFromGrn = (grnIdStr: string): DispositionDraft[] => {
  if (!grnIdStr) return [];
  const src = goodsReceiptsStore.value.find((g) => String(g.id) === grnIdStr);
  if (!src || src.lines.length === 0) return [];
  return src.lines.map((l, idx) => {
    const recQty = Number(l.received_quantity || 0);
    const failed = Number(l.rejected_quantity || 0);
    const passed = Math.max(0, recQty - failed);
    const initDisp: InspectionDisposition = failed > 0 ? 'return' : 'accept';
    return {
      id: Date.now() + idx + 1,
      goods_receipt_line_id: l.id,
      item_description: l.po_line_description,
      sku: l.sku || `GRN-L${l.line_number}`,
      unit: l.unit || 'pcs',
      batch_number: String(l.product_batch_id || l.batch_number || ''),
      received_quantity: recQty,
      unit_price: Number(l.unit_price || 0),
      inspected_quantity: recQty,
      passed_quantity: passed,
      failed_quantity: failed,
      concession_percent: '',
      concession_amount: 0,
      result: failed > 0 ? 'failed' : 'passed',
      disposition: initDisp,
      inspector_comment: l.rejection_reason || '',
      _prev_failed: failed,
      _prev_disposition: initDisp
    };
  });
};

const buildChecklistRowsForLines = (
  checklistIdStr: string,
  lines: DispositionDraft[]
): ReadingDraft[] => {
  if (!checklistIdStr) return [];
  const tpl = inspectionChecklistsStore.value.find((c) => String(c.id) === checklistIdStr);
  if (!tpl || tpl.items.length === 0) return [];
  const targetLines = lines.length > 0 ? lines : [null];
  const out: ReadingDraft[] = [];
  let seq = 1;
  for (const line of targetLines) {
    for (const item of tpl.items) {
      const isMeasured = Boolean(item.measurement_id || item.requires_measurement);
      const unitSym =
        item.measurement_unit || getInspectionMeasurementById(item.measurement_id)?.symbol || '';
      const draft: ReadingDraft = {
        id: Date.now() + seq++,
        goods_inspection_line_id: line ? String(line.id) : '',
        inspection_checklist_item_id: String(item.id),
        checklist_item_code: item.item_code,
        checklist_item_description: item.description,
        inspection_method: item.inspection_method || '',
        expected_result: item.expected_result || '',
        is_mandatory: item.is_mandatory !== false,
        allowed_result: !isMeasured ? item.allowed_result ?? null : null,
        requires_measurement: isMeasured,
        measurement_id: item.measurement_id ? String(item.measurement_id) : '',
        measured_value: '',
        measured_display: '',
        min_value: item.minimum_value ?? null,
        max_value: item.maximum_value ?? null,
        measurement_unit: unitSym,
        finding: '',
        result: 'passed',
        inspected_by_id: form.value.inspected_by_id,
        _synced_item_id: String(item.id),
        _last_measured_value: ''
      };
      draft.measured_display = formatReadingSpecDisplay(draft);
      out.push(draft);
    }
  }
  return out;
};

const buildAttendanceRowsFromCommittee = (committeeIdStr: string): AttendanceDraft[] => {
  if (!committeeIdStr) return [];
  return getCommitteeMembersByCommitteeId(committeeIdStr).map((m, idx) => ({
    id: Date.now() + idx + 1,
    committee_member_id: m.committee_member_id,
    employee_id: String(m.employee_id),
    supplier_id: '',
    attendee_name: m.attendee_name,
    role: m.role,
    attendance_status: 'present',
    is_present: true,
    signed_status: 'unsigned',
    signed_at: '',
    remark: '',
    _synced_employee_id: String(m.employee_id),
    _synced_attendance_status: 'present',
    _synced_signed_status: 'unsigned'
  }));
};

const makeNewDispositionRow = (): DispositionDraft => ({
  id: Date.now() + Math.floor(Math.random() * 1000),
  goods_receipt_line_id: 0,
  item_description: '',
  sku: '',
  unit: 'pcs',
  batch_number: '',
  received_quantity: 0,
  unit_price: 0,
  inspected_quantity: 0,
  passed_quantity: 0,
  failed_quantity: 0,
  concession_percent: '',
  concession_amount: 0,
  result: 'passed',
  disposition: 'accept',
  inspector_comment: '',
  _prev_failed: 0,
  _prev_disposition: 'accept'
});

const makeNewAttendanceRow = (): AttendanceDraft => ({
  id: Date.now() + Math.floor(Math.random() * 1000),
  committee_member_id: null,
  employee_id: '',
  supplier_id: '',
  attendee_name: '',
  role: 'member',
  attendance_status: 'present',
  is_present: true,
  signed_status: 'unsigned',
  signed_at: '',
  remark: '',
  _synced_employee_id: '',
  _synced_attendance_status: 'present',
  _synced_signed_status: 'unsigned'
});

const createInitialDispositionRows = (): DispositionDraft[] => {
  if (existingInspection.value && existingInspection.value.lines.length > 0) {
    const grn = goodsReceiptsStore.value.find(
      (g) => g.id === existingInspection.value!.goods_receipt_id
    );
    return existingInspection.value.lines.map((l) => {
      const grnLine = grn?.lines.find((gl) => gl.id === l.goods_receipt_line_id);
      return {
        id: l.id,
        goods_receipt_line_id: l.goods_receipt_line_id,
        item_description: l.item_description,
        sku: grnLine?.sku || `GRN-L${l.goods_receipt_line_id}`,
        unit: grnLine?.unit || 'pcs',
        batch_number: String(grnLine?.product_batch_id || grnLine?.batch_number || ''),
        received_quantity: Number(grnLine?.received_quantity ?? l.inspected_quantity),
        unit_price: Number(grnLine?.unit_price ?? 0),
        inspected_quantity: Number(l.inspected_quantity || 0),
        passed_quantity: Number(l.passed_quantity || 0),
        failed_quantity: Number(l.failed_quantity || 0),
        concession_percent:
          l.concession_percent !== null && l.concession_percent !== undefined
            ? l.concession_percent
            : '',
        concession_amount: Number(l.concession_amount || 0),
        result: l.result,
        disposition: l.disposition,
        inspector_comment: l.inspector_comment || '',
        _prev_failed: Number(l.failed_quantity || 0),
        _prev_disposition: l.disposition
      };
    });
  }
  const built = buildDispositionLinesFromGrn(form.value.goods_receipt_id);
  return built.length > 0 ? built : [];
};

const dispositionRows = ref<DispositionDraft[]>(createInitialDispositionRows());

const makeNewReadingRow = (): ReadingDraft => {
  const firstItem = selectedChecklist.value?.items?.[0] ?? null;
  const isMeasured = Boolean(firstItem?.measurement_id || firstItem?.requires_measurement);
  const unitSym =
    firstItem?.measurement_unit || getInspectionMeasurementById(firstItem?.measurement_id)?.symbol || '';
  const firstValidLine = dispositionRows.value.find((d) => d.goods_receipt_line_id > 0);
  const row: ReadingDraft = {
    id: Date.now() + Math.floor(Math.random() * 1000),
    goods_inspection_line_id: firstValidLine ? String(firstValidLine.id) : '',
    inspection_checklist_item_id: firstItem ? String(firstItem.id) : '',
    checklist_item_code: firstItem?.item_code || '',
    checklist_item_description: firstItem?.description || '',
    inspection_method: firstItem?.inspection_method || '',
    expected_result: firstItem?.expected_result || '',
    is_mandatory: firstItem ? firstItem.is_mandatory !== false : true,
    allowed_result: !isMeasured ? firstItem?.allowed_result ?? null : null,
    requires_measurement: isMeasured,
    measurement_id: firstItem?.measurement_id ? String(firstItem.measurement_id) : '',
    measured_value: '',
    measured_display: '',
    min_value: firstItem?.minimum_value ?? null,
    max_value: firstItem?.maximum_value ?? null,
    measurement_unit: unitSym,
    finding: '',
    result: 'passed',
    inspected_by_id: form.value.inspected_by_id,
    _synced_item_id: firstItem ? String(firstItem.id) : '',
    _last_measured_value: ''
  };
  row.measured_display = formatReadingSpecDisplay(row);
  return row;
};

const createInitialChecklistRows = (): ReadingDraft[] => {
  if (existingInspection.value) {
    const tpl = existingInspection.value.inspection_checklist_id
      ? inspectionChecklistsStore.value.find(
          (c) => c.id === existingInspection.value!.inspection_checklist_id
        ) ?? null
      : null;
    const loaded = existingInspection.value.lines.flatMap((line) =>
      (line.checklist_results || []).map((r) => {
        const checkedEmp = getInspectionEmployeeByName(r.inspected_by);
        const tplItem = r.inspection_checklist_item_id
          ? tpl?.items.find((it) => it.id === r.inspection_checklist_item_id)
          : undefined;
        const measuredVal =
          r.measured_value !== null && r.measured_value !== undefined ? r.measured_value : '';
        const draft: ReadingDraft = {
          id: r.id,
          goods_inspection_line_id: String(line.id),
          inspection_checklist_item_id: r.inspection_checklist_item_id
            ? String(r.inspection_checklist_item_id)
            : '',
          checklist_item_code: r.checklist_item_code,
          checklist_item_description: r.checklist_item_description,
          inspection_method: r.inspection_method || '',
          expected_result: r.expected_result || '',
          is_mandatory: r.is_mandatory !== false,
          allowed_result: tplItem?.allowed_result ?? null,
          requires_measurement: Boolean(r.requires_measurement || r.measurement_id),
          measurement_id: r.measurement_id ? String(r.measurement_id) : '',
          measured_value: measuredVal,
          measured_display: '',
          min_value: r.min_value ?? null,
          max_value: r.max_value ?? null,
          measurement_unit: r.measurement_unit || '',
          finding: r.finding || '',
          result: r.result,
          inspected_by_id: checkedEmp ? String(checkedEmp.id) : form.value.inspected_by_id,
          _synced_item_id: r.inspection_checklist_item_id
            ? String(r.inspection_checklist_item_id)
            : '',
          _last_measured_value: String(measuredVal)
        };
        draft.measured_display = formatReadingSpecDisplay(draft);
        return draft;
      })
    );
    return loaded.length > 0 ? loaded : [];
  }
  const built = buildChecklistRowsForLines(form.value.inspection_checklist_id, dispositionRows.value);
  return built.length > 0 ? built : [];
};

const checklistRows = ref<ReadingDraft[]>(createInitialChecklistRows());

const createInitialAttendanceRows = (): AttendanceDraft[] => {
  if (existingInspection.value?.attendance && existingInspection.value.attendance.length > 0) {
    return existingInspection.value.attendance.map((a) => {
      const empByName = a.employee_id
        ? getInspectionEmployeeById(a.employee_id)
        : getInspectionEmployeeByName(a.attendee_name);
      const empVal = empByName ? String(empByName.id) : 'external';
      const attStatus: 'present' | 'absent' = a.is_present ? 'present' : 'absent';
      const sigStatus: 'signed' | 'unsigned' = a.signed_at ? 'signed' : 'unsigned';
      return {
        id: a.id,
        committee_member_id: a.committee_member_id ?? null,
        employee_id: empVal,
        supplier_id: a.supplier_id ? String(a.supplier_id) : '',
        attendee_name: a.attendee_name,
        role: a.role,
        attendance_status: attStatus,
        is_present: a.is_present,
        signed_status: sigStatus,
        signed_at: toDateTimeLocalInput(a.signed_at),
        remark: a.remark || '',
        _synced_employee_id: empVal,
        _synced_attendance_status: attStatus,
        _synced_signed_status: sigStatus
      };
    });
  }
  const built = buildAttendanceRowsFromCommittee(form.value.committee_id);
  return built.length > 0 ? built : [];
};

const attendanceRows = ref<AttendanceDraft[]>(createInitialAttendanceRows());

const inspectionLineOptions = computed(() =>
  dispositionRows.value.map((d, idx) => ({
    value: String(d.id),
    label: `Line #${idx + 1} — ${d.item_description || `GRN Line #${d.goods_receipt_line_id}`}`
  }))
);

const checklistItemOptions = computed(() =>
  (selectedChecklist.value?.items || []).map((item) => ({
    value: String(item.id),
    label: `${item.item_code} — ${item.description}`
  }))
);

// ─── Conditional Flags & Live Quality Rules ──────────────────────────────────
const isSamplingType = computed(() => form.value.inspection_type === 'sampling');
const requiresExternalCert = computed(
  () => form.value.inspection_type === 'third_party' || form.value.inspection_type === 'lab_test'
);

const suggestedOverallResult = computed(() =>
  computeSuggestedOverallResult(dispositionRows.value, checklistRows.value)
);

const failedMandatoryReadingsByLine = computed<Record<string, ReadingDraft[]>>(() => {
  const map: Record<string, ReadingDraft[]> = {};
  for (const r of checklistRows.value) {
    if (!r.is_mandatory || !r.goods_inspection_line_id) continue;
    const isFailed = r.result === 'failed' || (r.requires_measurement && !checkReadingInRange(r));
    if (isFailed) {
      const key = String(r.goods_inspection_line_id);
      if (!map[key]) map[key] = [];
      map[key].push(r);
    }
  }
  return map;
});

const allowedBreachReadingsByLine = computed<Record<string, ReadingDraft[]>>(() => {
  const map: Record<string, ReadingDraft[]> = {};
  for (const r of checklistRows.value) {
    if (!r.is_mandatory || !r.goods_inspection_line_id) continue;
    if (!r.requires_measurement && r.allowed_result === 'passed' && r.result === 'conditional') {
      const key = String(r.goods_inspection_line_id);
      if (!map[key]) map[key] = [];
      map[key].push(r);
    }
  }
  return map;
});

const mandatoryLineAlertSummary = computed(() => {
  const parts: string[] = [];
  for (const line of dispositionRows.value) {
    const key = String(line.id);
    const failedItems = failedMandatoryReadingsByLine.value[key] || [];
    const conditionalItems = allowedBreachReadingsByLine.value[key] || [];
    if (
      failedItems.length > 0 &&
      line.result === 'passed' &&
      line.disposition !== 'accept_with_concession'
    ) {
      parts.push(
        `${line.item_description}: failed mandatory check(s) [${failedItems.map((i) => i.checklist_item_code).join(', ')}]`
      );
    } else if (
      conditionalItems.length > 0 &&
      line.result === 'passed' &&
      line.disposition === 'accept'
    ) {
      parts.push(
        `${line.item_description}: conditional reading on [${conditionalItems.map((i) => i.checklist_item_code).join(', ')}]`
      );
    }
  }
  return parts.join('; ');
});

const overallResultHint = computed(() => {
  const conditionalHint =
    form.value.overall_result === 'conditional' ? 'Add the Conditional Acceptance Terms below.' : '';
  if (!form.value.overall_result || !suggestedOverallResult.value) return conditionalHint;
  if (form.value.overall_result !== suggestedOverallResult.value) {
    const label =
      resultSelectOptions.find((o) => o.value === suggestedOverallResult.value)?.label ||
      suggestedOverallResult.value;
    return `Line verdicts and checklist readings indicate "${label}".${conditionalHint ? ` ${conditionalHint}` : ''}`;
  }
  return conditionalHint;
});

const getReadingRangeError = (row: Partial<ReadingDraft>): string => {
  if (!row.requires_measurement) return '';
  if (row.measured_value === '' || row.measured_value === null || row.measured_value === undefined) {
    return '';
  }
  if (!checkReadingInRange(row)) {
    const bounds = formatSpecBounds(row.min_value, row.max_value, row.measurement_unit);
    return bounds
      ? `Out of spec range (${bounds}) — auto-evaluated to Failed.`
      : 'Measured reading is outside specification limits.';
  }
  return '';
};

const getLineQtyError = (row: Partial<DispositionDraft>): string => {
  const rec = Number(row.received_quantity || 0);
  const insp = Number(row.inspected_quantity || 0);
  const pass = Number(row.passed_quantity || 0);
  const fail = Number(row.failed_quantity || 0);
  if (rec > 0 && insp > rec) return `Inspected qty cannot exceed received (${rec}).`;
  if (pass + fail !== insp) return `Passed (${pass}) + Failed (${fail}) must equal Inspected (${insp}).`;
  return '';
};

// ─── Cascading Handlers ──────────────────────────────────────────────────────
watch(
  () => form.value.inspection_type,
  (nextType) => {
    if (isHydrating.value) return;
    if (nextType !== 'sampling') {
      form.value.sample_size = '';
      form.value.sample_basis = '';
    }
  }
);

watch(
  () => form.value.overall_result,
  (nextRes) => {
    if (nextRes === 'conditional') {
      isConditionalOpen.value = true;
    } else {
      form.value.conditional_note = '';
      isConditionalOpen.value = false;
    }
  }
);

const handleSourceGrnChange = (val: string | number | (string | number)[] | null) => {
  const idStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  clearError('goods_receipt_id');
  isHydrating.value = true;
  try {
    form.value.goods_receipt_id = idStr;
    if (!idStr) {
      form.value.goods_receipt_number = '';
      form.value.purchase_order_id = 0;
      form.value.purchase_order_number = '';
      form.value.supplier_id = 0;
      form.value.supplier_name = '';
      form.value.overall_result = '';
      form.value.inspection_checklist_id = '';
      form.value.checklist_name = '';
      dispositionRows.value = [];
      checklistRows.value = [];
      return;
    }
    const src = goodsReceiptsStore.value.find((g) => String(g.id) === idStr);
    if (!src) return;
    form.value.goods_receipt_number = src.receipt_number;
    form.value.purchase_order_id = src.purchase_order_id;
    form.value.purchase_order_number = src.purchase_order_number;
    form.value.supplier_id = src.supplier_id;
    form.value.supplier_name = src.supplier_name;

    if (!existingInspection.value) {
      const newLines = buildDispositionLinesFromGrn(idStr);
      dispositionRows.value = newLines;
      form.value.overall_result = computeSuggestedOverallResult(newLines) || 'passed';
      const po = getPurchaseOrderById(src.purchase_order_id);
      const matched = findMatchingChecklistForCategory(po?.procurement_category_id);
      if (matched) {
        form.value.inspection_checklist_id = String(matched.id);
        form.value.checklist_name = matched.name;
        if (matched.inspection_type) {
          form.value.inspection_type = matched.inspection_type;
        }
        checklistRows.value = buildChecklistRowsForLines(String(matched.id), newLines);
      } else {
        form.value.inspection_checklist_id = '';
        form.value.checklist_name = '';
        checklistRows.value = [];
      }
    }
  } finally {
    isHydrating.value = false;
  }
};

const handleChecklistChange = (val: string | number | (string | number)[] | null) => {
  const idStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  form.value.inspection_checklist_id = idStr;
  if (!idStr) {
    form.value.checklist_name = '';
    if (!existingInspection.value) checklistRows.value = [];
    return;
  }
  const tpl = inspectionChecklistsStore.value.find((c) => String(c.id) === idStr);
  form.value.checklist_name = tpl?.name || '';
  if (tpl?.inspection_type) form.value.inspection_type = tpl.inspection_type;
  if (!existingInspection.value) {
    const built = buildChecklistRowsForLines(idStr, dispositionRows.value);
    checklistRows.value = built.length > 0 ? built : [];
  }
};

const handleCommitteeChange = (val: string | number | (string | number)[] | null) => {
  const idStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  form.value.committee_id = idStr;
  const built = idStr ? buildAttendanceRowsFromCommittee(idStr) : [];
  attendanceRows.value = built.length > 0 ? built : [];
};

// ─── Deep Reactive Sync Watchers for Child Rows ──────────────────────────────
watch(
  checklistRows,
  (rows) => {
    const tplItems = selectedChecklist.value?.items || [];
    for (const row of rows) {
      const itemIdStr = row.inspection_checklist_item_id
        ? String(row.inspection_checklist_item_id)
        : '';
      if (itemIdStr !== (row._synced_item_id ?? '')) {
        const item = tplItems.find((it) => String(it.id) === itemIdStr);
        if (item) {
          const isMeasured = Boolean(item.measurement_id || item.requires_measurement);
          row.checklist_item_code = item.item_code;
          row.checklist_item_description = item.description;
          row.inspection_method = item.inspection_method || '';
          row.expected_result = item.expected_result || '';
          row.is_mandatory = item.is_mandatory !== false;
          row.allowed_result = !isMeasured ? item.allowed_result ?? null : null;
          row.requires_measurement = isMeasured;
          row.measurement_id = item.measurement_id ? String(item.measurement_id) : '';
          row.min_value = item.minimum_value ?? null;
          row.max_value = item.maximum_value ?? null;
          row.measurement_unit =
            item.measurement_unit || getInspectionMeasurementById(item.measurement_id)?.symbol || '';
          if (!isMeasured) {
            row.measured_value = '';
            row._last_measured_value = '';
          }
        }
        row._synced_item_id = itemIdStr;
      }

      if (!row.requires_measurement && row.measured_value !== '') {
        row.measured_value = '';
        row._last_measured_value = '';
      }

      if (row.requires_measurement) {
        const curStr = String(row.measured_value ?? '');
        const prevStr = String(row._last_measured_value ?? '');
        if (curStr !== prevStr) {
          row._last_measured_value = curStr;
          if (curStr !== '') {
            row.result = checkReadingInRange(row) ? 'passed' : 'failed';
          }
        } else if (curStr !== '' && !checkReadingInRange(row) && row.result !== 'failed') {
          row.result = 'failed';
        }
      }

      const nextDisplay = formatReadingSpecDisplay(row);
      if (row.measured_display !== nextDisplay) row.measured_display = nextDisplay;
    }
  },
  { deep: true }
);

watch(
  dispositionRows,
  (rows) => {
    for (const row of rows) {
      const fail = Number(row.failed_quantity || 0);
      const disp = row.disposition;
      if (disp !== 'accept_with_concession') {
        if (row.concession_percent !== '') row.concession_percent = '';
        if (row.concession_amount !== 0) row.concession_amount = 0;
      } else {
        const pct = Number(row.concession_percent || 0);
        const calc = Number(
          ((Number(row.passed_quantity || 0) * Number(row.unit_price || 0) * pct) / 100).toFixed(2)
        );
        if (row.concession_amount !== calc) row.concession_amount = calc;
      }
      if (fail !== row._prev_failed || disp !== row._prev_disposition) {
        if (disp === 'accept_with_concession') {
          row.result = 'conditional';
        } else if (fail > 0) {
          row.result = 'failed';
          if (disp === 'accept') row.disposition = 'return';
        } else if (disp === 'accept') {
          row.result = 'passed';
        }
        row._prev_failed = fail;
        row._prev_disposition = row.disposition;
      }
    }
    const suggested = computeSuggestedOverallResult(rows, checklistRows.value);
    if (suggested && !form.value.overall_result) {
      form.value.overall_result = suggested;
    }
  },
  { deep: true }
);

watch(
  attendanceRows,
  (rows) => {
    const committeeMembers = form.value.committee_id
      ? getCommitteeMembersByCommitteeId(form.value.committee_id)
      : [];
    for (const row of rows) {
      const empIdStr = row.employee_id ? String(row.employee_id) : '';
      if (empIdStr !== (row._synced_employee_id ?? '')) {
        if (empIdStr && empIdStr !== 'external') {
          const emp = getInspectionEmployeeById(empIdStr);
          const seat = committeeMembers.find((m) => String(m.employee_id) === empIdStr);
          if (emp) row.attendee_name = emp.name;
          row.committee_member_id = seat?.committee_member_id ?? null;
          if (seat) row.role = seat.role;
        } else if (empIdStr === 'external') {
          row.committee_member_id = null;
        }
        row._synced_employee_id = empIdStr;
      }

      if (row.attendance_status !== row._synced_attendance_status) {
        row.is_present = row.attendance_status === 'present';
        if (!row.is_present) {
          row.signed_status = 'unsigned';
          row.signed_at = '';
        }
        row._synced_attendance_status = row.attendance_status;
      }

      if (row.signed_status !== row._synced_signed_status) {
        if (row.signed_status === 'signed') {
          if (!row.is_present) {
            row.signed_status = 'unsigned';
            row.signed_at = '';
          } else if (!row.signed_at) {
            row.signed_at = nowDateTimeLocal();
          }
        } else {
          row.signed_at = '';
        }
        row._synced_signed_status = row.signed_status;
      }

      if (row.role !== 'bidder_representative' && row.supplier_id) {
        row.supplier_id = '';
      }
    }
  },
  { deep: true }
);

// ─── Primary Capsule Tabs ────────────────────────────────────────────────────
type TabId = 'parameters' | 'testing' | 'disposition' | 'attendance';
const activeTab = ref<TabId>('parameters');

const tabOptions = computed<BaseTabItem<TabId>[]>(() => [
  { id: 'parameters', label: 'Inspection Setup', icon: FileText },
  { id: 'testing', label: 'Checklist Readings', icon: ClipboardCheck, count: checklistRows.value.length },
  { id: 'disposition', label: 'Line Verdicts', icon: ListChecks, count: dispositionRows.value.length },
  { id: 'attendance', label: 'Committee Roster', icon: Users, count: attendanceRows.value.length }
]);

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft: isDraftState,
  isHydrating,
  captureState: () => ({
    form: form.value,
    checklistRows: checklistRows.value,
    dispositionRows: dispositionRows.value,
    attendanceRows: attendanceRows.value,
    uploadedFiles: uploadedFiles.value
  }),
  restoreState: (snap) => {
    form.value = snap.form;
    checklistRows.value = snap.checklistRows;
    dispositionRows.value = snap.dispositionRows;
    attendanceRows.value = snap.attendanceRows;
    uploadedFiles.value = snap.uploadedFiles;
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});
captureBaseline();

watch(
  [form, checklistRows, dispositionRows, attendanceRows, uploadedFiles],
  () => {
    if (!isHydrating.value) isSaved.value = false;
  },
  { deep: true }
);

// ─── DynamicSubTable Scanning Columns (4–5 Core Columns + Full Expand Modal) ───
const checklistColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'goods_inspection_line_id',
    label: 'GRN Line',
    type: 'select',
    minWidth: '200px',
    options: inspectionLineOptions.value,
    disabled: isLockedInspection.value
  },
  {
    key: 'inspection_checklist_item_id',
    label: 'Checklist Item',
    type: 'select',
    minWidth: '200px',
    options: checklistItemOptions.value,
    disabled: isLockedInspection.value
  },
  { key: 'measured_display', label: 'Measured / Spec', type: 'readonly', width: '170px' },
  ...(checklistRows.value.some((r) => r.requires_measurement)
    ? [
        {
          key: 'measured_value',
          label: 'Measured Value',
          type: 'number' as const,
          step: 0.01,
          unit: (row: Record<string, any>) => row.measurement_unit || '',
          width: '160px',
          disabled: (row: Record<string, any>) => isLockedInspection.value || !row.requires_measurement,
          error: (row: Record<string, any>) => getReadingRangeError(row as ReadingDraft) || undefined
        }
      ]
    : []),
  {
    key: 'result',
    label: 'Result',
    type: 'select',
    width: '140px',
    options: readingResultOptions,
    disabled: isLockedInspection.value
  }
]);

const dispositionColumns = computed<DynamicTableColumn[]>(() => [
  { key: 'item_description', label: 'Item / Product', type: 'readonly', minWidth: '220px' },
  {
    key: 'inspected_quantity',
    label: 'Inspected',
    type: 'number',
    min: 0,
    width: '115px',
    disabled: isLockedInspection.value
  },
  {
    key: 'passed_quantity',
    label: 'Passed',
    type: 'number',
    min: 0,
    width: '110px',
    disabled: isLockedInspection.value
  },
  {
    key: 'failed_quantity',
    label: 'Failed',
    type: 'number',
    min: 0,
    width: '105px',
    disabled: isLockedInspection.value
  },
  {
    key: 'disposition',
    label: 'Disposition',
    type: 'select',
    width: '185px',
    options: dispositionOptions,
    disabled: isLockedInspection.value
  },
  ...(dispositionRows.value.some((d) => d.disposition === 'accept_with_concession')
    ? [
        {
          key: 'concession_percent',
          label: 'Concession (%)',
          type: 'number' as const,
          min: 0,
          max: 100,
          step: 0.1,
          width: '150px',
          disabled: (row: Record<string, any>) =>
            isLockedInspection.value || row.disposition !== 'accept_with_concession'
        }
      ]
    : []),
  ...(dispositionRows.value.some((d) => Number(d.failed_quantity || 0) > 0)
    ? [
        {
          key: 'inspector_comment',
          label: 'Inspector Comment',
          type: 'text' as const,
          minWidth: '240px',
          disabled: isLockedInspection.value
        }
      ]
    : []),
]);

const attendanceColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'employee_id',
    label: 'Attendee',
    type: 'select',
    minWidth: '220px',
    options: attendeeEmployeeOptions.value,
    unique: true,
    disabled: isLockedInspection.value
  },
  ...(attendanceRows.value.some((a) => a.employee_id === 'external')
    ? [
        {
          key: 'attendee_name',
          label: 'External Name',
          type: 'text' as const,
          minWidth: '200px',
          disabled: (row: Record<string, any>) => isLockedInspection.value || row.employee_id !== 'external'
        }
      ]
    : []),
  {
    key: 'role',
    label: 'Role',
    type: 'select',
    width: '180px',
    options: attendeeRoleOptions,
    disabled: isLockedInspection.value
  },
  {
    key: 'attendance_status',
    label: 'Attendance',
    type: 'select',
    width: '135px',
    options: attendanceStatusOptions,
    disabled: isLockedInspection.value
  },
  {
    key: 'signed_status',
    label: 'Signature',
    type: 'select',
    width: '130px',
    options: signedStatusOptions,
    disabled: isLockedInspection.value
  }
]);

// ─── Save / Draft / Clear ────────────────────────────────────────────────────
const draftMenuItems: DropdownMenuItem[] = [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    onClick: () => persistInspection('draft')
  }
];

const clearForm = () => {
  if (isLockedInspection.value) return;
  isHydrating.value = true;
  form.value = createDefaultForm();
  dispositionRows.value = createInitialDispositionRows();
  checklistRows.value = createInitialChecklistRows();
  attendanceRows.value = createInitialAttendanceRows();
  uploadedFiles.value = [];
  fieldErrors.value = {};
  clearProblems();
  activeTab.value = 'parameters';
  isSaved.value = false;
  isHydrating.value = false;
  toast.info('Form cleared.');
};

const hasValue = (value: unknown) => value !== '' && value !== null && value !== undefined;

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (isDraft: boolean): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.value.goods_receipt_id) {
    errors.goods_receipt_id = 'Source Goods Receipt is required.';
  }
  if (!form.value.inspected_at) {
    errors.inspected_at = 'Inspection date & time is required.';
  }
  if (!form.value.inspection_type) {
    errors.inspection_type = 'Inspection methodology is required.';
  }
  if (!form.value.overall_result) {
    errors.overall_result = 'Overall inspection verdict is required.';
  }

  if (!isDraft && !form.value.inspected_by_id) {
    errors.inspected_by_id = 'Inspector is required.';
  }

  if (!isDraft && isSamplingType.value) {
    if (!form.value.sample_size || Number(form.value.sample_size) <= 0) {
      errors.sample_size = 'Sample size (> 0) is required for Sampling inspections.';
    }
    if (!form.value.sample_basis.trim()) {
      errors.sample_basis = 'Sampling basis is required for Sampling inspections.';
    }
  }

  if (!isDraft && requiresExternalCert.value) {
    if (!form.value.inspector_name.trim()) {
      errors.inspector_name = 'Third-party / Laboratory inspector name is required.';
    }
    if (!form.value.certificate_reference.trim()) {
      errors.certificate_reference = 'Certificate reference number is required.';
    }
  }

  if (
    !isDraft &&
    form.value.overall_result === 'conditional' &&
    !stripRichHtml(form.value.conditional_note)
  ) {
    errors.conditional_note = 'Conditional acceptance terms are required.';
  }

  if (!isDraft && form.value.overall_result === 'passed') {
    const suggested = computeSuggestedOverallResult(dispositionRows.value, checklistRows.value);
    if (suggested && suggested !== 'passed') {
      errors.overall_result =
        'Overall verdict cannot be Passed when a mandatory check or line failed or requires concession.';
    }
  }
  return errors;
};

type InspectionTableTab = 'testing' | 'disposition' | 'attendance';

const goToRow = (tab: InspectionTableTab, index: number, key?: string) => () => {
  activeTab.value = tab;
  focusProblemTarget(...rowTargets(tab, index, key));
};

const collectProblems = (isDraft: boolean): ChecklistProblem[] => {
  const problems = fieldProblems(collectErrors(isDraft), (field) => {
    activeTab.value = 'parameters';
    if (field === 'conditional_note') isConditionalOpen.value = true;
  });

  // With no source receipt picked, its own problem above already covers the missing lines.
  if (form.value.goods_receipt_id && dispositionRows.value.every((d) => !d.goods_receipt_line_id)) {
    problems.push({
      id: 'disposition',
      text: 'Add at least one inspected item line from the source receipt.',
      go: goToRow('disposition', 0)
    });
  }

  dispositionRows.value.forEach((d, idx) => {
    const name = `Line ${idx + 1}${d.item_description ? ` (${d.item_description})` : ''}`;
    const add = (field: string, text: string, go: () => void) =>
      problems.push({ id: `line-${d.id}-${field}`, text: `${name}: ${text}`, go });
    const insp = Number(d.inspected_quantity || 0);
    const pass = Number(d.passed_quantity || 0);
    const fail = Number(d.failed_quantity || 0);
    if (pass + fail !== insp) {
      add(
        'split',
        `passed (${pass}) and failed (${fail}) must add up to inspected (${insp}).`,
        goToRow('disposition', idx, 'passed_quantity')
      );
    }
    if (d.received_quantity > 0 && insp > d.received_quantity) {
      add(
        'inspected',
        `inspected (${insp}) cannot exceed received (${d.received_quantity}).`,
        goToRow('disposition', idx, 'inspected_quantity')
      );
    }
    if (!isDraft && fail > 0 && !d.inspector_comment.trim()) {
      add(
        'comment',
        'enter an inspector comment for the failed units.',
        goToRow('disposition', idx, 'inspector_comment')
      );
    }
    if (
      !isDraft &&
      d.disposition === 'accept_with_concession' &&
      Number(d.concession_percent || 0) <= 0 &&
      Number(d.concession_amount || 0) <= 0
    ) {
      add(
        'concession',
        'enter a concession (%) for Accept with Concession.',
        goToRow('disposition', idx, 'concession_percent')
      );
    }
  });

  const seenKeys = new Set<string>();
  checklistRows.value.forEach((r, idx) => {
    const add = (field: string, text: string, go: () => void) =>
      problems.push({ id: `reading-${r.id}-${field}`, text, go });
    if (r.goods_inspection_line_id && r.inspection_checklist_item_id) {
      const key = `${r.goods_inspection_line_id}:${r.inspection_checklist_item_id}`;
      if (seenKeys.has(key)) {
        add(
          'duplicate',
          `Reading ${idx + 1}: ${r.checklist_item_code} is already recorded for this line.`,
          goToRow('testing', idx, 'inspection_checklist_item_id')
        );
      }
      seenKeys.add(key);
    }
    if (isDraft) return;
    if (r.requires_measurement && !hasValue(r.measured_value)) {
      add(
        'measured',
        `Reading ${idx + 1}${r.checklist_item_code ? ` (${r.checklist_item_code})` : ''}: enter a measured value.`,
        goToRow('testing', idx, 'measured_value')
      );
    }
    if (r.is_mandatory && r.result === 'failed') {
      const lineIdx = dispositionRows.value.findIndex(
        (d) => String(d.id) === String(r.goods_inspection_line_id)
      );
      const line = dispositionRows.value[lineIdx];
      if (line && line.result === 'passed' && line.disposition !== 'accept_with_concession') {
        add(
          'mandatory',
          `Line ${lineIdx + 1}: mandatory check ${r.checklist_item_code} failed, so update the line verdict or apply a concession.`,
          goToRow('disposition', lineIdx, 'disposition')
        );
      }
    }
  });

  if (!isDraft) {
    attendanceRows.value.forEach((a, idx) => {
      if (a.employee_id !== 'external' || a.attendee_name.trim()) return;
      problems.push({
        id: `attendee-${a.id}-name`,
        text: `Attendee ${idx + 1}: enter the external attendee name.`,
        go: goToRow('attendance', idx, 'attendee_name')
      });
    });
  }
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

const validateForm = (isDraft: boolean): boolean => {
  fieldErrors.value = collectErrors(isDraft);
  if (fieldErrors.value.conditional_note) isConditionalOpen.value = true;
  return checkProblems(isDraft);
};

const persistInspection = (targetStatus: InspectionStatus) => {
  if (isLockedInspection.value) {
    toast.error('Only Draft inspections can be modified directly.');
    return;
  }
  const isDraft = targetStatus === 'draft';
  if (!validateForm(isDraft)) return;

  const committeeObj = coreCommitteeOptions.find((c) => c.value === form.value.committee_id);
  const officerName = resolvedRecordingOfficerName.value;
  const resolvedType = (form.value.inspection_type || 'visual') as InspectionType;
  const resolvedOverall = (form.value.overall_result ||
    suggestedOverallResult.value ||
    'passed') as InspectionResult;

  const buildLines = (inspectionId: number): GoodsInspectionLineRecord[] =>
    dispositionRows.value
      .filter((d) => d.goods_receipt_line_id > 0)
      .map((d, idx) => {
      const lineId = Number(d.id) || Date.now() + idx;
      const failed = Number(d.failed_quantity || 0);
      const passed = Number(d.passed_quantity || 0);
      const isConcession = d.disposition === 'accept_with_concession';
      const lineReadings: GoodsInspectionResultRecord[] = checklistRows.value
        .filter(
          (r) =>
            String(r.goods_inspection_line_id) === String(d.id) &&
            (Boolean(r.inspection_checklist_item_id) || Boolean(r.finding.trim()))
        )
        .map((r, rIdx) => {
          const outOfRange = !checkReadingInRange(r);
          const checker = getInspectionEmployeeById(r.inspected_by_id);
          return {
            id: Number(r.id) || Date.now() + idx * 100 + rIdx,
            goods_inspection_line_id: lineId,
            inspection_checklist_item_id: r.inspection_checklist_item_id
              ? Number(r.inspection_checklist_item_id)
              : null,
            checklist_item_code: r.checklist_item_code || `CHK-${rIdx + 1}`,
            checklist_item_description: r.checklist_item_description || 'Checklist verification',
            inspection_method: r.inspection_method || null,
            expected_result: r.expected_result || null,
            is_mandatory: r.is_mandatory !== false,
            requires_measurement: Boolean(r.requires_measurement),
            measurement_id: r.measurement_id ? Number(r.measurement_id) : null,
            measured_value:
              r.requires_measurement &&
              r.measured_value !== '' &&
              r.measured_value !== null &&
              r.measured_value !== undefined
                ? Number(r.measured_value)
                : null,
            min_value: r.min_value ?? null,
            max_value: r.max_value ?? null,
            measurement_unit: r.measurement_unit || null,
            finding: r.finding.trim() || null,
            result: outOfRange ? 'failed' : r.result || 'passed',
            inspected_by: checker?.name || form.value.inspector_name || officerName,
            state: 'active'
          };
        });

      return {
        id: lineId,
        goods_inspection_id: inspectionId,
        goods_receipt_line_id: Number(d.goods_receipt_line_id) || idx + 1,
        item_description: d.item_description || `Inspected Line #${idx + 1}`,
        inspected_quantity: Number(d.inspected_quantity || 0),
        passed_quantity: passed,
        failed_quantity: failed,
        concession_percent:
          isConcession && d.concession_percent !== '' && d.concession_percent !== null
            ? Number(d.concession_percent)
            : null,
        concession_amount: isConcession ? Number(d.concession_amount || 0) : 0,
        inspector_comment: d.inspector_comment.trim() || null,
        result: d.result || (isConcession ? 'conditional' : failed > 0 ? 'failed' : 'passed'),
        disposition: d.disposition || 'accept',
        checklist_results: lineReadings,
        state: 'active'
      };
    });

  const buildAttendance = (inspectionId: number): InspectionAttendanceRecord[] =>
    attendanceRows.value
      .filter((a) => a.attendee_name.trim() || (a.employee_id && a.employee_id !== 'external'))
      .map((a, idx) => {
        const isInternal = Boolean(a.employee_id && a.employee_id !== 'external');
        const emp = isInternal ? getInspectionEmployeeById(a.employee_id) : null;
        return {
          id: Number(a.id) || Date.now() + idx,
          goods_inspection_id: inspectionId,
          committee_member_id: a.committee_member_id ?? null,
          employee_id: isInternal && emp ? emp.id : null,
          supplier_id:
            a.role === 'bidder_representative' && a.supplier_id ? Number(a.supplier_id) : null,
          attendee_name: emp?.name || a.attendee_name.trim(),
          role: a.role || 'member',
          is_present: a.attendance_status === 'present',
          signed_at:
            a.attendance_status === 'present' && a.signed_status === 'signed'
              ? a.signed_at || nowDateTimeLocal()
              : null,
          remark: a.remark.trim() || null
        };
      });

  const cleanConditional =
    resolvedOverall === 'conditional' ? stripRichHtml(form.value.conditional_note) : '';
  const cleanSummary = stripRichHtml(form.value.summary_note);

  if (existingInspection.value) {
    const rec = existingInspection.value;
    const prevStatus = rec.status;
    rec.goods_receipt_id = Number(form.value.goods_receipt_id);
    rec.goods_receipt_number = form.value.goods_receipt_number;
    rec.purchase_order_id = form.value.purchase_order_id;
    rec.purchase_order_number = form.value.purchase_order_number;
    rec.supplier_id = form.value.supplier_id;
    rec.supplier_name = form.value.supplier_name;
    rec.inspected_at = form.value.inspected_at;
    rec.inspection_checklist_id = form.value.inspection_checklist_id
      ? Number(form.value.inspection_checklist_id)
      : null;
    rec.checklist_name = form.value.checklist_name || null;
    rec.committee_id = form.value.committee_id ? Number(form.value.committee_id) : null;
    rec.committee_name = committeeObj?.label || null;
    rec.inspection_type = resolvedType;
    rec.sample_size =
      isSamplingType.value && form.value.sample_size ? Number(form.value.sample_size) : null;
    rec.sample_basis =
      isSamplingType.value && form.value.sample_basis.trim()
        ? form.value.sample_basis.trim()
        : null;
    rec.inspected_by = officerName;
    rec.inspector_name = form.value.inspector_name.trim() || null;
    rec.certificate_reference = form.value.certificate_reference.trim() || null;
    rec.overall_result = resolvedOverall;
    rec.conditional_note = cleanConditional || null;
    rec.summary_note = cleanSummary || null;
    const existingDocId = rec.document_id ?? 81000 + rec.id;
    rec.document_id = existingDocId;
    rec.document_files = uploadedFiles.value.map((f) => ({
      ...f,
      document_id: existingDocId
    }));
    rec.status = targetStatus;
    rec.lines = buildLines(rec.id);
    rec.attendance = buildAttendance(rec.id);
    if (!rec.status_logs) rec.status_logs = [];
    if (prevStatus !== targetStatus) {
      rec.status_logs.push({
        id: Date.now(),
        from_status: prevStatus,
        to_status: targetStatus,
        changed_at: new Date().toISOString(),
        changed_by: officerName,
        reason: targetStatus === 'draft' ? 'Draft updated.' : 'Submitted for QA approval.'
      });
    }

    isDraftState.value = targetStatus === 'draft';
    isSaved.value = true;
    toast.success(
      targetStatus === 'draft'
        ? `Saved ${rec.inspection_number} as Draft.`
        : `Submitted ${rec.inspection_number} for QA approval.`
    );
    router.push('/procurement/inspections');
    return;
  }

  const nextId = Math.max(6, ...goodsInspectionsStore.value.map((i) => i.id)) + 1;
  const docId = 81000 + nextId;
  const nowIso = new Date().toISOString();
  const newInspection: GoodsInspectionRecord = {
    id: nextId,
    uuid: `ins-uuid-${nextId}`,
    entity_id: selectedGrn.value?.entity_id ?? 1,
    document_id: docId,
    document_files: uploadedFiles.value.map((f) => ({ ...f, document_id: docId })),
    inspection_number: `INS-2026-${nextId + 3}`,
    inspected_at: form.value.inspected_at || nowDateTimeLocal(),
    goods_receipt_id: Number(form.value.goods_receipt_id),
    goods_receipt_number: form.value.goods_receipt_number,
    purchase_order_id: form.value.purchase_order_id,
    purchase_order_number: form.value.purchase_order_number,
    supplier_id: form.value.supplier_id,
    supplier_name: form.value.supplier_name,
    inspection_checklist_id: form.value.inspection_checklist_id
      ? Number(form.value.inspection_checklist_id)
      : null,
    checklist_name: form.value.checklist_name || null,
    committee_id: form.value.committee_id ? Number(form.value.committee_id) : null,
    committee_name: committeeObj?.label || null,
    inspection_type: resolvedType,
    sample_size:
      isSamplingType.value && form.value.sample_size ? Number(form.value.sample_size) : null,
    sample_basis:
      isSamplingType.value && form.value.sample_basis.trim()
        ? form.value.sample_basis.trim()
        : null,
    inspected_by: officerName,
    inspector_name: form.value.inspector_name.trim() || null,
    certificate_reference: form.value.certificate_reference.trim() || null,
    overall_result: resolvedOverall,
    conditional_note: cleanConditional || null,
    summary_note: cleanSummary || null,
    status: targetStatus,
    state: 'active',
    approvals: [
      {
        id: docId * 10 + 1,
        document_id: docId,
        step_order: 1,
        step_name: 'Inspection Submission',
        approver_name: officerName,
        approver_role: 'Receiving Inspector',
        decision: targetStatus === 'submitted' ? 'approved' : 'pending',
        decided_at: targetStatus === 'submitted' ? nowIso.slice(0, 16).replace('T', ' ') : null,
        remark: targetStatus === 'submitted' ? 'Submitted for QA review.' : null
      },
      {
        id: docId * 10 + 2,
        document_id: docId,
        step_order: 2,
        step_name: form.value.committee_id ? 'Receiving Panel QA Approval' : 'QA Disposition Sign-Off',
        approver_name: form.value.committee_id ? 'Dawit Mekonnen' : 'Yonas Alemu',
        approver_role: form.value.committee_id ? 'Receiving Panel Chair' : 'QA Manager',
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
        changed_by: officerName,
        reason:
          targetStatus === 'draft'
            ? `Draft inspection initiated for ${form.value.goods_receipt_number}.`
            : `Inspection submitted for QA approval on ${form.value.goods_receipt_number}.`
      }
    ],
    lines: buildLines(nextId),
    attendance: buildAttendance(nextId)
  };

  goodsInspectionsStore.value.unshift(newInspection);
  isDraftState.value = targetStatus === 'draft';
  isSaved.value = true;
  toast.success(
    targetStatus === 'draft'
      ? `Saved ${newInspection.inspection_number} as Draft.`
      : `Created ${newInspection.inspection_number} and submitted for QA approval.`
  );
  router.push('/procurement/inspections');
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
          v-if="!isLockedInspection"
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
          :disabled="isLockedInspection"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton
          variant="primary"
          size="md"
          :disabled="isLockedInspection"
          @click="persistInspection('submitted')"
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
      @action="persistInspection(problemsAsDraft ? 'draft' : 'submitted')"
      @close="clearProblems"
    />

    <!-- Primary Capsule Tabs (Tabular 1:N Separation) -->
    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="tabOptions" type="rounded" />
    </div>

    <!-- TAB 1: INSPECTION SETUP (Zero Section Titles/Descriptions on Create Cards) -->
    <template v-if="activeTab === 'parameters'">
      <section class="form-card">
        <BaseAlert
          v-if="isLockedInspection"
          type="subtle"
          status="warning"
          title="Inspection Locked"
          description="Only Draft quality inspections can be edited directly. Manage submitted or finalized reports from the inspection detail page."
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">Read-Only</BaseBadge>
          </template>
        </BaseAlert>

        <BaseAlert
          v-if="mandatoryLineAlertSummary"
          type="subtle"
          status="warning"
          title="Mandatory Checklist Breach"
          :description="mandatoryLineAlertSummary"
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">Action Needed</BaseBadge>
          </template>
        </BaseAlert>

        <div class="form-grid-3">
          <FormSelect
            :model-value="form.goods_receipt_id"
            label="Source Receipt (GRN)"
            placeholder="Select Receipt"
            :options="grnOptions"
            :error="fieldErrors.goods_receipt_id"
            data-problem="goods_receipt_id"
            :disabled="isLockedInspection || isGrnLockedFromLink || isEditMode"
            searchable
            :teleport="true"
            required
            @update:model-value="handleSourceGrnChange"
          />
          <FormInput
            :model-value="form.supplier_name || '—'"
            label="Supplier"
            disabled
          />
          <FormInput
            :model-value="form.purchase_order_number || '—'"
            label="Purchase Order"
            disabled
          />
          <FormInput
            v-model="form.inspected_at"
            label="Inspected Date & Time"
            type="datetime-local"
            :error="fieldErrors.inspected_at"
            data-problem="inspected_at"
            :disabled="isLockedInspection"
            required
            @update:model-value="clearError('inspected_at')"
          />
          <FormSelect
            v-model="form.inspection_type"
            label="Inspection Methodology"
            placeholder="Select Methodology"
            :options="inspectionTypeOptions"
            :error="fieldErrors.inspection_type"
            data-problem="inspection_type"
            :disabled="isLockedInspection"
            :teleport="true"
            required
            @update:model-value="clearError('inspection_type')"
          />
          <FormSelect
            :model-value="form.inspection_checklist_id"
            label="Checklist Template"
            placeholder="Select Checklist"
            :options="checklistOptions"
            :disabled="isLockedInspection"
            searchable
            :teleport="true"
            @update:model-value="handleChecklistChange"
          />
          <FormSelect
            :model-value="form.committee_id"
            label="Inspecting Committee"
            placeholder="Select Committee"
            :options="committeeSelectOptions"
            :disabled="isLockedInspection"
            searchable
            :teleport="true"
            @update:model-value="handleCommitteeChange"
          />
          <FormSelect
            v-model="form.inspected_by_id"
            :error="fieldErrors.inspected_by_id"
            data-problem="inspected_by_id"
            @update:model-value="clearError('inspected_by_id')"
            label="Recording Officer"
            placeholder="Select Officer"
            :options="inspectionEmployeeSelectOptions"
            :disabled="isLockedInspection"
            searchable
            :teleport="true"
            required
          />
          <FormSelect
            v-model="form.overall_result"
            label="Overall Verdict"
            placeholder="Select Verdict"
            :options="resultSelectOptions"
            :error="fieldErrors.overall_result"
            data-problem="overall_result"
            :hint="overallResultHint"
            hint-tone="info"
            :disabled="isLockedInspection"
            :teleport="true"
            required
            @update:model-value="clearError('overall_result')"
          />

          <FormInput
            v-if="isSamplingType"
            v-model="form.sample_size"
            label="Sample Size"
            type="number"
            min="1"
            :error="fieldErrors.sample_size"
            data-problem="sample_size"
            :disabled="isLockedInspection"
            required
            @update:model-value="clearError('sample_size')"
          />
          <FormSelect
            v-if="isSamplingType"
            v-model="form.sample_basis"
            label="Sampling Basis"
            placeholder="Select Sampling Plan"
            :options="samplingBasisOptions"
            :error="fieldErrors.sample_basis"
            data-problem="sample_basis"
            :disabled="isLockedInspection"
            :teleport="true"
            required
            @update:model-value="clearError('sample_basis')"
          />

          <FormInput
            v-if="requiresExternalCert"
            v-model="form.inspector_name"
            label="External Inspector / Lab"
            :error="fieldErrors.inspector_name"
            data-problem="inspector_name"
            :disabled="isLockedInspection"
            required
            @update:model-value="clearError('inspector_name')"
          />
          <FormInput
            v-if="requiresExternalCert"
            v-model="form.certificate_reference"
            label="Lab Certificate Ref"
            :error="fieldErrors.certificate_reference"
            data-problem="certificate_reference"
            :disabled="isLockedInspection"
            required
            @update:model-value="clearError('certificate_reference')"
          />
        </div>
      </section>

      <!-- Collapsed-by-Default Accordions (`BaseCollapsible`, Inline Chevron) -->
      <BaseCollapsible
        v-if="!requiresExternalCert"
        v-model="isExternalCertOpen"
        title="Third-Party Certificate Details"
        :default-open="false"
        radius="lg"
      >
        <div class="form-grid-3">
          <FormInput
            v-model="form.inspector_name"
            label="External Inspector / Lab"
            :disabled="isLockedInspection"
          />
          <FormInput
            v-model="form.certificate_reference"
            label="Certificate Reference"
            :disabled="isLockedInspection"
          />
        </div>
      </BaseCollapsible>

      <BaseCollapsible
        v-if="form.overall_result === 'conditional'"
        v-model="isConditionalOpen"
        title="Conditional Acceptance Terms"
        :default-open="false"
        radius="lg"
      >
        <FormRichText
          v-model="form.conditional_note"
          placeholder=""
          :error="fieldErrors.conditional_note"
          data-problem="conditional_note"
          :disabled="isLockedInspection"
          :max-length="5000"
        />
      </BaseCollapsible>

      <BaseCollapsible
        v-model="isSummaryOpen"
        title="Inspection Summary Notes"
        :default-open="false"
        radius="lg"
      >
        <FormRichText
          v-model="form.summary_note"
          placeholder=""
          :disabled="isLockedInspection"
          :max-length="5000"
        />
      </BaseCollapsible>

      <BaseCollapsible
        v-model="isDocsOpen"
        title="Supporting Documents"
        :default-open="false"
        radius="lg"
      >
        <FormFileUpload
          v-model="uploadedFiles"
          :disabled="isLockedInspection"
          :uploaded-by="resolvedRecordingOfficerName"
        />
      </BaseCollapsible>
    </template>

    <!-- TAB 2: 1:N CHECKLIST READINGS (`DynamicSubTable`, + Add Row Only) -->
    <section v-else-if="activeTab === 'testing'" class="form-card" data-problem="testing">
      <div class="dynamic-head-row">
        <div class="dynamic-head">
          <h2 class="dynamic-title">Checklist Readings</h2>
          <p class="dynamic-subtitle">
            Record pass/fail answers and measured readings per inspected receipt line. Expand any row for specification limits and findings.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Readings</span>
          <span class="subtable-stat-value tabular-nums">{{ checklistRows.length }}</span>
        </div>
      </div>

      <DynamicSubTable
        v-model="checklistRows"
        :columns="checklistColumns"
        entity-name="Checklist Reading"

        :new-row-factory="makeNewReadingRow"
        :can-add-row="!isLockedInspection"
        :can-delete="!isLockedInspection"
        :can-duplicate="!isLockedInspection"
      >
        <template #expand-modal="{ row }">
          <div class="expand-grid-2">
            <FormSelect
              v-model="(row as ReadingDraft).goods_inspection_line_id"
              label="GRN Line"
              placeholder="Select Line"
              :options="inspectionLineOptions"
              :disabled="isLockedInspection"
              :teleport="true"
            />
            <FormSelect
              v-model="(row as ReadingDraft).inspection_checklist_item_id"
              label="Checklist Item"
              placeholder="Select Item"
              :options="checklistItemOptions"
              :disabled="isLockedInspection"
              :teleport="true"
            />
            <FormInput
              :model-value="(row as ReadingDraft).checklist_item_code || '—'"
              label="Item Code"
              disabled
            />
            <FormInput
              :model-value="(row as ReadingDraft).inspection_method || '—'"
              label="Inspection Method"
              disabled
            />
            <FormInput
              v-if="(row as ReadingDraft).requires_measurement"
              v-model="(row as ReadingDraft).measured_value"
              :label="`Measured Value${(row as ReadingDraft).measurement_unit ? ` (${(row as ReadingDraft).measurement_unit})` : ''}`"
              type="number"
              step="0.01"
              :error="getReadingRangeError(row as ReadingDraft)"
              :disabled="isLockedInspection"
              required
            />
            <FormSelect
              v-if="(row as ReadingDraft).requires_measurement"
              v-model="(row as ReadingDraft).measurement_id"
              label="Measurement Unit"
              :options="inspectionMeasurementSelectOptions"
              disabled
              :teleport="true"
            />
            <FormSelect
              v-model="(row as ReadingDraft).result"
              label="Result"
              :options="readingResultOptions"
              :disabled="isLockedInspection"
              :teleport="true"
            />
            <FormSelect
              v-model="(row as ReadingDraft).inspected_by_id"
              label="Checked By"
              :options="inspectionEmployeeSelectOptions"
              :disabled="isLockedInspection"
              searchable
              :teleport="true"
            />
          </div>
          <FormTextarea
            v-model="(row as ReadingDraft).finding"
            label="Finding / Observation"
            :rows="3"
            :disabled="isLockedInspection"
          />
        </template>
      </DynamicSubTable>
    </section>

    <!-- TAB 3: 1:N LINE VERDICTS (`DynamicSubTable`, + Add Row Only) -->
    <section v-else-if="activeTab === 'disposition'" class="form-card" data-problem="disposition">
      <div class="dynamic-head-row">
        <div class="dynamic-head">
          <h2 class="dynamic-title">Line Verdicts</h2>
          <p class="dynamic-subtitle">
            Enter inspected, passed, and failed counts alongside line disposition. Expand any row for concession pricing and inspector remarks.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Inspected Lines</span>
          <span class="subtable-stat-value tabular-nums">{{ dispositionRows.length }}</span>
        </div>
      </div>

      <DynamicSubTable
        v-model="dispositionRows"
        :columns="dispositionColumns"
        entity-name="Line Verdict"

        :new-row-factory="makeNewDispositionRow"
        :can-add-row="!isLockedInspection"
        :can-delete="!isLockedInspection"
        :can-duplicate="!isLockedInspection"
      >
        <template #expand-modal="{ row }">
          <div class="expand-grid-2">
            <FormInput :model-value="(row as DispositionDraft).item_description" label="Item / Product" disabled />
            <FormInput
              :model-value="`${(row as DispositionDraft).received_quantity} ${(row as DispositionDraft).unit}`"
              label="GRN Received Qty"
              disabled
            />
            <FormInput
              v-model.number="(row as DispositionDraft).inspected_quantity"
              label="Inspected Quantity"
              type="number"
              min="0"
              :error="getLineQtyError(row as DispositionDraft)"
              :disabled="isLockedInspection"
            />
            <FormInput
              v-model.number="(row as DispositionDraft).passed_quantity"
              label="Passed Quantity"
              type="number"
              min="0"
              :disabled="isLockedInspection"
            />
            <FormInput
              v-model.number="(row as DispositionDraft).failed_quantity"
              label="Failed Quantity"
              type="number"
              min="0"
              :disabled="isLockedInspection"
            />
            <FormSelect
              v-model="(row as DispositionDraft).result"
              label="Line Verdict"
              :options="readingResultOptions"
              :disabled="isLockedInspection"
              :teleport="true"
            />
            <FormSelect
              v-model="(row as DispositionDraft).disposition"
              label="Disposition"
              :options="dispositionOptions"
              :disabled="isLockedInspection"
              :teleport="true"
            />
            <FormInput
              v-if="(row as DispositionDraft).disposition === 'accept_with_concession'"
              v-model="(row as DispositionDraft).concession_percent"
              label="Concession (%)"
              type="number"
              min="0"
              max="100"
              step="0.1"
              :disabled="isLockedInspection"
            />
            <FormInput
              v-if="(row as DispositionDraft).disposition === 'accept_with_concession'"
              :model-value="formatCurrency((row as DispositionDraft).concession_amount, 'ETB')"
              label="Computed Concession Amount"
              disabled
            />
          </div>
          <FormTextarea
            v-model="(row as DispositionDraft).inspector_comment"
            label="Inspector Comment"
            :rows="3"
            :required="Number((row as DispositionDraft).failed_quantity || 0) > 0"
            :disabled="isLockedInspection"
          />
        </template>
      </DynamicSubTable>
    </section>

    <!-- TAB 4: 1:N COMMITTEE ROSTER (`DynamicSubTable`, + Add Row Only) -->
    <section v-else class="form-card" data-problem="attendance">
      <div class="dynamic-head-row">
        <div class="dynamic-head">
          <h2 class="dynamic-title">Committee Roster</h2>
          <p class="dynamic-subtitle">
            Track attending committee members, external representatives, and minutes sign-off status. Expand any row for external names and remarks.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Attendees</span>
          <span class="subtable-stat-value tabular-nums">{{ attendanceRows.length }}</span>
        </div>
      </div>

      <DynamicSubTable
        v-model="attendanceRows"
        :columns="attendanceColumns"
        entity-name="Attendee"

        :new-row-factory="makeNewAttendanceRow"
        :can-add-row="!isLockedInspection"
        :can-delete="!isLockedInspection"
        :can-duplicate="!isLockedInspection"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="expand-grid-2">
            <FormSelect
              v-model="(row as AttendanceDraft).employee_id"
              label="Employee / Attendee"
              :options="getRowOptions('employee_id')"
              :disabled="isLockedInspection"
              searchable
              :teleport="true"
            />
            <FormInput
              v-if="(row as AttendanceDraft).employee_id === 'external'"
              v-model="(row as AttendanceDraft).attendee_name"
              label="External Attendee Name"
              :disabled="isLockedInspection"
              required
            />
            <FormSelect
              v-model="(row as AttendanceDraft).role"
              label="Attendee Role"
              :options="attendeeRoleOptions"
              :disabled="isLockedInspection"
              :teleport="true"
            />
            <FormSelect
              v-if="(row as AttendanceDraft).role === 'bidder_representative'"
              v-model="(row as AttendanceDraft).supplier_id"
              label="Represented Supplier"
              :options="supplierOptions"
              :disabled="isLockedInspection"
              searchable
              :teleport="true"
            />
            <FormSelect
              v-model="(row as AttendanceDraft).attendance_status"
              label="Attendance"
              :options="attendanceStatusOptions"
              :disabled="isLockedInspection"
              :teleport="true"
            />
            <FormSelect
              v-model="(row as AttendanceDraft).signed_status"
              label="Signature"
              :options="signedStatusOptions"
              :disabled="isLockedInspection || !(row as AttendanceDraft).is_present"
              :teleport="true"
            />
            <FormInput
              v-if="(row as AttendanceDraft).signed_status === 'signed'"
              v-model="(row as AttendanceDraft).signed_at"
              label="Signed Timestamp"
              type="datetime-local"
              :disabled="isLockedInspection"
            />
          </div>
          <FormTextarea
            v-model="(row as AttendanceDraft).remark"
            label="Attendance Remark"
            :rows="2"
            :disabled="isLockedInspection"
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

.form-grid-2,
.expand-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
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
}

@media (max-width: 640px) {
  .form-grid-3,
  .form-grid-2,
  .expand-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
