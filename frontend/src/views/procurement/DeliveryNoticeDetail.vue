<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  AlertTriangle,
  Check,
  Download,
  Filter,
  MapPin,
  MoreVertical,
  Paperclip,
  Printer,
  Truck,
  UserCheck,
  X
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, todayIso } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import {
  deliveryNoticesStore,
  formatFileSize,
  formatGatePassReference,
  generateInventoryGatePass,
  getImportShipmentById,
  getNoticeStatusBadgeColor,
  getReceiptStatusBadgeColor,
  getReceivingStaffById,
  goodsReceiptsStore,
  receivingStaffOptions,
  type DeliveryNoticeLineRecord,
  type DocumentFileEntry
} from './goodsReceiptData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const noticeId = computed(() => Number(route.params.id));
const notice = computed(
  () => deliveryNoticesStore.value.find((n) => n.id === noticeId.value) ?? null
);
const noticeLines = computed(() => notice.value?.lines || []);

// ─── Reactive UI State ────────────────────────────────────────────────────────
const receiptsOpen = ref(false);
const logisticsOpen = ref(false);
const activityFilter = ref<'all' | 'dispatch' | 'gate'>('all');

// Right Slide-Over Line Inspector Drawer
const showLineDrawer = ref(false);
const inspectedLine = ref<DeliveryNoticeLineRecord | null>(null);
const lineEditForm = ref({
  announced_quantity: 0,
  batch_number: '',
  expiry_date: ''
});

// Staff Assignment & Exception Modals
const showStaffModal = ref(false);
const staffConfirmMode = ref<'assign' | 'dispatch'>('assign');
const staffForm = ref({
  receiving_officer_employee_id: '',
  inspector_employee_id: ''
});
const staffError = ref('');

const showReasonModal = ref(false);
const reasonMode = ref<'no_show' | 'cancelled'>('cancelled');
const reasonText = ref('');

interface NoticeActivityEntry {
  id: string;
  actor: string;
  text: string;
  date: string;
  category: 'dispatch' | 'gate';
}

const sessionLogs = ref<Record<number, NoticeActivityEntry[]>>({});

const pushActivity = (entry: Omit<NoticeActivityEntry, 'id'>) => {
  if (!notice.value) return;
  const id = notice.value.id;
  if (!sessionLogs.value[id]) sessionLogs.value[id] = [];
  sessionLogs.value[id].unshift({
    id: `dn-log-${Date.now()}`,
    ...entry
  });
};

watch(
  noticeId,
  () => {
    receiptsOpen.value = false;
    logisticsOpen.value = false;
    activityFilter.value = 'all';
    showLineDrawer.value = false;
    inspectedLine.value = null;
  },
  { immediate: true }
);

onMounted(() => {
  if (route.query.print === '1' && notice.value) {
    setTimeout(() => window.print(), 250);
  }
});

// ─── Derived Data & Metadata ──────────────────────────────────────────────────
const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Delivery Notices', to: '/procurement/delivery-notices' },
  { label: notice.value ? notice.value.notice_number : 'Delivery Notice' }
]);

const isPortalSubmitted = computed(() => Boolean(notice.value?.supplier_user_id));

const isTerminal = computed(() =>
  Boolean(notice.value && ['received', 'cancelled', 'no_show'].includes(notice.value.status))
);

const linkedImportShipment = computed(() =>
  notice.value?.import_shipment_id ? getImportShipmentById(notice.value.import_shipment_id) : null
);

const linkedReceipts = computed(() =>
  notice.value
    ? goodsReceiptsStore.value.filter((r) => r.delivery_notice_id === notice.value!.id)
    : []
);

const totalAnnouncedUnits = computed(() =>
  noticeLines.value.reduce((acc, l) => acc + Number(l.announced_quantity || 0), 0)
);

const gatePassDisplay = computed(() => {
  if (!notice.value) return '—';
  const code = formatGatePassReference(notice.value.gate_pass_number, notice.value.gate_pass_id);
  if (code) return code;
  if (notice.value.status === 'cancelled' || notice.value.status === 'no_show') return '—';
  return 'Pending arrival';
});

const optionalInspectorOptions = computed(() => [
  { value: '', label: 'Unassigned (Optional)' },
  ...receivingStaffOptions
]);

const formatStatusLabel = (status: string) =>
  status
    .split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');

const stripHtml = (val?: string | null): string =>
  val ? val.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : '';

// ─── Line Inspector Drawer ────────────────────────────────────────────────────
const openLineDrawer = (line: DeliveryNoticeLineRecord) => {
  inspectedLine.value = line;
  lineEditForm.value = {
    announced_quantity: Number(line.announced_quantity || 0),
    batch_number: line.batch_number || '',
    expiry_date: line.expiry_date || ''
  };
  showLineDrawer.value = true;
};

const handleSaveLineChanges = () => {
  const target = inspectedLine.value;
  if (!target || isTerminal.value) return;
  target.announced_quantity = Math.max(0, Number(lineEditForm.value.announced_quantity || 0));
  target.batch_number = lineEditForm.value.batch_number.trim() || null;
  target.expiry_date = lineEditForm.value.expiry_date || null;
  showLineDrawer.value = false;
  toast.success(`Updated ${target.po_line_description || `Line #${target.purchase_order_line_id}`}.`);
};

// ─── Operational Lifecycle Actions ────────────────────────────────────────────
const openStaffModal = (mode: 'assign' | 'dispatch') => {
  if (!notice.value) return;
  staffConfirmMode.value = mode;
  staffForm.value = {
    receiving_officer_employee_id: notice.value.receiving_officer_employee_id
      ? String(notice.value.receiving_officer_employee_id)
      : '',
    inspector_employee_id: notice.value.inspector_employee_id
      ? String(notice.value.inspector_employee_id)
      : ''
  };
  staffError.value = '';
  showStaffModal.value = true;
};

const handleConfirmStaff = () => {
  const n = notice.value;
  if (!n) return;
  if (!staffForm.value.receiving_officer_employee_id) {
    staffError.value = 'Receiving officer is required.';
    return;
  }
  const officer = getReceivingStaffById(Number(staffForm.value.receiving_officer_employee_id));
  const inspector = staffForm.value.inspector_employee_id
    ? getReceivingStaffById(Number(staffForm.value.inspector_employee_id))
    : null;

  n.receiving_officer_employee_id = officer?.id ?? null;
  n.receiving_officer_name = officer?.name ?? null;
  n.inspector_employee_id = inspector?.id ?? null;
  n.inspector_name = inspector?.name ?? null;

  if (staffConfirmMode.value === 'dispatch' && n.status === 'announced') {
    n.status = 'in_transit';
    if (!n.dispatched_at) n.dispatched_at = `${todayIso()}T08:00:00`;
    pushActivity({
      actor: officer?.name || 'Receiving Desk',
      text: `confirmed dispatch for ${n.notice_number} and assigned ${officer?.name || 'receiving officer'}.`,
      date: todayIso(),
      category: 'dispatch'
    });
    toast.success(`${n.notice_number} confirmed In Transit.`);
  } else {
    pushActivity({
      actor: 'Marta Tadesse',
      text: `assigned ${officer?.name || 'receiving officer'}${inspector ? ` and inspector ${inspector.name}` : ''} to ${n.notice_number}.`,
      date: todayIso(),
      category: 'dispatch'
    });
    toast.success('Receiving staff assignment saved.');
  }

  showStaffModal.value = false;
};

const handleConfirmDispatch = () => {
  const n = notice.value;
  if (!n || n.status !== 'announced') return;
  if (!n.receiving_officer_employee_id) {
    openStaffModal('dispatch');
    return;
  }
  n.status = 'in_transit';
  if (!n.dispatched_at) n.dispatched_at = `${todayIso()}T08:00:00`;
  pushActivity({
    actor: n.receiving_officer_name || 'Receiving Officer',
    text: `confirmed carrier dispatch — ${n.notice_number} is now In Transit.`,
    date: todayIso(),
    category: 'dispatch'
  });
  toast.success(`${n.notice_number} marked In Transit.`);
};

const handleConfirmGateArrival = () => {
  const n = notice.value;
  if (!n || n.status !== 'in_transit') return;
  if (!n.gate_pass_id && !n.gate_pass_number) {
    const gp = generateInventoryGatePass({
      direction: 'inbound',
      source_type: 'delivery_notice',
      source_id: n.id,
      source_number: n.notice_number,
      location_id: n.location_id,
      location_name: n.location_name,
      supplier_name: n.supplier_name,
      vehicle_plate: n.vehicle_plate,
      driver_name: n.driver_name,
      waybill_number: n.waybill_number,
      authorized_lines_count: noticeLines.value.length,
      authorized_quantity: totalAnnouncedUnits.value,
      authorized_by: n.receiving_officer_name || 'Receiving Officer'
    });
    n.gate_pass_id = gp.id;
    n.gate_pass_number = gp.gate_pass_number;
  }
  n.status = 'arrived';
  pushActivity({
    actor: n.receiving_officer_name || 'Gate Security',
    text: `logged vehicle arrival at ${n.location_name} and issued ${n.gate_pass_number || 'inbound gate pass'}.`,
    date: todayIso(),
    category: 'gate'
  });
  toast.success(`${n.notice_number} arrived at gate (${n.gate_pass_number}).`);
};

const handleMarkReceived = () => {
  const n = notice.value;
  if (!n || !['arrived', 'receiving', 'partially_received'].includes(n.status)) return;
  n.status = 'received';
  pushActivity({
    actor: n.receiving_officer_name || 'Receiving Officer',
    text: `completed dock handover and marked ${n.notice_number} Fully Received.`,
    date: todayIso(),
    category: 'gate'
  });
  toast.success(`${n.notice_number} marked Fully Received.`);
};

const openReasonModal = (mode: 'no_show' | 'cancelled') => {
  reasonMode.value = mode;
  reasonText.value = '';
  showReasonModal.value = true;
};

const handleConfirmReason = () => {
  const n = notice.value;
  if (!n) return;
  if (!reasonText.value.trim()) {
    toast.error('Please enter a reason before confirming.');
    return;
  }
  n.status = reasonMode.value;
  pushActivity({
    actor: n.receiving_officer_name || 'Receiving Officer',
    text:
      reasonMode.value === 'no_show'
        ? `flagged carrier no-show: ${reasonText.value.trim()}`
        : `cancelled ${n.notice_number}: ${reasonText.value.trim()}`,
    date: todayIso(),
    category: 'gate'
  });
  showReasonModal.value = false;
  toast.warning(
    reasonMode.value === 'no_show'
      ? `${n.notice_number} flagged as No-Show.`
      : `${n.notice_number} cancelled.`
  );
};

// ─── Top-Right Operational Bar (At Most 1 Primary Next-Step CTA + Overflow; Zero Floating Edit) ───
const primaryNextAction = computed<{
  label: string;
  icon: typeof Truck;
  onClick: () => void;
} | null>(() => {
  const n = notice.value;
  if (!n || isTerminal.value) return null;
  if (n.status === 'announced') {
    return {
      label: isPortalSubmitted.value ? 'Accept & Confirm Dispatch' : 'Confirm Dispatch',
      icon: Truck,
      onClick: handleConfirmDispatch
    };
  }
  if (n.status === 'in_transit') {
    return {
      label: 'Confirm Gate Arrival',
      icon: MapPin,
      onClick: handleConfirmGateArrival
    };
  }
  if (['arrived', 'receiving', 'partially_received'].includes(n.status)) {
    return {
      label: 'Create Goods Receipt',
      icon: Check,
      onClick: () =>
        router.push({
          path: '/procurement/receipts/create',
          query: { deliveryNoticeId: String(n.id) }
        })
    };
  }
  return null;
});

const moreMenuItems = computed<DropdownMenuItem[]>(() => {
  const n = notice.value;
  if (!n) return [];
  const items: DropdownMenuItem[] = [];

  if (!isTerminal.value) {
    if (['arrived', 'receiving', 'partially_received'].includes(n.status)) {
      items.push({
        key: 'mark-received',
        label: 'Mark Fully Received',
        icon: Check,
        onClick: handleMarkReceived
      });
    }
    items.push({
      key: 'assign-staff',
      label: 'Assign Receiving Staff',
      icon: UserCheck,
      onClick: () => openStaffModal('assign')
    });
  }

  items.push({
    key: 'print',
    label: 'Print Delivery Notice',
    icon: Printer,
    onClick: () => window.print()
  });

  if (n.status === 'in_transit' || n.status === 'announced') {
    items.push({ key: 'div-ex', label: '', divider: true });
    if (n.status === 'in_transit') {
      items.push({
        key: 'no-show',
        label: 'Flag Carrier No-Show',
        icon: AlertTriangle,
        destructive: true,
        onClick: () => openReasonModal('no_show')
      });
    }
    items.push({
      key: 'cancel',
      label: 'Cancel Delivery Notice',
      icon: X,
      destructive: true,
      onClick: () => openReasonModal('cancelled')
    });
  }

  return items;
});

// ─── Document Download Helper ─────────────────────────────────────────────────
const handleDownloadFile = (file: DocumentFileEntry) => {
  if (typeof document === 'undefined') return;
  const link = document.createElement('a');
  if (file.data_url) {
    link.href = file.data_url;
    link.download = file.file_name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }
  const blob = new Blob(
    [`Haleta ERP — ${notice.value?.notice_number ?? ''}\nFile: ${file.file_name}\nUploaded: ${file.uploaded_at}`],
    { type: 'text/plain;charset=utf-8' }
  );
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = `${file.file_name}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  toast.success(`Downloaded ${file.file_name}.`);
};

// ─── Collapsed Summaries & Activity Log ───────────────────────────────────────
const receiptsSummary = computed(() =>
  linkedReceipts.value.length === 0
    ? 'None created yet'
    : `${linkedReceipts.value.length} GRN(s)`
);

const logisticsSummary = computed(() => {
  const n = notice.value;
  if (!n) return '';
  return [n.driver_name, n.vehicle_plate, n.waybill_number].filter(Boolean).join(' · ') || 'Details';
});

const allActivityEntries = computed<NoticeActivityEntry[]>(() => {
  const n = notice.value;
  if (!n) return [];
  const list: NoticeActivityEntry[] = [...(sessionLogs.value[n.id] ?? [])];

  if (n.gate_pass_number) {
    list.push({
      id: `gp-${n.id}`,
      actor: n.receiving_officer_name || 'Gate Security',
      text: `issued inbound gate pass ${n.gate_pass_number} at ${n.location_name}.`,
      date: n.expected_at,
      category: 'gate'
    });
  }

  if (n.dispatched_at) {
    list.push({
      id: `disp-${n.id}`,
      actor: n.supplier_name,
      text: `dispatched shipment for ${n.purchase_order_number}${n.vehicle_plate ? ` via vehicle ${n.vehicle_plate}` : ''}.`,
      date: n.dispatched_at,
      category: 'dispatch'
    });
  }

  list.push({
    id: `init-${n.id}`,
    actor: isPortalSubmitted.value ? n.supplier_name : 'Receiving Desk',
    text: `created delivery notice ${n.notice_number} for ${n.purchase_order_number} (${noticeLines.value.length} line(s)).`,
    date: n.dispatched_at || n.expected_at,
    category: 'dispatch'
  });

  return list;
});

const filteredActivityEntries = computed(() => {
  if (activityFilter.value === 'all') return allActivityEntries.value;
  return allActivityEntries.value.filter((e) => e.category === activityFilter.value);
});

const activityFilterMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'all',
    label: activityFilter.value === 'all' ? 'All Activity ✓' : 'All Activity',
    onClick: () => {
      activityFilter.value = 'all';
    }
  },
  {
    key: 'dispatch',
    label: activityFilter.value === 'dispatch' ? 'Dispatch & Staff ✓' : 'Dispatch & Staff',
    onClick: () => {
      activityFilter.value = 'dispatch';
    }
  },
  {
    key: 'gate',
    label: activityFilter.value === 'gate' ? 'Gate & Arrival ✓' : 'Gate & Arrival',
    onClick: () => {
      activityFilter.value = 'gate';
    }
  }
]);

const activityMoreMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'reset',
    label: 'Reset Filter',
    disabled: activityFilter.value === 'all',
    onClick: () => {
      activityFilter.value = 'all';
    }
  },
  {
    key: 'print',
    label: 'Print Activity Log',
    icon: Printer,
    onClick: () => window.print()
  }
]);
</script>

<template>
  <div v-if="notice" class="detail-page">
    <!-- Transparent Top Breadcrumb & Operational Next-Step Bar -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getNoticeStatusBadgeColor(notice.status)" size="sm">
            {{ formatStatusLabel(notice.status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div class="top-actions">
        <BaseDropdownMenu :items="moreMenuItems" align="right" minWidth="210px">
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="sm" aria-label="More actions" @click="toggle">
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <AppButton
          v-if="primaryNextAction"
          variant="primary"
          size="sm"
          @click="primaryNextAction.onClick"
        >
          <template #icon-left>
            <component :is="primaryNextAction.icon" :size="15" />
          </template>
          {{ primaryNextAction.label }}
        </AppButton>
      </div>
    </div>

    <!-- CARD 1: Compact Hero, Contextual Alerts & 6-Field Logistics Grid -->
    <section class="detail-card">
      <div class="hero-header">
        <BaseAvatar
          :src="getSupplierLogoUrl(notice.supplier_id, notice.supplier_name)"
          :name="notice.supplier_name"
          size="lg"
          status="company"
          :bordered="true"
          :placeholder="!getSupplierLogoUrl(notice.supplier_id, notice.supplier_name)"
        />
        <div class="hero-body">
          <div class="hero-title-row">
            <h1 class="hero-title">{{ notice.supplier_name }}</h1>
            <BaseBadge :color="isPortalSubmitted ? 'indigo' : 'blue'" size="sm">
              {{ isPortalSubmitted ? 'Supplier Portal' : 'Internal Entry' }}
            </BaseBadge>
          </div>
          <div class="hero-meta-row">
            <span class="tabular-nums">{{ notice.notice_number }}</span>
            <button
              type="button"
              class="meta-link tabular-nums"
              @click="router.push(`/procurement/orders/${notice.purchase_order_id}`)"
            >
              {{ notice.purchase_order_number }}
            </button>
            <span>{{ notice.location_name }}</span>
            <span v-if="notice.vehicle_plate" class="tabular-nums">Vehicle {{ notice.vehicle_plate }}</span>
            <span v-if="linkedImportShipment" class="tabular-nums">{{ linkedImportShipment.shipment_number }}</span>
          </div>
        </div>
      </div>

      <!-- Contextual Nested Alerts (Action inside #button, status-matched #title-badge) -->
      <BaseAlert
        v-if="notice.status === 'cancelled'"
        type="subtle"
        status="error"
        title="Delivery Notice Cancelled"
        description="This advance shipping notice was cancelled and cannot proceed to gate receiving."
      >
        <template #title-badge>
          <BaseBadge color="error" size="sm">Cancelled</BaseBadge>
        </template>
      </BaseAlert>

      <BaseAlert
        v-else-if="notice.status === 'no_show'"
        type="subtle"
        status="error"
        title="Carrier No-Show Recorded"
        description="The carrier did not arrive within the expected delivery window. Follow up with the supplier to reschedule."
      >
        <template #title-badge>
          <BaseBadge color="error" size="sm">No-Show</BaseBadge>
        </template>
      </BaseAlert>

      <BaseAlert
        v-else-if="notice.status === 'announced' && !notice.receiving_officer_employee_id"
        type="subtle"
        status="warning"
        title="Receiving Officer Assignment Required"
        description="Assign a receiving officer before confirming dispatch and preparing the receiving dock."
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">Unassigned</BaseBadge>
        </template>
        <template #button>
          <AppButton variant="secondary-gray" size="sm" @click="openStaffModal('assign')">
            Assign Receiving Staff
          </AppButton>
        </template>
      </BaseAlert>

      <div class="kv-grid-3">
        <div class="kv-item">
          <span class="kv-label">Expected Arrival</span>
          <span class="kv-value kv-strong">{{ formatDisplayDate(notice.expected_at) }}</span>
          <span v-if="notice.dispatched_at" class="kv-sub">
            Dispatched {{ formatDisplayDate(notice.dispatched_at) }}
          </span>
        </div>

        <div class="kv-item">
          <span class="kv-label">Receiving Store</span>
          <span class="kv-value">{{ notice.location_name }}</span>
          <span class="kv-sub">{{ totalAnnouncedUnits.toLocaleString() }} total unit(s) announced</span>
        </div>

        <div class="kv-item">
          <span class="kv-label">Purchase Order</span>
          <button
            type="button"
            class="kv-link tabular-nums"
            @click="router.push(`/procurement/orders/${notice.purchase_order_id}`)"
          >
            {{ notice.purchase_order_number }}
          </button>
          <span v-if="notice.supplier_notice_number" class="kv-sub tabular-nums">
            Ref {{ notice.supplier_notice_number }}
          </span>
        </div>

        <div class="kv-item">
          <span class="kv-label">Receiving Officer</span>
          <span class="kv-value">{{ notice.receiving_officer_name || 'Unassigned' }}</span>
          <span v-if="notice.inspector_name" class="kv-sub">
            Inspector: {{ notice.inspector_name }}
          </span>
        </div>

        <div class="kv-item">
          <span class="kv-label">Inbound Gate Pass</span>
          <span class="kv-value tabular-nums">{{ gatePassDisplay }}</span>
        </div>

        <div class="kv-item">
          <span class="kv-label">Carrier &amp; Waybill</span>
          <span class="kv-value">{{ notice.driver_name || '—' }}</span>
          <span v-if="notice.waybill_number" class="kv-sub tabular-nums">
            {{ notice.waybill_number }}
          </span>
        </div>
      </div>
    </section>

    <!-- CARD 2: Primary Edge-to-Edge Announced Lines Table -->
    <section class="detail-card flush-table-card">
      <div class="table-card-header">
        <h2 class="section-title">Announced Lines</h2>
        <span class="table-count-note">
          {{ noticeLines.length }} {{ noticeLines.length === 1 ? 'line' : 'lines' }}
        </span>
      </div>

      <div class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Item / Description</th>
              <th class="th-num">Announced Qty</th>
              <th>Batch #</th>
              <th>Expiry Date</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="noticeLines.length === 0">
              <td colspan="4" class="empty-table-cell">No announced lines recorded.</td>
            </tr>
            <tr
              v-for="line in noticeLines"
              :key="line.id"
              class="clickable-row"
              @click="openLineDrawer(line)"
            >
              <td class="td-lead">
                <div class="cell-stack">
                  <span class="cell-primary">{{ line.po_line_description || `PO Line #${line.purchase_order_line_id}` }}</span>
                  <span class="cell-sub tabular-nums">PO Line #{{ line.purchase_order_line_id }}</span>
                </div>
              </td>
              <td class="td-num cell-nowrap tabular-nums cell-strong">
                {{ Number(line.announced_quantity).toLocaleString() }} {{ line.unit }}
              </td>
              <td class="cell-nowrap tabular-nums">
                <span class="cell-muted">{{ line.batch_number || '—' }}</span>
              </td>
              <td class="cell-nowrap">
                <span class="cell-muted">
                  {{ line.expiry_date ? formatDisplayDate(line.expiry_date) : '—' }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- COLLAPSIBLE 1: Linked Goods Receipts (Collapsed by Default, Flush Table) -->
    <BaseCollapsible
      v-model="receiptsOpen"
      title="Linked Goods Receipts"
      :default-open="false"
      flush
      radius="md"
    >
      <template #header-right>
        <span class="collapsible-note">{{ receiptsSummary }}</span>
      </template>

      <div class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Receipt #</th>
              <th>Received Date</th>
              <th>Store</th>
              <th>Received By</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="linkedReceipts.length === 0">
              <td colspan="5" class="empty-table-cell">No Goods Receipts linked to this delivery notice yet.</td>
            </tr>
            <tr
              v-for="grn in linkedReceipts"
              :key="grn.id"
              class="clickable-row"
              @click="router.push(`/procurement/receipts/${grn.id}`)"
            >
              <td class="td-lead cell-nowrap tabular-nums">
                <span class="cell-primary">{{ grn.receipt_number }}</span>
              </td>
              <td class="cell-nowrap">{{ formatDisplayDate(grn.received_at) }}</td>
              <td class="cell-nowrap"><span class="cell-muted">{{ grn.location_name }}</span></td>
              <td class="cell-nowrap"><span class="cell-muted">{{ grn.received_by_name || '—' }}</span></td>
              <td class="cell-nowrap">
                <BaseBadge :color="getReceiptStatusBadgeColor(grn.status)" size="sm">
                  {{ formatStatusLabel(grn.status) }}
                </BaseBadge>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </BaseCollapsible>

    <!-- COLLAPSIBLE 2: Carrier, Waybill & Documents (Collapsed by Default) -->
    <BaseCollapsible
      v-model="logisticsOpen"
      title="Carrier, Waybill & Documents"
      :default-open="false"
      radius="md"
    >
      <template #header-right>
        <span class="collapsible-note">{{ logisticsSummary }}</span>
      </template>

      <div class="terms-grid">
        <div class="terms-block">
          <span class="kv-label">Driver &amp; Contact</span>
          <p class="prose-block">
            {{ notice.driver_name || '—' }}
            <template v-if="notice.driver_phone"> · {{ notice.driver_phone }}</template>
          </p>
        </div>
        <div class="terms-block">
          <span class="kv-label">Vehicle Plate &amp; Waybill</span>
          <p class="prose-block tabular-nums">
            {{ notice.vehicle_plate || '—' }}
            <template v-if="notice.waybill_number"> · {{ notice.waybill_number }}</template>
          </p>
        </div>
        <div class="terms-block terms-block--full">
          <span class="kv-label">Delivery Notes</span>
          <p class="prose-block">{{ stripHtml(notice.notes) || 'No delivery notes recorded.' }}</p>
        </div>
        <div v-if="(notice.document_files || []).length > 0" class="terms-block terms-block--full">
          <span class="kv-label">Attached Documents</span>
          <div class="doc-list">
            <div v-for="file in notice.document_files" :key="file.id" class="doc-row">
              <div class="doc-info">
                <Paperclip :size="15" class="doc-icon" />
                <span class="doc-name">{{ file.file_name }}</span>
                <span class="doc-size">{{ formatFileSize(file.file_size) }}</span>
              </div>
              <AppButton variant="secondary-gray" size="sm" @click="handleDownloadFile(file)">
                <template #icon-left><Download :size="14" /></template>
                Download
              </AppButton>
            </div>
          </div>
        </div>
      </div>
    </BaseCollapsible>

    <!-- Bottom Section: Canonical Activity Log on Transparent Canvas (Figma 10679:31692) -->
    <div class="activity-log-section">
      <div class="activity-header-row">
        <h3 class="activity-section-title">Activity Log</h3>

        <div class="activity-header-actions">
          <BaseDropdownMenu :items="activityFilterMenuItems" align="right" minWidth="190px">
            <template #trigger="{ isOpen, toggle }">
              <AppButton
                variant="secondary-gray"
                size="md"
                :iconOnly="true"
                :active="isOpen || activityFilter !== 'all'"
                title="Filter activity"
                aria-label="Filter activity log"
                @click="toggle"
              >
                <Filter :size="16" />
              </AppButton>
            </template>
          </BaseDropdownMenu>

          <BaseDropdownMenu :items="activityMoreMenuItems" align="right" minWidth="190px">
            <template #trigger="{ isOpen, toggle }">
              <AppButton
                variant="secondary-gray"
                size="md"
                :iconOnly="true"
                :active="isOpen"
                title="Activity actions"
                aria-label="Activity actions"
                @click="toggle"
              >
                <MoreVertical :size="16" />
              </AppButton>
            </template>
          </BaseDropdownMenu>
        </div>
      </div>

      <div v-if="filteredActivityEntries.length === 0" class="activity-empty-state">
        No activity matches the selected filter.
      </div>

      <div v-else class="activity-timeline">
        <div
          v-for="(entry, idx) in filteredActivityEntries"
          :key="entry.id"
          class="activity-row"
        >
          <div class="timeline-track">
            <span :class="['timeline-dot', { latest: idx === 0 }]" />
            <span v-if="idx < filteredActivityEntries.length - 1" class="timeline-line" />
          </div>
          <div class="activity-body">
            <p class="activity-row-text">
              {{ entry.actor }} {{ entry.text }} — {{ formatDisplayDate(entry.date) }}
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- RIGHT SLIDE-OVER DRAWER: Announced Line Inspector & Inline Quantity/Batch Update -->
    <BaseDrawer
      v-model:show="showLineDrawer"
      position="right"
      width="680px"
      :title="inspectedLine ? inspectedLine.po_line_description || `PO Line #${inspectedLine.purchase_order_line_id}` : 'Announced Line'"
    >
      <template v-if="inspectedLine" #badge>
        <BaseBadge :color="inspectedLine.state === 'active' ? 'success' : 'gray'" size="sm">
          {{ inspectedLine.state === 'active' ? 'Active' : 'Inactive' }}
        </BaseBadge>
      </template>

      <div v-if="inspectedLine" class="drawer-stack">
        <div class="kv-grid-3">
          <div class="kv-item">
            <span class="kv-label">PO Line Reference</span>
            <span class="kv-value tabular-nums">Line #{{ inspectedLine.purchase_order_line_id }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Measurement Unit</span>
            <span class="kv-value">{{ inspectedLine.unit }}</span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Delivery Instalment</span>
            <span class="kv-value tabular-nums">
              {{ inspectedLine.delivery_schedule_id ? `Instalment #${inspectedLine.delivery_schedule_id}` : 'Unscheduled' }}
            </span>
          </div>
        </div>

        <div class="modal-grid-2">
          <FormInput
            v-model.number="lineEditForm.announced_quantity"
            label="Announced Quantity"
            type="number"
            min="0"
            step="0.01"
            :disabled="isTerminal"
          />
          <FormInput
            v-model="lineEditForm.batch_number"
            label="Batch / Lot Number"
            :disabled="isTerminal"
          />
          <FormInput
            v-model="lineEditForm.expiry_date"
            label="Expiry Date"
            type="date"
            :disabled="isTerminal"
          />
        </div>
      </div>

      <template v-if="!isTerminal" #footer>
        <AppButton variant="primary" size="sm" @click="handleSaveLineChanges">
          Save Line Changes
        </AppButton>
      </template>
    </BaseDrawer>

    <!-- MODAL 1: Assign Receiving Staff -->
    <QuickCreateModal
      v-model:show="showStaffModal"
      :title="staffConfirmMode === 'dispatch' ? 'Assign Staff & Confirm Dispatch' : 'Assign Receiving Staff'"
      :save-label="staffConfirmMode === 'dispatch' ? 'Confirm Dispatch' : 'Save Assignment'"
      :show-expand-button="false"
      width="md"
      @save="handleConfirmStaff"
    >
      <div class="modal-form-stack">
        <FormSelect
          v-model="staffForm.receiving_officer_employee_id"
          label="Receiving Officer"
          placeholder="Select Officer"
          :options="receivingStaffOptions"
          :error="staffError"
          searchable
          :teleport="true"
          required
          @update:model-value="staffError = ''"
        />
        <FormSelect
          v-model="staffForm.inspector_employee_id"
          label="Quality Inspector"
          placeholder="Select Inspector"
          :options="optionalInspectorOptions"
          searchable
          :teleport="true"
        />
      </div>
    </QuickCreateModal>

    <!-- MODAL 2: No-Show / Cancellation Reason -->
    <QuickCreateModal
      v-model:show="showReasonModal"
      :title="reasonMode === 'no_show' ? 'Flag Carrier No-Show' : 'Cancel Delivery Notice'"
      :save-label="reasonMode === 'no_show' ? 'Record No-Show' : 'Confirm Cancellation'"
      :show-expand-button="false"
      width="md"
      @save="handleConfirmReason"
    >
      <div class="modal-form-stack">
        <BaseAlert
          type="subtle"
          status="error"
          :title="reasonMode === 'no_show' ? 'Carrier Did Not Arrive' : 'Cancel Delivery Notice'"
          :description="
            reasonMode === 'no_show'
              ? 'Recording a no-show closes this notice and flags late carrier performance.'
              : 'Cancelling this notice prevents dock receipt creation against it.'
          "
        />
        <FormTextarea
          v-model="reasonText"
          :label="reasonMode === 'no_show' ? 'No-Show Reason' : 'Cancellation Reason'"
          :rows="3"
          required
        />
      </div>
    </QuickCreateModal>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb
      :items="[{ label: 'Delivery Notices', to: '/procurement/delivery-notices' }, { label: 'Not Found' }]"
      :noMargin="true"
    />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="error"
        title="Delivery Notice Not Found"
        description="The requested delivery notice does not exist or has been removed."
      />
    </section>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  padding: 0;
  border: none;
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.detail-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.flush-table-card {
  padding: 0;
  gap: 0;
  overflow: hidden;
}

.table-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 24px 12px;
  border-bottom: none;
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.table-count-note,
.collapsible-note {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-header {
  display: flex;
  align-items: center;
  gap: 16px;
}

.hero-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.hero-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-xl, 18px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.3;
}

.hero-meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-link,
.kv-link {
  border: none;
  background: transparent;
  padding: 0;
  font-size: inherit;
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
  cursor: pointer;
  text-align: left;
}

.meta-link:hover,
.kv-link:hover {
  text-decoration: underline;
}

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 24px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.kv-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.kv-strong {
  font-weight: 600;
}

.kv-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  height: 36px;
  padding: 0 16px;
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.erp-table .th-lead,
.erp-table .td-lead {
  padding-left: 24px;
}

.erp-table .th-num,
.erp-table .td-num {
  text-align: left;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.clickable-row:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-strong {
  font-weight: 600;
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-muted {
  color: var(--alias-color-text-secondary, #404040);
}

.cell-nowrap {
  white-space: nowrap;
}

.empty-table-cell {
  text-align: center;
  padding: 24px 16px !important;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.terms-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 24px;
}

.terms-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.terms-block--full {
  grid-column: 1 / -1;
}

.prose-block {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.55;
  color: var(--alias-color-text-secondary, #404040);
}

.doc-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.doc-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 10px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
}

.doc-info {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.doc-icon {
  color: var(--alias-color-icon-brand, #0b529c);
  flex-shrink: 0;
}

.doc-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doc-size {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}

/* Canonical Activity Log on Transparent Canvas (Figma 10679:31692) */
.activity-log-section {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 8px 0 12px;
}

.activity-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  min-height: 36px;
}

.activity-section-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.activity-empty-state {
  padding: 16px 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-timeline {
  display: flex;
  flex-direction: column;
}

.activity-row {
  display: flex;
  align-items: stretch;
  gap: 16px;
}

.timeline-track {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 12px;
  flex-shrink: 0;
  padding-top: 10px;
}

.timeline-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background-color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.timeline-dot.latest {
  background-color: var(--alias-color-icon-secondary, #404040);
}

.timeline-line {
  width: 1px;
  flex: 1;
  min-height: 24px;
  margin: 8px 0;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
}

.activity-body {
  flex: 1;
  min-width: 0;
  padding-bottom: 20px;
}

.activity-row:last-child .activity-body {
  padding-bottom: 0;
}

.activity-row-text {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 400;
  line-height: 26px;
  color: var(--alias-color-text-tertiary, #737373);
}

.drawer-stack,
.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.drawer-stack .kv-grid-3 {
  border-top: none;
  padding-top: 0;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 900px) {
  .kv-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 680px) {
  .kv-grid-3,
  .terms-grid,
  .modal-grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
