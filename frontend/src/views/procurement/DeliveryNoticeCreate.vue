<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { FileText, ListChecks } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormFileUpload, { type UploadedDocumentFile } from '../../components/common/forms/FormFileUpload.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  fieldProblems,
  focusProblemTarget,
  rowTargets,
  useProblemChecklist,
  type ChecklistProblem
} from '../../composables/useProblemChecklist';
import {
  deliveryNoticesStore,
  findImportShipmentForPo,
  getImportShipmentOptionsForPo,
  getPurchaseOrderById,
  getReceivableGoodsPoOptions,
  getReceivingStaffById,
  nowDateTimeLocal,
  receivingStaffOptions,
  storeLocationOptions,
  toDateTimeLocalInput,
  type DeliveryNoticeLineRecord,
  type DeliveryNoticeRecord
} from './goodsReceiptData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editingId = computed(() => (route.params.id ? Number(route.params.id) : null));
const existingNotice = computed<DeliveryNoticeRecord | null>(() =>
  editingId.value
    ? deliveryNoticesStore.value.find((n) => n.id === editingId.value) ?? null
    : null
);
const isEditMode = computed(() => Boolean(existingNotice.value));
const isLockedTerminal = computed(() =>
  Boolean(
    existingNotice.value &&
      ['received', 'cancelled', 'no_show'].includes(existingNotice.value.status)
  )
);
const isSaved = ref(Boolean(existingNotice.value));

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Delivery Notices', to: '/procurement/delivery-notices' },
  {
    label: existingNotice.value
      ? `Edit ${existingNotice.value.notice_number}`
      : 'Create Delivery Notice'
  }
]);

// ─── Reference Options ────────────────────────────────────────────────────────
const poOptions = computed(() =>
  getReceivableGoodsPoOptions(existingNotice.value?.purchase_order_id ?? null)
);
const staffSelectOptions = computed(() => [
  { value: '', label: 'Unassigned' },
  ...receivingStaffOptions
]);

// ─── Form State (1:1 procurement-v4.sql DeliveryNotice; zero backend-managed columns) ───
const activeTab = ref<'details' | 'lines'>('details');

const form = reactive({
  entity_name: 'Sheraton Ethiopia',
  purchase_order_id: '',
  location_id: '',
  import_shipment_id: '',
  supplier_notice_number: '',
  expected_at: '',
  dispatched_at: nowDateTimeLocal(),
  vehicle_plate: '',
  waybill_number: '',
  driver_name: '',
  driver_phone: '',
  receiving_officer_employee_id: '',
  inspector_employee_id: '',
  notes: ''
});

const fieldErrors = reactive<Record<string, string>>({});
const clearError = (key: string) => {
  delete fieldErrors[key];
};

const uploadedFiles = ref<UploadedDocumentFile[]>([]);

// ─── 1:N Announced Lines (`DeliveryNoticeLine`) ───────────────────────────────
interface NoticeLineDraft {
  id: number;
  purchase_order_line_id: string;
  po_line_description: string;
  unit: string;
  announced_quantity: number | string;
  batch_number: string;
  expiry_date: string;
  delivery_schedule_id: string;
}

const createDefaultLine = (idx = 1): NoticeLineDraft => ({
  id: Date.now() + idx,
  purchase_order_line_id: '',
  po_line_description: '',
  unit: '—',
  announced_quantity: '',
  batch_number: '',
  expiry_date: '',
  delivery_schedule_id: ''
});

const linesList = ref<NoticeLineDraft[]>([]);

// Native QMT tab badges via `count` (never `(N)` in label string!)
const createTabs = computed<BaseTabItem<'details' | 'lines'>[]>(() => [
  { id: 'details', label: 'Notice Details', icon: FileText },
  { id: 'lines', label: 'Announced Lines', icon: ListChecks, count: linesList.value.length }
]);

const selectedPO = computed(() =>
  form.purchase_order_id ? getPurchaseOrderById(Number(form.purchase_order_id)) : null
);
const isForeignOrder = computed(() => selectedPO.value?.origin === 'foreign');
const importShipmentOptions = computed(() =>
  getImportShipmentOptionsForPo(selectedPO.value?.id ?? null)
);

const poLineOptions = computed(() =>
  (selectedPO.value?.lines || []).map((pl) => ({
    value: String(pl.id),
    label: `Line #${pl.line_number} — ${pl.description}`
  }))
);

const deliveryScheduleOptions = computed(() => [
  { value: '', label: 'None (Unscheduled)' },
  ...(selectedPO.value?.delivery_schedules || []).map((ds) => ({
    value: String(ds.id),
    label: `Instalment #${ds.instalment_number} — ${ds.scheduled_date}`
  }))
]);

function hydrateFromPo(poIdStr: string) {
  if (!poIdStr) {
    form.location_id = '';
    form.import_shipment_id = '';
    return;
  }
  const po = getPurchaseOrderById(Number(poIdStr));
  if (!po) return;
  if (po.delivery_location_id) form.location_id = String(po.delivery_location_id);
  if (po.origin === 'foreign') {
    const matched = findImportShipmentForPo(po.id);
    form.import_shipment_id = matched ? String(matched.id) : '';
  } else {
    form.import_shipment_id = '';
  }
  if (po.lines.length > 0) {
    linesList.value = po.lines.map((pl, idx) => {
      const remaining = Math.max(
        0,
        Number(pl.ordered_quantity || 0) - Number(pl.received_quantity || 0)
      );
      return {
        id: Date.now() + idx,
        purchase_order_line_id: String(pl.id),
        po_line_description: pl.description,
        unit: pl.measurement_unit || 'pcs',
        announced_quantity: remaining > 0 ? remaining : Number(pl.ordered_quantity || 0),
        batch_number: '',
        expiry_date: '',
        delivery_schedule_id: ''
      };
    });
  }
}

watch(
  () => form.purchase_order_id,
  (val, prev) => {
    if (val === prev || isHydratingEdit.value) return;
    hydrateFromPo(val);
  }
);

watch(
  linesList,
  (rows) => {
    const poLines = selectedPO.value?.lines || [];
    for (const row of rows) {
      if (!row.purchase_order_line_id) {
        row.po_line_description = '';
        row.unit = '—';
        continue;
      }
      const pl = poLines.find((x) => String(x.id) === String(row.purchase_order_line_id));
      if (pl) {
        row.po_line_description = pl.description;
        row.unit = pl.measurement_unit || 'pcs';
      }
    }
  },
  { deep: true }
);

const lineColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'purchase_order_line_id',
    label: 'Order Line',
    type: 'select',
    minWidth: '240px',
    options: poLineOptions.value,
    unique: true
  },
  { key: 'unit', label: 'UOM', type: 'readonly', width: '100px' },
  { key: 'announced_quantity', label: 'Announced Qty', type: 'number', width: '140px', min: 0.01 },
  { key: 'batch_number', label: 'Batch #', type: 'text', width: '150px' }
]);

// ─── Save & Clear ─────────────────────────────────────────────────────────────
function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, '').trim();
}

function clearForm() {
  form.purchase_order_id = '';
  form.location_id = '';
  form.import_shipment_id = '';
  form.supplier_notice_number = '';
  form.expected_at = '';
  form.dispatched_at = nowDateTimeLocal();
  form.vehicle_plate = '';
  form.waybill_number = '';
  form.driver_name = '';
  form.driver_phone = '';
  form.receiving_officer_employee_id = '';
  form.inspector_employee_id = '';
  form.notes = '';
  uploadedFiles.value = [];
  linesList.value = [];
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  clearProblems();
  activeTab.value = 'details';
  isSaved.value = false;
  toast.info('Form cleared.');
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.purchase_order_id) errors.purchase_order_id = 'Purchase order is required.';
  if (!form.location_id) errors.location_id = 'Receiving store is required.';
  if (!form.expected_at) errors.expected_at = 'Expected arrival date and time is required.';
  return errors;
}

const goToLine = (index: number, key?: string) => () => {
  activeTab.value = 'lines';
  focusProblemTarget(...rowTargets('lines', index, key));
};

function collectProblems(): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(), () => {
    activeTab.value = 'details';
  });
  if (linesList.value.length === 0) {
    problems.push({ id: 'lines', text: 'Add at least one announced line.', go: goToLine(0) });
  }
  linesList.value.forEach((l, idx) => {
    if (!l.purchase_order_line_id) {
      problems.push({
        id: `line-${l.id}-po-line`,
        text: `Line ${idx + 1}: select a purchase order line.`,
        go: goToLine(idx, 'purchase_order_line_id')
      });
    }
    if (!(Number(l.announced_quantity || 0) > 0)) {
      problems.push({
        id: `line-${l.id}-quantity`,
        text: `Line ${idx + 1}: enter an announced quantity greater than zero.`,
        go: goToLine(idx, 'announced_quantity')
      });
    }
  });
  return problems;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(collectProblems);

function validate(): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors());
  return checkProblems();
}

function handleSave() {
  if (isLockedTerminal.value) {
    toast.error('Completed or cancelled delivery notices cannot be edited.');
    return;
  }
  if (!validate()) return;

  const po = selectedPO.value;
  if (!po) return;
  const loc = storeLocationOptions.find((l) => l.value === form.location_id);
  const officer = form.receiving_officer_employee_id
    ? getReceivingStaffById(Number(form.receiving_officer_employee_id))
    : null;
  const inspector = form.inspector_employee_id
    ? getReceivingStaffById(Number(form.inspector_employee_id))
    : null;

  const nextId = existingNotice.value
    ? existingNotice.value.id
    : deliveryNoticesStore.value.reduce((m, n) => Math.max(m, n.id), 4) + 1;

  const mappedLines: DeliveryNoticeLineRecord[] = linesList.value
    .filter((l) => l.purchase_order_line_id && Number(l.announced_quantity || 0) > 0)
    .map((l, idx) => ({
      id: l.id || Date.now() + idx,
      delivery_notice_id: nextId,
      purchase_order_line_id: Number(l.purchase_order_line_id),
      po_line_description: l.po_line_description || `PO Line #${l.purchase_order_line_id}`,
      delivery_schedule_id: l.delivery_schedule_id ? Number(l.delivery_schedule_id) : null,
      announced_quantity: Number(l.announced_quantity),
      unit: l.unit || 'pcs',
      batch_number: l.batch_number.trim() || null,
      expiry_date: l.expiry_date || null,
      state: 'active'
    }));

  const docId = existingNotice.value?.document_id ?? 78400 + nextId;
  const mappedFiles = uploadedFiles.value.map((f) => ({ ...f, document_id: docId }));

  if (existingNotice.value) {
    const n = existingNotice.value;
    n.purchase_order_id = po.id;
    n.purchase_order_number = po.order_number;
    n.supplier_id = po.supplier_id;
    n.supplier_name = po.supplier_name;
    n.location_id = Number(form.location_id);
    n.location_name = loc?.label || n.location_name;
    n.import_shipment_id = form.import_shipment_id ? Number(form.import_shipment_id) : null;
    n.supplier_notice_number = form.supplier_notice_number.trim() || null;
    n.expected_at = form.expected_at;
    n.dispatched_at = form.dispatched_at || null;
    n.vehicle_plate = form.vehicle_plate.trim() || null;
    n.waybill_number = form.waybill_number.trim() || null;
    n.driver_name = form.driver_name.trim() || null;
    n.driver_phone = form.driver_phone.trim() || null;
    n.receiving_officer_employee_id = officer?.id ?? null;
    n.receiving_officer_name = officer?.name ?? null;
    n.inspector_employee_id = inspector?.id ?? null;
    n.inspector_name = inspector?.name ?? null;
    n.notes = stripHtml(form.notes) || null;
    n.document_files = mappedFiles;
    n.lines = mappedLines;
    isSaved.value = true;
    toast.success(`Updated ${n.notice_number}.`);
    router.push('/procurement/delivery-notices');
    return;
  }

  const noticeNumber = `DN-${String(320 + nextId).padStart(4, '0')}`;
  const created: DeliveryNoticeRecord = {
    id: nextId,
    notice_number: noticeNumber,
    supplier_notice_number: form.supplier_notice_number.trim() || null,
    expected_at: form.expected_at,
    dispatched_at: form.dispatched_at || null,
    vehicle_plate: form.vehicle_plate.trim() || null,
    driver_name: form.driver_name.trim() || null,
    driver_phone: form.driver_phone.trim() || null,
    waybill_number: form.waybill_number.trim() || null,
    notes: stripHtml(form.notes) || null,
    purchase_order_id: po.id,
    purchase_order_number: po.order_number,
    import_shipment_id: form.import_shipment_id ? Number(form.import_shipment_id) : null,
    supplier_user_id: null,
    document_id: docId,
    document_files: mappedFiles,
    supplier_id: po.supplier_id,
    supplier_name: po.supplier_name,
    location_id: Number(form.location_id),
    location_name: loc?.label || 'Main Store 40',
    receiving_officer_employee_id: officer?.id ?? null,
    receiving_officer_name: officer?.name ?? null,
    inspector_employee_id: inspector?.id ?? null,
    inspector_name: inspector?.name ?? null,
    status: 'announced',
    lines: mappedLines,
    state: 'active'
  };

  deliveryNoticesStore.value.unshift(created);
  isSaved.value = true;
  toast.success(`Created ${noticeNumber}.`);
  router.push('/procurement/delivery-notices');
}

const isHydratingEdit = ref(false);
const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating: isHydratingEdit,
  captureState: () => ({
    form: { ...form },
    linesList: linesList.value,
    uploadedFiles: uploadedFiles.value
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    linesList.value = snap.linesList;
    uploadedFiles.value = snap.uploadedFiles;
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

watch(
  editingId,
  () => {
    if (existingNotice.value) {
      isHydratingEdit.value = true;
      const n = existingNotice.value;
      form.purchase_order_id = String(n.purchase_order_id);
      form.location_id = String(n.location_id);
      form.import_shipment_id = n.import_shipment_id ? String(n.import_shipment_id) : '';
      form.supplier_notice_number = n.supplier_notice_number || '';
      form.expected_at = toDateTimeLocalInput(n.expected_at);
      form.dispatched_at = n.dispatched_at ? toDateTimeLocalInput(n.dispatched_at) : '';
      form.vehicle_plate = n.vehicle_plate || '';
      form.waybill_number = n.waybill_number || '';
      form.driver_name = n.driver_name || '';
      form.driver_phone = n.driver_phone || '';
      form.receiving_officer_employee_id = n.receiving_officer_employee_id
        ? String(n.receiving_officer_employee_id)
        : '';
      form.inspector_employee_id = n.inspector_employee_id ? String(n.inspector_employee_id) : '';
      form.notes = n.notes || '';
      uploadedFiles.value = n.document_files ? n.document_files.map((f) => ({ ...f })) : [];
      linesList.value =
        n.lines && n.lines.length > 0
          ? n.lines.map((l) => ({
              id: l.id,
              purchase_order_line_id: String(l.purchase_order_line_id),
              po_line_description: l.po_line_description || '',
              unit: l.unit || 'pcs',
              announced_quantity: l.announced_quantity,
              batch_number: l.batch_number || '',
              expiry_date: l.expiry_date || '',
              delivery_schedule_id: l.delivery_schedule_id ? String(l.delivery_schedule_id) : ''
            }))
          : [];
      isSaved.value = true;
      captureBaseline();
      isHydratingEdit.value = false;
    } else if (route.query.poId) {
      form.purchase_order_id = String(route.query.poId);
      hydrateFromPo(form.purchase_order_id);
    }
  },
  { immediate: true }
);

watch([form, linesList, uploadedFiles], () => {
  if (!isHydratingEdit.value) isSaved.value = false;
}, { deep: true });
</script>

<template>
  <div class="create-page">
    <!-- Transparent Top Breadcrumb Bar -->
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
          :disabled="isLockedTerminal"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="md" :disabled="isLockedTerminal" @click="handleSave">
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

    <!-- Primary Capsule Tabs with Native Count Badge -->
    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="createTabs" />
    </div>

    <!-- TAB 1: NOTICE DETAILS (Zero Section Titles / Descriptions on Standard Form Cards) -->
    <template v-if="activeTab === 'details'">
      <section class="form-card">
        <BaseAlert
          v-if="isLockedTerminal"
          type="subtle"
          status="warning"
          title="Delivery Notice Finalized"
          description="Received, cancelled, or no-show delivery notices are locked from further edits."
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">Read-Only</BaseBadge>
          </template>
        </BaseAlert>

        <div class="form-grid-3">
          <!-- Row 1: Entity-First Order -->
          <FormInput :model-value="form.entity_name" label="Operating Entity" disabled />
          <FormSelect
            v-model="form.purchase_order_id"
            label="Purchase Order"
            placeholder="Select Purchase Order"
            :options="poOptions"
            :error="fieldErrors.purchase_order_id"
            data-problem="purchase_order_id"
            :disabled="isLockedTerminal || isEditMode"
            searchable
            :teleport="true"
            required
            @update:model-value="clearError('purchase_order_id')"
          />
          <FormSelect
            v-model="form.location_id"
            label="Receiving Store"
            placeholder="Select Store"
            :options="storeLocationOptions"
            :error="fieldErrors.location_id"
            data-problem="location_id"
            :disabled="isLockedTerminal"
            :teleport="true"
            required
            @update:model-value="clearError('location_id')"
          />

          <!-- Row 2: Schedule & Supplier Ref -->
          <FormInput
            v-model="form.expected_at"
            label="Expected Arrival"
            type="datetime-local"
            :error="fieldErrors.expected_at"
            data-problem="expected_at"
            :disabled="isLockedTerminal"
            required
            @update:model-value="clearError('expected_at')"
          />
          <FormInput
            v-model="form.dispatched_at"
            label="Dispatched At"
            type="datetime-local"
            :disabled="isLockedTerminal"
          />
          <FormInput
            v-model="form.supplier_notice_number"
            label="Supplier Notice Ref"
            :disabled="isLockedTerminal"
          />

          <!-- Row 3: Staff Assignment & Optional Import Link -->
          <FormSelect
            v-model="form.receiving_officer_employee_id"
            label="Receiving Officer"
            placeholder="Select Officer"
            :options="staffSelectOptions"
            :disabled="isLockedTerminal"
            searchable
            :teleport="true"
          />
          <FormSelect
            v-model="form.inspector_employee_id"
            label="Quality Inspector"
            placeholder="Select Inspector"
            :options="staffSelectOptions"
            :disabled="isLockedTerminal"
            searchable
            :teleport="true"
          />
          <FormSelect
            v-if="isForeignOrder"
            v-model="form.import_shipment_id"
            label="Import Shipment"
            placeholder="Select Shipment"
            :options="[{ value: '', label: 'None' }, ...importShipmentOptions]"
            :disabled="isLockedTerminal"
            :teleport="true"
          />
        </div>
      </section>

      <section class="form-card">
        <div class="form-grid-3">
          <FormInput v-model="form.waybill_number" label="Waybill Number" :disabled="isLockedTerminal" />
          <FormInput v-model="form.vehicle_plate" label="Vehicle Plate" :disabled="isLockedTerminal" />
          <FormInput v-model="form.driver_name" label="Driver Name" :disabled="isLockedTerminal" />
          <FormInput v-model="form.driver_phone" label="Driver Phone" :disabled="isLockedTerminal" />
        </div>
      </section>

      <!-- Collapsed-by-Default Title-Only Accordions -->
      <BaseCollapsible title="Supporting Documents" :default-open="false" radius="lg">
        <FormFileUpload
          v-model="uploadedFiles"
          title="Upload Waybill or Packing List"
          :disabled="isLockedTerminal"
        />
      </BaseCollapsible>

      <BaseCollapsible title="Delivery Notes" :default-open="false" radius="lg">
        <FormRichText
          v-model="form.notes"
          placeholder=""
          :disabled="isLockedTerminal"
          :max-length="5000"
        />
      </BaseCollapsible>
    </template>

    <!-- TAB 2: 1:N ANNOUNCED LINES (`DynamicSubTable`, + Add Row Only) -->
    <section v-else class="form-card" data-problem="lines">
      <div class="dynamic-head-row">
        <div class="dynamic-head">
          <h2 class="dynamic-title">Announced Lines</h2>
          <p class="dynamic-subtitle">
            Specify quantities arriving per purchase order line. Expand any row for batch numbers, expiry dates, and delivery schedule links.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Announced Lines</span>
          <span class="subtable-stat-value tabular-nums">{{ linesList.length }}</span>
        </div>
      </div>

      <DynamicSubTable
        v-model="linesList"
        :columns="lineColumns"
        entity-name="Announced Line"

        :new-row-factory="() => createDefaultLine(linesList.length + 1)"
        :can-add-row="!isLockedTerminal"
        :can-delete="!isLockedTerminal"
        :can-duplicate="!isLockedTerminal"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="expand-grid-2">
            <FormSelect
              v-model="(row as NoticeLineDraft).purchase_order_line_id"
              label="Purchase Order Line"
              placeholder="Select Order Line"
              :options="getRowOptions('purchase_order_line_id')"
              :teleport="true"
              required
            />
            <FormInput :model-value="(row as NoticeLineDraft).unit" label="Measurement Unit" disabled />
            <FormInput
              v-model.number="(row as NoticeLineDraft).announced_quantity"
              label="Announced Quantity"
              type="number"
              min="0.01"
              step="0.01"
              required
            />
            <FormSelect
              v-model="(row as NoticeLineDraft).delivery_schedule_id"
              label="Delivery Schedule Instalment"
              placeholder="Select Instalment"
              :options="deliveryScheduleOptions"
              :teleport="true"
            />
            <FormInput v-model="(row as NoticeLineDraft).batch_number" label="Batch / Lot Number" />
            <FormInput v-model="(row as NoticeLineDraft).expiry_date" label="Expiry Date" type="date" />
          </div>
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
  gap: 10px;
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

@media (max-width: 1024px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 680px) {
  .form-grid-3,
  .expand-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
