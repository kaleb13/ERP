<!--
  HALETA ERP — SUPPLIER PORTAL DELIVERY NOTICE CREATE (/procurement/supplier-portal/:supplierId/delivery-notices/create)
  =====================================================================================================================
  Dedicated tabular create/edit form for DeliveryNotice + DeliveryNoticeLine (procurement-v4.sql #7, L2118–2168).
  - Supports `?po=PO-2026-0184` pre-population ("Create from Order")
  - Supports `?edit=<id>` when updating an unreceived delivery notice
  - Announced Items live in their own tab with <DynamicSubTable />
  - Strict 1-word primary CTA (`Submit`), `Clear Form`, 3-dot `Save as Draft`, transparent breadcrumb
-->
<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Truck, Layers, MoreVertical, Save } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import {
  activePortalSupplier,
  setActivePortalSupplierById,
  portalPurchaseOrdersStore,
  deliveryNoticesStore,
  getPoLines,
  type DeliveryNoticeLineRow
} from './supplierPortalData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const todayIso = () => new Date().toISOString().split('T')[0];
const stripHtml = (html: string) =>
  html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

// Sync active supplier from route param
watch(
  () => route.params.supplierId,
  (rawId) => {
    const parsed = Number(rawId);
    if (!Number.isNaN(parsed) && parsed > 0) setActivePortalSupplierById(parsed);
  },
  { immediate: true }
);

const supplierId = computed(() => activePortalSupplier.value?.id ?? 501);
const editingId = computed(() => {
  const raw = route.query.edit;
  if (!raw) return null;
  const n = Number(raw);
  return Number.isNaN(n) ? null : n;
});
const isFromOrder = computed(() => Boolean(route.query.po) && editingId.value === null);
const isEditMode = computed(() => editingId.value !== null);
const isSaved = ref(false);
const isDraftState = ref(false);
const isHydrating = ref(false);

type TabId = 'details' | 'lines';
const activeTab = ref<TabId>('details');

interface DnLineDraft {
  po_line_id: number;
  description: string;
  remaining_qty: number | null;
  announced_qty: number;
  batch_number: string;
  expiry_date: string;
  uom: string;
}

const form = ref({
  po_number: '',
  supplier_notice_number: '',
  dispatch_date: todayIso(),
  expected_date: todayIso(),
  vehicle_plate: '',
  driver_name: '',
  driver_phone: '',
  waybill_number: '',
  notes: ''
});

const fieldErrors = ref<{
  po_number?: string;
  dispatch_date?: string;
  expected_date?: string;
  lines?: string;
}>({});

const dnLines = ref<DnLineDraft[]>([]);

const supplierPos = computed(() =>
  portalPurchaseOrdersStore.value.filter(
    (p) => p.supplier_id === supplierId.value && (p.status !== 'completed' || editingId.value !== null)
  )
);

const poOptions = computed(() =>
  supplierPos.value.map((p) => ({
    value: p.po_number,
    label: `${p.po_number} ${p.title}`
  }))
);

const activePo = computed(
  () => portalPurchaseOrdersStore.value.find((p) => p.po_number === form.value.po_number) ?? null
);

const buildLinesForPo = (poNumber: string, excludeNoticeId: number | null): DnLineDraft[] =>
  getPoLines(poNumber).map((line) => {
    const committed = deliveryNoticesStore.value
      .filter(
        (n) =>
          n.purchase_order_number === poNumber &&
          n.status !== 'received' &&
          n.id !== excludeNoticeId
      )
      .flatMap((n) => n.lines ?? [])
      .filter((l) => l.po_line_id === line.id)
      .reduce((sum, l) => sum + l.announced_qty, 0);
    const remaining = Math.max(0, line.ordered_qty - line.delivered_qty - committed);
    return {
      po_line_id: line.id,
      description: line.description,
      remaining_qty: remaining,
      announced_qty: remaining,
      batch_number: '',
      expiry_date: '',
      uom: line.uom
    };
  });

const createManualLine = (): DnLineDraft => ({
  po_line_id: Date.now() + Math.floor(Math.random() * 1000),
  description: '',
  remaining_qty: null,
  announced_qty: 1,
  batch_number: '',
  expiry_date: '',
  uom: 'pcs'
});

const onPoChange = (val: string | number | null) => {
  form.value.po_number = val ? String(val) : '';
  fieldErrors.value.po_number = undefined;
  if (form.value.po_number) {
    const loaded = buildLinesForPo(form.value.po_number, editingId.value).filter(
      (l) => (l.remaining_qty ?? 0) > 0
    );
    dnLines.value = loaded.length > 0 ? loaded : buildLinesForPo(form.value.po_number, editingId.value);
    const po = portalPurchaseOrdersStore.value.find((p) => p.po_number === form.value.po_number);
    if (po && !editingId.value) {
      form.value.expected_date = po.supplier_promised_date || po.expected_delivery_date || todayIso();
    }
  } else {
    dnLines.value = [];
  }
};

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft: isDraftState,
  isHydrating,
  captureState: () => ({
    form: form.value,
    dnLines: dnLines.value
  }),
  restoreState: (snap) => {
    form.value = snap.form;
    dnLines.value = snap.dnLines;
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});

// Initialize from query params (?edit=<id> or ?po=<po_number>)
const initializeForm = () => {
  isHydrating.value = true;
  fieldErrors.value = {};
  if (editingId.value !== null) {
    const existing = deliveryNoticesStore.value.find((d) => d.id === editingId.value);
    if (existing) {
      form.value = {
        po_number: existing.purchase_order_number,
        supplier_notice_number: existing.supplier_notice_number ?? '',
        dispatch_date: existing.dispatch_date,
        expected_date: existing.expected_arrival_date,
        vehicle_plate: existing.carrier_vehicle,
        driver_name: existing.driver_name ?? '',
        driver_phone: existing.driver_phone ?? '',
        waybill_number: existing.waybill_reference,
        notes: existing.notes ?? ''
      };
      isDraftState.value = existing.status === 'draft';
      const base = buildLinesForPo(existing.purchase_order_number, existing.id);
      if (base.length > 0) {
        dnLines.value = base.map((l) => {
          const hit = existing.lines?.find((x) => x.po_line_id === l.po_line_id);
          return hit
            ? {
                ...l,
                announced_qty: hit.announced_qty,
                batch_number: hit.batch_number,
                expiry_date: hit.expiry_date ?? ''
              }
            : { ...l, announced_qty: 0 };
        });
      } else {
        dnLines.value = (existing.lines ?? []).map((l) => ({
          po_line_id: l.po_line_id,
          description: l.description,
          remaining_qty: null,
          announced_qty: l.announced_qty,
          batch_number: l.batch_number,
          expiry_date: l.expiry_date ?? '',
          uom: l.uom
        }));
      }
      isSaved.value = true;
      captureBaseline();
      nextTick(() => {
        isHydrating.value = false;
      });
      return;
    }
  }

  const queryPo = typeof route.query.po === 'string' ? route.query.po.trim() : '';
  form.value = {
    po_number: '',
    supplier_notice_number: '',
    dispatch_date: todayIso(),
    expected_date: todayIso(),
    vehicle_plate: '',
    driver_name: '',
    driver_phone: '',
    waybill_number: '',
    notes: ''
  };
  isDraftState.value = false;
  if (queryPo) {
    onPoChange(queryPo);
  } else {
    dnLines.value = [];
  }
  isSaved.value = false;
  nextTick(() => {
    isHydrating.value = false;
  });
};

watch(
  [form, dnLines],
  () => {
    if (!isHydrating.value) isSaved.value = false;
  },
  { deep: true }
);

watch(
  () => [route.params.supplierId, route.query.po, route.query.edit],
  () => initializeForm(),
  { immediate: true }
);

const activeLineCount = computed(
  () => dnLines.value.filter((l) => Number(l.announced_qty) > 0 && l.description.trim()).length
);

const tabs = computed<BaseTabItem<TabId>[]>(() => [
  { id: 'details', label: 'Delivery Details', icon: Truck },
  { id: 'lines', label: 'Announced Items', icon: Layers, count: activeLineCount.value }
]);

const dnLineColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'description',
    label: 'Item Description',
    type: activePo.value ? 'readonly' : 'text',
    minWidth: '240px'
  },
  {
    key: 'announced_qty',
    label: 'Announced Qty',
    type: 'number',
    width: '145px',
    min: 0,
    max: (row) => (typeof row.remaining_qty === 'number' ? row.remaining_qty : undefined),
    error: (row) => {
      if (typeof row.remaining_qty === 'number' && Number(row.announced_qty || 0) > row.remaining_qty) {
        return `Max remaining: ${row.remaining_qty} ${row.uom || ''}`.trim();
      }
      if (fieldErrors.value.lines && Number(row.announced_qty || 0) <= 0) {
        return 'Enter quantity > 0';
      }
      return undefined;
    }
  },
  { key: 'uom', label: 'Unit', type: activePo.value ? 'readonly' : 'text', width: '95px' },
  { key: 'batch_number', label: 'Batch', type: 'text', width: '145px' },
  { key: 'expiry_date', label: 'Expiry Date', type: 'date', width: '155px' }
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Portal', to: '/procurement/supplier-portal' },
  {
    label: activePortalSupplier.value?.legal_name ?? 'Supplier',
    to: `/procurement/supplier-portal/${supplierId.value}?tab=overview`
  },
  {
    label: 'Delivery Notices',
    to: `/procurement/supplier-portal/${supplierId.value}?tab=deliveries&sub=notices`
  },
  { label: editingId.value !== null ? 'Edit Delivery Notice' : 'Create Delivery Notice' }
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
  form.value = {
    po_number: isFromOrder.value ? String(route.query.po) : '',
    supplier_notice_number: '',
    dispatch_date: todayIso(),
    expected_date: todayIso(),
    vehicle_plate: '',
    driver_name: '',
    driver_phone: '',
    waybill_number: '',
    notes: ''
  };
  dnLines.value = form.value.po_number
    ? buildLinesForPo(form.value.po_number, editingId.value)
    : [];
  isSaved.value = false;
  toast.info('Form cleared.');
};

const validateForm = (targetStatus: 'draft' | 'dispatched'): boolean => {
  fieldErrors.value = {};
  if (!form.value.po_number) {
    fieldErrors.value.po_number = 'Select the purchase order being delivered.';
  }
  if (!form.value.dispatch_date) {
    fieldErrors.value.dispatch_date = 'Select a dispatch date.';
  }
  if (!form.value.expected_date) {
    fieldErrors.value.expected_date = 'Select an expected arrival date.';
  } else if (form.value.dispatch_date && form.value.expected_date < form.value.dispatch_date) {
    fieldErrors.value.expected_date = 'Expected arrival cannot be earlier than dispatch date.';
  }

  if (fieldErrors.value.po_number || fieldErrors.value.dispatch_date || fieldErrors.value.expected_date) {
    activeTab.value = 'details';
    return false;
  }

  if (targetStatus === 'dispatched') {
    const announced = dnLines.value.filter(
      (l) => Number(l.announced_qty) > 0 && l.description.trim()
    );
    if (announced.length === 0) {
      fieldErrors.value.lines = 'Announce a positive quantity on at least one order line.';
      activeTab.value = 'lines';
      return false;
    }
    const over = announced.find(
      (l) => typeof l.remaining_qty === 'number' && Number(l.announced_qty) > l.remaining_qty
    );
    if (over) {
      fieldErrors.value.lines = `Announced quantity exceeds remaining ${over.remaining_qty} ${over.uom} on ${over.description}.`;
      activeTab.value = 'lines';
      return false;
    }
  }

  return true;
};

const handleSave = (targetStatus: 'draft' | 'dispatched' = 'dispatched') => {
  if (!validateForm(targetStatus)) return;

  const announced = dnLines.value.filter(
    (l) => Number(l.announced_qty) > 0 && l.description.trim()
  );
  const lines: DeliveryNoticeLineRow[] = announced.map((l) => ({
    po_line_id: l.po_line_id,
    description: l.description.trim(),
    announced_qty: Number(l.announced_qty),
    batch_number: l.batch_number.trim(),
    expiry_date: l.expiry_date || null,
    uom: l.uom || 'pcs'
  }));

  const payload = {
    purchase_order_number: form.value.po_number,
    dispatch_date: form.value.dispatch_date,
    expected_arrival_date: form.value.expected_date,
    carrier_vehicle: form.value.vehicle_plate.trim() || 'Supplier Fleet',
    waybill_reference: form.value.waybill_number.trim() || `WB-${Date.now().toString().slice(-5)}`,
    items_summary:
      lines.length > 0 ? lines.map((l) => l.description).join(', ') : activePo.value?.title ?? 'Order items',
    dispatched_qty: lines.reduce((sum, l) => sum + l.announced_qty, 0),
    uom: lines[0]?.uom ?? 'pcs',
    supplier_notice_number: form.value.supplier_notice_number.trim(),
    driver_name: form.value.driver_name.trim(),
    driver_phone: form.value.driver_phone.trim(),
    notes: stripHtml(form.value.notes),
    status: targetStatus,
    lines
  };

  if (editingId.value !== null) {
    const existing = deliveryNoticesStore.value.find((d) => d.id === editingId.value);
    if (existing) {
      Object.assign(existing, payload);
      isSaved.value = true;
      isDraftState.value = targetStatus === 'draft';
      toast.success(
        targetStatus === 'draft'
          ? `${existing.notice_number} saved as draft.`
          : `Updated ${existing.notice_number}.`
      );
    }
  } else {
    const nextNo = `DN-2026-${String(deliveryNoticesStore.value.length + 49).padStart(4, '0')}`;
    deliveryNoticesStore.value.unshift({
      id: Date.now(),
      notice_number: nextNo,
      supplier_id: supplierId.value,
      ...payload
    });
    isSaved.value = true;
    isDraftState.value = targetStatus === 'draft';
    toast.success(
      targetStatus === 'draft'
        ? `Draft ${nextNo} saved.`
        : `Delivery notice ${nextNo} announced to the receiving store.`
    );
  }

  router.push(`/procurement/supplier-portal/${supplierId.value}?tab=deliveries&sub=notices`);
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

        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="md" @click="handleSave('dispatched')">
          Submit
        </AppButton>
      </div>
    </div>

    <!-- Primary Rounded Capsule Tabs -->
    <div class="tabs-header-wrap">
      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" />
    </div>

    <!-- TAB 1: DELIVERY DETAILS -->
    <div v-show="activeTab === 'details'" class="tab-panel-stack">
      <div class="clean-card form-card-body">
        <BaseAlert
          v-if="activePo"
          type="subtle"
          status="info"
          :title="`${activePo.po_number} ${activePo.title}`"
          :description="`Receiving location: ${activePo.delivery_location}. Expected by ${formatDisplayDate(activePo.supplier_promised_date || activePo.expected_delivery_date)}.`"
        />

        <div class="form-grid-3">
          <FormSelect
            :model-value="form.po_number"
            label="Purchase Order"
            :options="poOptions"
            placeholder="Select Order"
            :error="fieldErrors.po_number"
            required
            @update:model-value="onPoChange"
          />
          <FormInput
            v-model="form.supplier_notice_number"
            label="Supplier Dispatch Number"
          />
          <FormInput
            v-model="form.waybill_number"
            label="Waybill Number"
          />
        </div>

        <div class="card-row-divider" />

        <div class="form-grid-3">
          <FormInput
            v-model="form.dispatch_date"
            label="Dispatch Date"
            type="date"
            :error="fieldErrors.dispatch_date"
            required
          />
          <FormInput
            v-model="form.expected_date"
            label="Expected Arrival"
            type="date"
            :error="fieldErrors.expected_date"
            required
          />
          <FormInput
            v-model="form.vehicle_plate"
            label="Vehicle Plate"
          />
        </div>

        <div class="card-row-divider" />

        <div class="form-grid-3">
          <FormInput
            v-model="form.driver_name"
            label="Driver Name"
          />
          <FormInput
            v-model="form.driver_phone"
            label="Driver Phone"
          />
        </div>
      </div>

      <BaseCollapsible title="Delivery Notes" :default-open="false" radius="lg">
        <FormRichText v-model="form.notes" />
      </BaseCollapsible>
    </div>

    <!-- TAB 2: ANNOUNCED ITEMS -->
    <div v-show="activeTab === 'lines'" class="tab-panel-stack">
      <div class="clean-card lines-card-body">
        <div class="subtable-header-row">
          <div class="subtable-heading">
            <h3 class="subtable-title">Announced Delivery Lines</h3>
            <p class="subtable-subtitle">
              Confirm quantities shipping on this delivery notice alongside lot, batch, and expiry details.
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Delivery Lines</span>
            <span class="subtable-stat-value tabular-nums">{{ dnLines.length }}</span>
          </div>
        </div>

        <BaseAlert
          v-if="activePo"
          type="subtle"
          status="info"
          title="Lines loaded from order"
          :description="`Default quantities reflect what is still undelivered on ${activePo.po_number}. Set a line to 0 or remove it to hold it for a later shipment.`"
        />

        <DynamicSubTable
          v-model="dnLines"
          :columns="dnLineColumns"
          entity-name="Delivery Line"
          :can-add-row="!activePo"
          :new-row-factory="createManualLine"
          :can-duplicate="false"
          :default-initial-row="false"
          empty-text="Select a purchase order in Delivery Details to pre-load its lines."
        >
          <template #expand-modal="{ row }">
            <div class="expand-modal-grid">
              <FormInput
                v-model="row.description"
                label="Item Description"
                :disabled="Boolean(activePo)"
              />
              <FormInput
                v-if="typeof row.remaining_qty === 'number'"
                :model-value="`${row.remaining_qty} ${row.uom}`"
                label="Remaining Undelivered"
                disabled
              />
              <FormInput
                v-model.number="row.announced_qty"
                label="Announced Quantity"
                type="number"
                :min="0"
                :max="typeof row.remaining_qty === 'number' ? row.remaining_qty : undefined"
                :error="typeof row.remaining_qty === 'number' && Number(row.announced_qty || 0) > row.remaining_qty ? `Exceeds remaining undelivered (${row.remaining_qty} ${row.uom || ''})`.trim() : ''"
              />
              <FormInput
                v-model="row.uom"
                label="Unit of Measure"
                :disabled="Boolean(activePo)"
              />
              <FormInput
                v-model="row.batch_number"
                label="Batch or Lot Number"
              />
              <FormInput
                v-model="row.expiry_date"
                label="Batch Expiry Date"
                type="date"
              />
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

.expand-modal-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 900px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3,
  .expand-modal-grid {
    grid-template-columns: 1fr;
  }
}
</style>
