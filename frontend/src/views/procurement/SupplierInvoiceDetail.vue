<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  MoreVertical,
  GitCompare,
  ExternalLink,
  Edit2,
  RotateCcw,
  XCircle,
  Printer,
  Filter
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import { purchaseOrdersStore } from './purchaseOrderData';
import {
  supplierInvoicesStore,
  invoiceMatchesStore,
  apHandoversStore,
  getSupplierMasterRecord,
  deriveMatchTypeForInvoice,
  computeInvoicePayableAmount,
  executeInvoiceMatchEngine,
  returnSupplierInvoice,
  cancelSupplierInvoice,
  formatCurrency,
  formatInvoiceTypeLabel,
  formatInvoiceStatusLabel,
  formatChannelLabel,
  formatMatchTypeLabel,
  formatMatchResultLabel,
  formatMatchStatusLabel,
  formatApHandoverStatusLabel,
  getInvoiceStatusBadgeColor,
  getInvoiceTypeBadgeColor,
  getMatchTypeBadgeColor,
  getMatchResultBadgeColor,
  getMatchStatusBadgeColor,
  type SupplierInvoiceReferenceLineRecord
} from './invoiceMatchingData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const invoice = computed(() => {
  const id = Number(route.params.id);
  return supplierInvoicesStore.value.find((i) => i.id === id) ?? null;
});

const derivedMatchType = computed(() =>
  invoice.value ? deriveMatchTypeForInvoice(invoice.value) : 'three_way'
);

const linkedMatches = computed(() =>
  invoice.value
    ? invoiceMatchesStore.value.filter((m) => m.supplier_invoice_reference_id === invoice.value!.id)
    : []
);

const latestActiveMatch = computed(
  () => linkedMatches.value.find((m) => m.status !== 'cancelled') ?? linkedMatches.value[0] ?? null
);

const linkedHandover = computed(() =>
  invoice.value
    ? apHandoversStore.value.find(
        (h) => h.supplier_invoice_reference_id === invoice.value!.id && h.status !== 'cancelled'
      ) ?? null
    : null
);

const canRunMatch = computed(() =>
  Boolean(invoice.value && ['received', 'exception', 'under_matching'].includes(invoice.value.status))
);

const tinMismatchWarning = computed(() => {
  if (!invoice.value) return '';
  const master = getSupplierMasterRecord(invoice.value.supplier_id);
  if (master?.tin && invoice.value.supplier_tin && master.tin !== invoice.value.supplier_tin) {
    return `Printed TIN (${invoice.value.supplier_tin}) differs from supplier master TIN (${master.tin}).`;
  }
  if (invoice.value.is_vat_registered_claimed && master && !master.is_vat_registered) {
    return 'Invoice claims VAT registration, but the supplier master record is not marked VAT-registered.';
  }
  return '';
});

const hasHeroAlerts = computed(() =>
  Boolean(
    invoice.value &&
      ((invoice.value.status === 'returned_to_supplier' && invoice.value.return_reason) ||
        (invoice.value.status === 'cancelled' && invoice.value.cancellation_reason) ||
        linkedHandover.value ||
        latestActiveMatch.value ||
        tinMismatchWarning.value)
  )
);

const linkedReceiptSummary = computed(() => {
  if (!invoice.value) return 'None';
  const nums = [
    ...(invoice.value.goods_receipt_numbers || []),
    ...(invoice.value.service_acceptance_numbers || [])
  ];
  return nums.length > 0 ? nums.join(', ') : 'None directly linked';
});

const hasLivePo = (poId: number | null | undefined): boolean => {
  if (!poId) return false;
  return purchaseOrdersStore.value.some((p) => p.id === poId);
};

const handleRunMatch = () => {
  if (!invoice.value) return;
  const res = executeInvoiceMatchEngine({ invoiceId: invoice.value.id });
  if ('error' in res) {
    toast.error(res.error);
    return;
  }
  toast.success(`Created match run ${res.match.match_number} (${formatMatchResultLabel(res.match.result)}).`);
  router.push(`/procurement/invoice-matches/${res.match.id}`);
};

// ─── Overflow Menu & Modals ─────────────────────────────────────────────────
const returnModalOpen = ref(false);
const returnReason = ref('');
const cancelModalOpen = ref(false);
const cancelReason = ref('');

const overflowMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!invoice.value) return [];
  const items: DropdownMenuItem[] = [];
  if (['received', 'exception'].includes(invoice.value.status)) {
    items.push({
      key: 'edit',
      label: 'Edit Invoice',
      icon: Edit2,
      onClick: () => router.push(`/procurement/invoices/${invoice.value!.id}/edit`)
    });
  }
  if (['received', 'exception', 'under_matching', 'matched'].includes(invoice.value.status)) {
    items.push({
      key: 'return',
      label: 'Return to Supplier',
      icon: RotateCcw,
      onClick: () => {
        returnReason.value = '';
        returnModalOpen.value = true;
      }
    });
  }
  if (!['handed_over', 'cancelled', 'rejected'].includes(invoice.value.status)) {
    items.push({
      key: 'cancel',
      label: 'Cancel Invoice',
      icon: XCircle,
      destructive: true,
      onClick: () => {
        cancelReason.value = '';
        cancelModalOpen.value = true;
      }
    });
  }
  items.push({ key: 'div-print', divider: true });
  items.push({
    key: 'print',
    label: 'Print Summary',
    icon: Printer,
    onClick: () => window.print()
  });
  return items;
});

const submitReturnInvoice = () => {
  if (!invoice.value) return;
  const res = returnSupplierInvoice({
    invoiceId: invoice.value.id,
    reason: returnReason.value
  });
  if ('error' in res) {
    toast.error(res.error);
    return;
  }
  returnModalOpen.value = false;
  toast.success(`${invoice.value.supplier_invoice_number} returned to supplier.`);
};

const submitCancelInvoice = () => {
  if (!invoice.value) return;
  const res = cancelSupplierInvoice({
    invoiceId: invoice.value.id,
    reason: cancelReason.value
  });
  if ('error' in res) {
    toast.error(res.error);
    return;
  }
  cancelModalOpen.value = false;
  toast.success(`${invoice.value.supplier_invoice_number} cancelled.`);
};

// ─── Right Slide-Over Line Inspector ────────────────────────────────────────
const lineDrawerOpen = ref(false);
const inspectedLine = ref<SupplierInvoiceReferenceLineRecord | null>(null);

const openLineDrawer = (line: SupplierInvoiceReferenceLineRecord) => {
  inspectedLine.value = line;
  lineDrawerOpen.value = true;
};

// ─── Transparent-Canvas Activity Log (Figma 10679:31692) ────────────────────
const activityCategory = ref<'all' | 'registration' | 'matching'>('all');

interface ActivityItem {
  id: string;
  category: 'registration' | 'matching';
  actor: string;
  message: string;
  dateLabel: string;
  actionLabel?: string;
  onAction?: () => void;
}

const activityEntries = computed<ActivityItem[]>(() => {
  if (!invoice.value) return [];
  const entries: ActivityItem[] = [];

  if (linkedHandover.value) {
    entries.push({
      id: `aph-${linkedHandover.value.id}`,
      category: 'matching',
      actor: linkedHandover.value.handed_over_by,
      message: `released invoice to Accounting via ${linkedHandover.value.handover_number} (${formatApHandoverStatusLabel(linkedHandover.value.status)})`,
      dateLabel: formatDisplayDate(linkedHandover.value.handed_over_at.slice(0, 10)),
      actionLabel: 'Open Handover',
      onAction: () => router.push(`/procurement/ap-handovers/${linkedHandover.value!.id}`)
    });
  }

  for (const m of linkedMatches.value) {
    entries.push({
      id: `match-${m.id}`,
      category: 'matching',
      actor: m.matched_by || 'System Matching Engine',
      message: `ran ${formatMatchTypeLabel(m.match_type)} (${m.match_number}) with result ${formatMatchResultLabel(m.result)}`,
      dateLabel: formatDisplayDate(m.matched_at.slice(0, 10)),
      actionLabel: 'Open Match',
      onAction: () => router.push(`/procurement/invoice-matches/${m.id}`)
    });
  }

  for (const h of invoice.value.audit_history || []) {
    entries.push({
      id: h.id,
      category: 'registration',
      actor: h.actor,
      message: h.description,
      dateLabel: formatDisplayDate(h.timestamp.slice(0, 10))
    });
  }

  entries.push({
    id: 'registered',
    category: 'registration',
    actor: invoice.value.registered_by,
    message: `registered ${invoice.value.supplier_invoice_number} (${invoice.value.reference_number}) via ${formatChannelLabel(invoice.value.channel)}`,
    dateLabel: formatDisplayDate(invoice.value.received_at.slice(0, 10))
  });

  return entries;
});

const filteredActivityEntries = computed(() =>
  activityCategory.value === 'all'
    ? activityEntries.value
    : activityEntries.value.filter((e) => e.category === activityCategory.value)
);

const activityFilterMenuItems = computed<DropdownMenuItem[]>(() => [
  { key: 'all', label: 'All Activity', selected: activityCategory.value === 'all', onClick: () => (activityCategory.value = 'all') },
  { key: 'registration', label: 'Registration & Status', selected: activityCategory.value === 'registration', onClick: () => (activityCategory.value = 'registration') },
  { key: 'matching', label: 'Matching & Handover', selected: activityCategory.value === 'matching', onClick: () => (activityCategory.value = 'matching') }
]);

const activityMoreMenuItems: DropdownMenuItem[] = [
  {
    key: 'copy-ref',
    label: 'Copy Invoice Reference',
    onClick: () => {
      if (invoice.value) {
        navigator.clipboard?.writeText(invoice.value.reference_number);
        toast.info(`Copied ${invoice.value.reference_number} to clipboard.`);
      }
    }
  }
];
</script>

<template>
  <div v-if="invoice" class="detail-page">
    <!-- Transparent Top Breadcrumb Bar (Status Sealed in #badge) -->
    <div class="detail-top-bar">
      <AppBreadcrumb
        :items="[
          { label: 'Supplier Invoices', to: '/procurement/invoices' },
          { label: invoice.supplier_invoice_number }
        ]"
        :noMargin="true"
      >
        <template #badge>
          <BaseBadge :color="getInvoiceStatusBadgeColor(invoice.status)" size="sm">
            {{ formatInvoiceStatusLabel(invoice.status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="invoice.state === 'active'" class="detail-top-actions">
        <BaseDropdownMenu :items="overflowMenuItems" align="right" minWidth="220px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="More actions"
              @click.stop="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
        <AppButton v-if="canRunMatch" variant="primary" size="md" @click="handleRunMatch">
          <template #icon-left><GitCompare :size="15" /></template>
          {{ latestActiveMatch ? 'Re-Run Invoice Match' : 'Run Invoice Match' }}
        </AppButton>
      </div>
    </div>

    <!-- Hero Dossier Card (Contextual Alerts Nested Inside Card) -->
    <section class="detail-card">
      <div class="hero-header">
        <BaseAvatar
          :src="getSupplierLogoUrl(invoice.supplier_id, invoice.supplier_name)"
          :name="invoice.supplier_name"
          size="lg"
          status="company"
          :bordered="true"
          :placeholder="!getSupplierLogoUrl(invoice.supplier_id, invoice.supplier_name)"
        />
        <div class="hero-body">
          <div class="hero-title-row">
            <h1 class="hero-title tabular-nums">{{ invoice.supplier_invoice_number }}</h1>
            <BaseBadge :color="getInvoiceTypeBadgeColor(invoice.invoice_type)" size="sm">
              {{ formatInvoiceTypeLabel(invoice.invoice_type) }}
            </BaseBadge>
          </div>
          <div class="hero-meta-row">
            <span class="meta-supplier">{{ invoice.supplier_name }}</span>
            <span class="tabular-nums">{{ invoice.reference_number }}</span>
            <template v-if="invoice.purchase_order_number">
              <button
                v-if="hasLivePo(invoice.purchase_order_id)"
                type="button"
                class="inline-link tabular-nums"
                @click="router.push(`/procurement/orders/${invoice.purchase_order_id}`)"
              >
                {{ invoice.purchase_order_number }}
                <ExternalLink :size="13" />
              </button>
              <span v-else class="tabular-nums">{{ invoice.purchase_order_number }}</span>
            </template>
          </div>
        </div>
      </div>

      <div v-if="hasHeroAlerts" class="alert-stack">
        <BaseAlert
          v-if="invoice.status === 'returned_to_supplier' && invoice.return_reason"
          type="subtle"
          status="warning"
          title="Returned to Supplier"
          :description="invoice.return_reason"
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">Returned</BaseBadge>
          </template>
        </BaseAlert>

        <BaseAlert
          v-if="invoice.status === 'cancelled' && invoice.cancellation_reason"
          type="subtle"
          status="error"
          title="Invoice Cancelled"
          :description="invoice.cancellation_reason"
        >
          <template #title-badge>
            <BaseBadge color="error" size="sm">Cancelled</BaseBadge>
          </template>
        </BaseAlert>

        <BaseAlert
          v-if="linkedHandover"
          type="subtle"
          status="success"
          title="Released to Accounts Payable"
          :description="`AP Handover ${linkedHandover.handover_number} is currently ${formatApHandoverStatusLabel(linkedHandover.status)}.`"
        >
          <template #title-badge>
            <BaseBadge color="success" size="sm">{{ linkedHandover.handover_number }}</BaseBadge>
          </template>
          <template #button>
            <AppButton
              variant="secondary-gray"
              size="md"
              @click="router.push(`/procurement/ap-handovers/${linkedHandover.id}`)"
            >
              Open {{ linkedHandover.handover_number }}
              <template #icon-right><ExternalLink :size="14" /></template>
            </AppButton>
          </template>
        </BaseAlert>

        <BaseAlert
          v-else-if="latestActiveMatch"
          type="subtle"
          :status="['completed', 'approved'].includes(latestActiveMatch.status) ? 'success' : 'info'"
          title="Invoice Match Linked"
          :description="`Latest ${formatMatchTypeLabel(latestActiveMatch.match_type)} run ${latestActiveMatch.match_number} ended as ${formatMatchResultLabel(latestActiveMatch.result)}.`"
        >
          <template #title-badge>
            <BaseBadge
              :color="['completed', 'approved'].includes(latestActiveMatch.status) ? 'success' : 'blue'"
              size="sm"
            >
              {{ latestActiveMatch.match_number }}
            </BaseBadge>
          </template>
          <template #button>
            <AppButton
              variant="secondary-gray"
              size="md"
              @click="router.push(`/procurement/invoice-matches/${latestActiveMatch.id}`)"
            >
              Open {{ latestActiveMatch.match_number }}
              <template #icon-right><ExternalLink :size="14" /></template>
            </AppButton>
          </template>
        </BaseAlert>

        <BaseAlert
          v-if="tinMismatchWarning"
          type="subtle"
          status="warning"
          title="Tax Identifier Mismatch"
          :description="tinMismatchWarning"
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">Review Tax Info</BaseBadge>
          </template>
        </BaseAlert>
      </div>

      <!-- 3-Column Financial & Metadata Grid -->
      <div class="meta-grid">
        <div class="meta-cell">
          <span class="meta-label">Subtotal</span>
          <span class="meta-value tabular-nums">
            <MoneyValue :value="formatCurrency(invoice.subtotal, invoice.currency_code)" />
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">VAT & Extra Charges</span>
          <span class="meta-value tabular-nums">
            <MoneyValue :value="formatCurrency( invoice.vat_amount + invoice.excise_amount + invoice.freight_amount + invoice.other_charges, invoice.currency_code )" />
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Grand Total</span>
          <span class="meta-value meta-value--brand tabular-nums">
            <MoneyValue :value="formatCurrency(invoice.grand_total, invoice.currency_code)" />
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Withholding Tax</span>
          <span class="meta-value tabular-nums">
            <MoneyValue :value="formatCurrency(invoice.withholding_amount, invoice.currency_code)" />
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Net Payable</span>
          <span class="meta-value tabular-nums">
            <MoneyValue :value="formatCurrency(computeInvoicePayableAmount(invoice), invoice.currency_code)" />
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Derived Match Mode</span>
          <span class="meta-value">{{ formatMatchTypeLabel(derivedMatchType) }}</span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Invoice Date</span>
          <span class="meta-value tabular-nums">{{ formatDisplayDate(invoice.supplier_invoice_date) }}</span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Due Date & Term</span>
          <span class="meta-value tabular-nums">
            {{ invoice.due_date ? formatDisplayDate(invoice.due_date) : '—' }}
            <template v-if="invoice.payment_term_name"> · {{ invoice.payment_term_name }}</template>
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Submission Channel</span>
          <span class="meta-value">{{ formatChannelLabel(invoice.channel) }}</span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Fiscal Invoice / MRC #</span>
          <span class="meta-value tabular-nums">
            {{ invoice.fiscal_invoice_number || '—' }}
            <template v-if="invoice.fiscal_machine_number"> · {{ invoice.fiscal_machine_number }}</template>
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Supplier TIN / VAT</span>
          <span class="meta-value tabular-nums">
            {{ invoice.supplier_tin || '—' }}
            <template v-if="invoice.supplier_vat_number"> · {{ invoice.supplier_vat_number }}</template>
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Registered By</span>
          <span class="meta-value">{{ invoice.registered_by }}</span>
        </div>
      </div>
    </section>

    <!-- Card 2: Flush Invoice Line Items Table -->
    <section class="detail-card detail-card--flush">
      <div class="card-header-bar">
        <h2 class="card-title">Invoice Line Items</h2>
        <span class="card-note tabular-nums">
          {{ invoice.lines.length }} Line{{ invoice.lines.length === 1 ? '' : 's' }}
        </span>
      </div>
      <div class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Line Description</th>
              <th class="th-num">Invoiced Qty</th>
              <th class="th-num">Matched Qty</th>
              <th class="th-num">Unit Price</th>
              <th class="th-num">Tax</th>
              <th class="th-num">Line Total</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="line in invoice.lines"
              :key="line.id"
              class="erp-row"
              @click="openLineDrawer(line)"
            >
              <td class="td-lead">
                <div class="lead-stack">
                  <span class="cell-primary">{{ line.description }}</span>
                  <span class="cell-sub tabular-nums">
                    Line #{{ line.line_number }} · {{ line.measurement_unit }}
                  </span>
                </div>
              </td>
              <td class="td-num">
                <span class="tabular-nums">
                  {{ line.invoiced_quantity.toLocaleString('en-US') }} {{ line.measurement_unit }}
                </span>
              </td>
              <td class="td-num">
                <span class="tabular-nums">
                  {{ line.matched_quantity.toLocaleString('en-US') }} {{ line.measurement_unit }}
                </span>
              </td>
              <td class="td-num">
                <span class="tabular-nums"><MoneyValue :value="formatCurrency(line.unit_price, invoice.currency_code)" /></span>
              </td>
              <td class="td-num">
                <span class="tabular-nums"><MoneyValue :value="formatCurrency(line.tax_amount, invoice.currency_code)" /></span>
              </td>
              <td class="td-num td-amount">
                <span class="tabular-nums"><MoneyValue :value="formatCurrency(line.line_total, invoice.currency_code)" /></span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Collapsed Flush Collapsible: Matching Runs & AP Handover -->
    <BaseCollapsible title="Matching Runs & AP Handover" :default-open="false" flush radius="md">
      <template #header-right>
        <span class="collapsible-note tabular-nums">
          {{ linkedMatches.length }} Match Run{{ linkedMatches.length === 1 ? '' : 's' }}
        </span>
      </template>
      <div class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Match Run</th>
              <th>Type</th>
              <th>Matched Date</th>
              <th class="th-num">Variance</th>
              <th>Result</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="linkedMatches.length === 0">
              <td colspan="6" class="empty-table-cell">No invoice matching runs executed yet.</td>
            </tr>
            <tr
              v-for="m in linkedMatches"
              :key="m.id"
              class="erp-row"
              @click="router.push(`/procurement/invoice-matches/${m.id}`)"
            >
              <td class="td-lead">
                <span class="cell-primary tabular-nums">{{ m.match_number }}</span>
              </td>
              <td>
                <BaseBadge :color="getMatchTypeBadgeColor(m.match_type)" size="sm">
                  {{ formatMatchTypeLabel(m.match_type) }}
                </BaseBadge>
              </td>
              <td>
                <span class="tabular-nums">{{ formatDisplayDate(m.matched_at.slice(0, 10)) }}</span>
              </td>
              <td class="td-num td-amount">
                <span class="tabular-nums"><MoneyValue :value="formatCurrency(m.total_variance_amount, invoice.currency_code)" /></span>
              </td>
              <td>
                <BaseBadge :color="getMatchResultBadgeColor(m.result)" size="sm">
                  {{ formatMatchResultLabel(m.result) }}
                </BaseBadge>
              </td>
              <td>
                <BaseBadge :color="getMatchStatusBadgeColor(m.status)" size="sm">
                  {{ formatMatchStatusLabel(m.status) }}
                </BaseBadge>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </BaseCollapsible>

    <!-- Collapsed Supporting Documents & Notes -->
    <BaseCollapsible title="Supporting Documents & Notes" :default-open="false" radius="md">
      <div class="collapsible-stack">
        <div class="meta-grid meta-grid--flat">
          <div class="meta-cell">
            <span class="meta-label">Linked Receipts / Acceptances</span>
            <span class="meta-value tabular-nums">{{ linkedReceiptSummary }}</span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Attachment File</span>
            <span class="meta-value">{{ invoice.attachment_name || 'No attachment uploaded' }}</span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Linked Contract</span>
            <span class="meta-value tabular-nums">{{ invoice.procurement_contract_number || 'None' }}</span>
          </div>
        </div>
        <div v-if="invoice.notes" class="prose-block">
          <span class="meta-label">Notes</span>
          <p class="prose-text">{{ invoice.notes }}</p>
        </div>
      </div>
    </BaseCollapsible>

    <!-- Transparent-Canvas Activity Log (Figma 10679:31692) -->
    <section class="activity-section">
      <div class="activity-header">
        <h2 class="activity-title">Activity Log</h2>
        <div class="activity-controls">
          <BaseDropdownMenu :items="activityFilterMenuItems" align="right" minWidth="190px">
            <template #trigger="{ toggle }">
              <AppButton
                variant="secondary-gray"
                size="md"
                :iconOnly="true"
                aria-label="Filter activity log"
                @click.stop="toggle"
              >
                <Filter :size="16" />
              </AppButton>
            </template>
          </BaseDropdownMenu>
          <BaseDropdownMenu :items="activityMoreMenuItems" align="right" minWidth="200px">
            <template #trigger="{ toggle }">
              <AppButton
                variant="secondary-gray"
                size="md"
                :iconOnly="true"
                aria-label="Activity options"
                @click.stop="toggle"
              >
                <MoreVertical :size="16" />
              </AppButton>
            </template>
          </BaseDropdownMenu>
        </div>
      </div>

      <div class="activity-timeline">
        <div
          v-for="(entry, idx) in filteredActivityEntries"
          :key="entry.id"
          class="activity-row"
        >
          <div class="activity-track">
            <span class="activity-dot" :class="{ 'is-current': idx === 0 }" />
            <span v-if="idx < filteredActivityEntries.length - 1" class="activity-line" />
          </div>
          <div class="activity-body">
            <p class="activity-text">
              <span class="activity-actor">{{ entry.actor }}</span>
              {{ entry.message }}
              <span class="activity-date"> — {{ entry.dateLabel }}</span>
              <AppButton
                v-if="entry.actionLabel"
                variant="secondary-gray"
                size="md"
                class="activity-inline-btn"
                @click="entry.onAction?.()"
              >
                {{ entry.actionLabel }}
              </AppButton>
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- Right Slide-Over Line Inspector Drawer -->
    <BaseDrawer
      v-model:show="lineDrawerOpen"
      position="right"
      width="680px"
      :title="inspectedLine ? `Line #${inspectedLine.line_number}` : 'Invoice Line'"
    >
      <template #badge>
        <BaseBadge v-if="inspectedLine" color="blue" size="sm">
          {{ inspectedLine.measurement_unit }}
        </BaseBadge>
      </template>

      <div v-if="inspectedLine" class="drawer-meta-grid">
        <div class="meta-cell span-2">
          <span class="meta-label">Description</span>
          <span class="meta-value">{{ inspectedLine.description }}</span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Invoiced Quantity</span>
          <span class="meta-value tabular-nums">
            {{ inspectedLine.invoiced_quantity.toLocaleString('en-US') }} {{ inspectedLine.measurement_unit }}
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Matched Quantity</span>
          <span class="meta-value tabular-nums">
            {{ inspectedLine.matched_quantity.toLocaleString('en-US') }} {{ inspectedLine.measurement_unit }}
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Unit Price</span>
          <span class="meta-value tabular-nums">
            <MoneyValue :value="formatCurrency(inspectedLine.unit_price, invoice.currency_code)" />
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Discount</span>
          <span class="meta-value tabular-nums">
            <MoneyValue :value="formatCurrency(inspectedLine.discount_amount, invoice.currency_code)" />
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Tax ({{ inspectedLine.tax_rate_percent }}%)</span>
          <span class="meta-value tabular-nums">
            <MoneyValue :value="formatCurrency(inspectedLine.tax_amount, invoice.currency_code)" />
          </span>
        </div>
        <div class="meta-cell">
          <span class="meta-label">Line Total</span>
          <span class="meta-value tabular-nums">
            <MoneyValue :value="formatCurrency(inspectedLine.line_total, invoice.currency_code)" />
          </span>
        </div>
      </div>

      <template #footer>
        <AppButton variant="secondary-gray" size="md" @click="lineDrawerOpen = false">
          Close
        </AppButton>
      </template>
    </BaseDrawer>

    <!-- Return to Supplier Modal -->
    <QuickCreateModal
      v-model:show="returnModalOpen"
      title="Return Invoice to Supplier"
      save-label="Submit"
      :show-expand-button="false"
      width="md"
      @save="submitReturnInvoice"
    >
      <FormTextarea v-model="returnReason" label="Return Reason" :rows="4" />
    </QuickCreateModal>

    <!-- Cancel Invoice Modal -->
    <QuickCreateModal
      v-model:show="cancelModalOpen"
      title="Cancel Supplier Invoice"
      save-label="Submit"
      :show-expand-button="false"
      width="md"
      @save="submitCancelInvoice"
    >
      <FormTextarea v-model="cancelReason" label="Cancellation Reason" :rows="4" />
    </QuickCreateModal>
  </div>

  <div v-else class="detail-page">
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="warning"
        title="Supplier Invoice Not Found"
        description="The requested supplier invoice reference could not be found."
      >
        <template #button>
          <AppButton variant="secondary-gray" size="md" @click="router.push('/procurement/invoices')">
            Open Supplier Invoices
            <template #icon-right><ExternalLink :size="14" /></template>
          </AppButton>
        </template>
      </BaseAlert>
    </section>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

.detail-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  padding: 0;
}

.detail-top-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.detail-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-card--flush {
  padding: 0;
  gap: 0;
  overflow: hidden;
}

.card-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 20px 24px 16px;
}

.card-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.card-note,
.collapsible-note {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-header {
  display: flex;
  align-items: flex-start;
  gap: 16px;
}

.hero-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  flex: 1;
}

.hero-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  line-height: 26px;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-supplier {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

.alert-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.meta-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 24px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.meta-grid--flat {
  padding-top: 0;
  border-top: none;
}

.drawer-meta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 20px;
}

.span-2 {
  grid-column: span 2;
}

.meta-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.meta-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.meta-value--brand {
  color: var(--alias-color-text-brand, #0b529c);
}

.collapsible-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.prose-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 14px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.prose-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 22px;
  color: var(--alias-color-text-secondary, #404040);
}

.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table thead th {
  height: 36px;
  padding: 0 16px;
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table tbody td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.erp-row {
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.erp-row:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
}

.th-lead,
.td-lead {
  padding-left: 24px !important;
}

.th-num,
.td-num {
  text-align: left !important;
}

.erp-table thead th:last-child,
.erp-table tbody td:last-child {
  padding-right: 24px;
}

.td-amount {
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040) !important;
}

.lead-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.inline-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-brand, #0b529c);
  cursor: pointer;
}

.inline-link:hover {
  text-decoration: underline;
}

.empty-table-cell {
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
  padding: 28px 16px !important;
  font-size: var(--qmt-font-size-sm, 13px);
}

/* Transparent-Canvas Activity Log (Figma 10679:31692) */
.activity-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 8px;
}

.activity-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.activity-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}

.activity-timeline {
  display: flex;
  flex-direction: column;
}

.activity-row {
  display: flex;
  align-items: stretch;
  gap: 14px;
}

.activity-track {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 12px;
  flex-shrink: 0;
  padding-top: 10px;
}

.activity-dot {
  width: 5px;
  height: 5px;
  border-radius: 999px;
  background-color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.activity-dot.is-current {
  background-color: var(--alias-color-icon-secondary, #404040);
}

.activity-line {
  width: 1px;
  flex: 1;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
  margin: 8px 0;
}

.activity-body {
  flex: 1;
  padding-bottom: 18px;
}

.activity-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-actor {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

.activity-date {
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-inline-btn {
  display: inline-flex;
  vertical-align: middle;
  margin-left: 10px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s ease;
}

.activity-row:hover .activity-inline-btn,
.activity-row:focus-within .activity-inline-btn {
  opacity: 1;
  pointer-events: auto;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 960px) {
  .meta-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .meta-grid,
  .drawer-meta-grid {
    grid-template-columns: 1fr;
  }
  .span-2 {
    grid-column: span 1;
  }
}
</style>
