<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  MoreVertical, RotateCcw, Ban, CheckCircle2, Send, XCircle, ShoppingCart
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import {
  demandConsolidationsStore,
  type ResolvedConsolidationLine,
  getResolvedConsolidationLines,
  getConsolidationEstimatedTotal,
  getBasisLabel,
  getConsolidationStatusLabel,
  getConsolidationStatusColor
} from './demandConsolidationData';
import { getEntityLabel, getUnitLabel, getCategoryLabel, formatMoney } from './purchaseRequisitionData';
import { rfqsStore } from './sourcingData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const dcId = computed(() => Number(route.params.id));
const worksheet = computed(() =>
  demandConsolidationsStore.value.find((w) => w.id === dcId.value)
);
const resolvedLines = computed(() => getResolvedConsolidationLines(dcId.value));
const activeLinesCount = computed(() => resolvedLines.value.filter((r) => !r.line.excluded_at).length);
const excludedLinesCount = computed(() => resolvedLines.value.filter((r) => !!r.line.excluded_at).length);
const combinedTotal = computed(() => getConsolidationEstimatedTotal(dcId.value));
const linkedRfq = computed(() => {
  if (!worksheet.value) return null;
  return (
    rfqsStore.value.find(
      (r) =>
        r.demand_consolidation_id === worksheet.value!.id ||
        (worksheet.value!.converted_rfq_number && r.rfq_number === worksheet.value!.converted_rfq_number)
    ) ?? null
  );
});


const stripHtml = (val: string | null | undefined) =>
  (val || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Demand Consolidation', to: '/procurement/demand-consolidation' },
  { label: worksheet.value ? worksheet.value.code : 'Worksheet Detail' }
]);

// ─── Line Exclusion Modal ────────────────────────────────────────────────────
const showExcludeModal = ref(false);
const excludingItem = ref<ResolvedConsolidationLine | null>(null);
const exclusionReasonInput = ref('');

const openExcludeModal = (item: ResolvedConsolidationLine) => {
  excludingItem.value = item;
  exclusionReasonInput.value = item.line.exclusion_reason || '';
  showExcludeModal.value = true;
};

const confirmExcludeLine = () => {
  if (!excludingItem.value) return;
  if (!exclusionReasonInput.value.trim()) {
    toast.error('Please enter a reason for excluding this line.');
    return;
  }
  const now = new Date();
  excludingItem.value.line.excluded_at = `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 5)}`;
  excludingItem.value.line.exclusion_reason = exclusionReasonInput.value.trim();
  showExcludeModal.value = false;
  toast.info(`Excluded ${excludingItem.value.requisition_number} line — open quantity returned for sourcing.`);
};

const restoreLine = (item: ResolvedConsolidationLine) => {
  item.line.excluded_at = null;
  item.line.exclusion_reason = '';
  toast.success(`Restored ${item.requisition_number} line to worksheet.`);
};

const getLineActions = (item: ResolvedConsolidationLine): DropdownMenuItem[] =>
  item.line.excluded_at
    ? [
        {
          key: 'restore',
          label: 'Restore',
          icon: RotateCcw,
          onClick: () => restoreLine(item)
        }
      ]
    : [
        {
          key: 'exclude',
          label: 'Exclude',
          icon: Ban,
          destructive: true,
          onClick: () => openExcludeModal(item)
        }
      ];

const confirmWorksheet = () => {
  if (!worksheet.value) return;
  worksheet.value.consolidation_status_lookup_value_id = 'confirmed';
  toast.success(`${worksheet.value.code} confirmed and ready for RFQ or PO conversion.`);
};

const convertToPo = () => {
  if (!worksheet.value) return;
  if (worksheet.value.consolidation_status_lookup_value_id !== 'confirmed') {
    toast.error('Confirm the consolidation worksheet before converting it to a PO.');
    return;
  }
  if (activeLinesCount.value === 0) {
    toast.error('Include at least one active requisition line before converting to a PO.');
    return;
  }
  const poNumber = `PO-2026-${String(worksheet.value.id).slice(-3).padStart(4, '0')}`;
  worksheet.value.converted_po_number = poNumber;
  worksheet.value.consolidation_status_lookup_value_id = 'converted';
  toast.success(`${worksheet.value.code} converted to Purchase Order ${poNumber}.`);
};

const convertToRfq = () => {
  if (!worksheet.value) return;
  if (worksheet.value.consolidation_status_lookup_value_id !== 'confirmed') {
    toast.error('Confirm the consolidation worksheet before converting it to an RFQ.');
    return;
  }
  if (activeLinesCount.value === 0) {
    toast.error('Include at least one active requisition line before converting to an RFQ.');
    return;
  }
  router.push({
    path: '/procurement/rfqs/create',
    query: { consolidationId: String(worksheet.value.id) }
  });
};

const cancelWorksheet = () => {
  if (!worksheet.value) return;
  const now = new Date();
  const timestamp = `${now.toISOString().split('T')[0]} ${now.toTimeString().slice(0, 5)}`;
  worksheet.value.consolidation_status_lookup_value_id = 'cancelled';
  resolvedLines.value.forEach((r) => {
    if (!r.line.excluded_at) {
      r.line.excluded_at = timestamp;
      r.line.exclusion_reason = 'Worksheet cancelled — quantity returned to sourcing pool.';
    }
  });
  toast.warning(`${worksheet.value.code} cancelled; all included lines were released.`);
};
const worksheetMoreMenu = computed<DropdownMenuItem[]>(() => [
  {
    key: 'cancel-worksheet',
    label: 'Cancel Worksheet',
    icon: XCircle,
    destructive: true,
    onClick: cancelWorksheet
  }
]);
</script>

<template>
  <div class="dc-detail-page">
    <!-- Top Bar directly on transparent canvas (Breadcrumb + Operational Lifecycle Actions) -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="worksheet" #badge>
          <BaseBadge :color="getConsolidationStatusColor(worksheet.consolidation_status_lookup_value_id)" size="sm">
            {{ getConsolidationStatusLabel(worksheet.consolidation_status_lookup_value_id) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div
        v-if="worksheet && ['draft', 'confirmed'].includes(worksheet.consolidation_status_lookup_value_id)"
        class="top-bar-actions"
      >
        <BaseDropdownMenu :items="worksheetMoreMenu" minWidth="195px">
          <template #trigger="{ isOpen, toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              :active="isOpen"
              title="Worksheet Actions"
              @click.stop="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <AppButton
          v-if="worksheet.consolidation_status_lookup_value_id === 'draft'"
          variant="primary"
          size="md"
          @click="confirmWorksheet"
        >
          <template #icon-left><CheckCircle2 :size="15" /></template>
          Submit
        </AppButton>
        <template v-else-if="worksheet.consolidation_status_lookup_value_id === 'confirmed'">
          <AppButton
            variant="secondary-gray"
            size="md"
            @click="convertToPo"
          >
            <template #icon-left><ShoppingCart :size="15" /></template>
            Convert to PO
          </AppButton>
          <AppButton
            variant="primary"
            size="md"
            @click="convertToRfq"
          >
            <template #icon-left><Send :size="15" /></template>
            Convert to RFQ
          </AppButton>
        </template>
      </div>
    </div>

    <div v-if="!worksheet" class="detail-card empty-detail-card">
      <p class="empty-title">Consolidation worksheet not found</p>
      <p class="empty-sub">The requested demand consolidation does not exist in the current store.</p>
    </div>

    <template v-else>
      <!-- Card 1: Hero Card -->
      <div class="detail-card hero-card">
        <div class="hero-left">
          <div class="hero-identity">
            <h2 class="hero-title">{{ worksheet.name }}</h2>
            <span class="hero-code">
              {{ worksheet.code }} • {{ getBasisLabel(worksheet.basis_lookup_value_id) }}
            </span>
            <span class="hero-meta">
              {{ getEntityLabel(worksheet.entity_id) }} · {{ getUnitLabel(worksheet.procurement_unit_id) }}
            </span>
          </div>
        </div>

        <div class="hero-right">
          <div class="hero-meta-grid">
            <div class="meta-pair">
              <span class="meta-label">Required Window</span>
              <span class="meta-value">{{ formatDisplayDateRange(worksheet.window_from, worksheet.window_to) }}</span>
            </div>
            <div class="meta-pair">
              <span class="meta-label">Active Lines</span>
              <span class="meta-value">{{ activeLinesCount }}</span>
            </div>
            <div class="meta-pair">
              <span class="meta-label">Combined Estimate</span>
              <span class="meta-value meta-value-accent">
                <MoneyValue :value="formatMoney(combinedTotal, worksheet.currency_id)" />
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Priority #1: Consolidated Lines Table Card -->
      <div class="detail-card table-card">
        <div class="table-card-header">
          <div class="card-heading">
            <h3 class="card-title">Consolidated Lines ({{ resolvedLines.length }})</h3>
            <p class="card-subtitle">
              Excluding a line records an exclusion timestamp and immediately releases its open quantity for another worksheet or RFQ.
            </p>
          </div>
        </div>

        <div class="table-scroll-x">
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-seq">No.</th>
                <th>Item</th>
                <th>Department</th>
                <th>Required</th>
                <th class="th-right">Qty</th>
                <th class="th-right">Estimate</th>
                <th>Status</th>
                <th class="th-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="resolvedLines.length === 0">
                <td colspan="8" class="empty-lines-cell">No requisition lines gathered in this worksheet.</td>
              </tr>
              <tr
                v-for="(item, idx) in resolvedLines"
                :key="item.line.id"
                class="erp-row"
                :class="{ 'row-excluded': !!item.line.excluded_at }"
              >
                <td class="td-seq">{{ idx + 1 }}</td>
                <td>
                  <div class="cell-stack">
                    <span class="cell-primary">{{ item.item_description }}</span>
                    <span class="cell-sub">{{ item.requisition_number }}</span>
                    <span v-if="item.line.excluded_at && item.line.exclusion_reason" class="exclusion-note">
                      Excluded: {{ item.line.exclusion_reason }}
                    </span>
                  </div>
                </td>
                <td><span class="cell-muted">{{ item.department_name }}</span></td>
                <td>
                  <span class="cell-muted">
                    {{ item.required_date ? formatDisplayDate(item.required_date) : '—' }}
                  </span>
                </td>
                <td class="td-right">
                  <span class="numeric-cell">{{ item.line.consolidated_quantity }} {{ item.uom }}</span>
                </td>
                <td class="td-right">
                  <span class="numeric-cell">
                    <MoneyValue :value="formatMoney(item.estimated_amount, worksheet.currency_id)" />
                  </span>
                </td>
                <td>
                  <BaseBadge :color="item.line.excluded_at ? 'gray' : 'success'" size="sm">
                    {{ item.line.excluded_at ? 'Excluded' : 'Included' }}
                  </BaseBadge>
                </td>
                <td class="td-actions">
                  <BaseDropdownMenu :items="getLineActions(item)" minWidth="188px">
                    <template #trigger="{ toggle }">
                      <button
                        type="button"
                        class="btn-action-dots"
                        title="Line Actions"
                        @click.stop="toggle"
                      >
                        <MoreVertical :size="18" />
                      </button>
                    </template>
                  </BaseDropdownMenu>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Secondary (Collapsed): Worksheet Parameters -->
      <BaseCollapsible title="Worksheet Parameters" :default-open="false" radius="lg">
        <div class="detail-grid-3">
          <div class="detail-field">
            <span class="detail-label">Consolidation Basis</span>
            <span class="detail-value">{{ getBasisLabel(worksheet.basis_lookup_value_id) }}</span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Procurement Unit</span>
            <span class="detail-value">{{ getUnitLabel(worksheet.procurement_unit_id) }}</span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Category Scope</span>
            <span class="detail-value">
              {{ worksheet.procurement_category_id ? getCategoryLabel(worksheet.procurement_category_id) : 'Any Category' }}
            </span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Entity</span>
            <span class="detail-value">{{ getEntityLabel(worksheet.entity_id) }}</span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Currency</span>
            <span class="detail-value">{{ worksheet.currency_id }}</span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Sourcing Reference</span>
            <button
              v-if="linkedRfq"
              type="button"
              class="detail-link-btn"
              @click="router.push(`/procurement/rfqs/${linkedRfq.id}`)"
            >
              {{ linkedRfq.rfq_number }} — {{ linkedRfq.title }}
            </button>
            <span v-else-if="worksheet.converted_po_number" class="detail-value">
              {{ worksheet.converted_po_number }} (Purchase Order)
            </span>
            <span v-else class="detail-value">{{ worksheet.converted_rfq_number || 'Pending' }}</span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Active Gathered Lines</span>
            <span class="detail-value">{{ activeLinesCount }}</span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Excluded Lines</span>
            <span class="detail-value">{{ excludedLinesCount }}</span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Combined Estimate</span>
            <span class="detail-value detail-value-accent">
              <MoneyValue :value="formatMoney(combinedTotal, worksheet.currency_id)" />
            </span>
          </div>
        </div>
      </BaseCollapsible>

      <!-- Secondary (Collapsed): Buyer Notes -->
      <BaseCollapsible title="Buyer Notes" :default-open="false" radius="lg">
        <p class="detail-description">{{ stripHtml(worksheet.notes) || 'No buyer notes documented.' }}</p>
      </BaseCollapsible>
    </template>

    <QuickCreateModal
      v-model:show="showExcludeModal"
      title="Exclude Consolidation Line"
      save-label="Save"
      :show-expand-button="false"
      @save="confirmExcludeLine"
    >
      <FormTextarea
        v-model="exclusionReasonInput"
        label="Exclusion Reason"
        :rows="3"
        required
      />
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.dc-detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  overflow: hidden;
}

.empty-detail-card {
  padding: 48px 24px;
  text-align: center;
}

.empty-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-sub {
  margin: 6px 0 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Hero Card */
.hero-card {
  padding: 16px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.hero-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.hero-identity {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-code,
.hero-meta {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 12px;
}

.hero-badges {
  display: flex;
  align-items: center;
  gap: 8px;
}

.hero-meta-grid {
  display: flex;
  gap: 24px;
}

.meta-pair {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.meta-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.meta-value-accent {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
}

.detail-link-btn {
  border: none;
  background: transparent;
  padding: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
  cursor: pointer;
  text-align: left;
}

.detail-link-btn:hover {
  text-decoration: underline;
}

/* Blueprint Card */
.blueprint-card {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.card-heading {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.card-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.card-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px 24px;
}

.detail-field {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.detail-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.detail-value-accent {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
}

/* Table Card */
.table-card {
  display: flex;
  flex-direction: column;
}

.table-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px 12px;
  flex-wrap: wrap;
}

.detail-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
  flex-wrap: wrap;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.card-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table thead th {
  height: 44px;
  padding: 0 16px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  text-align: left;
  white-space: nowrap;
}

.erp-table thead th.th-seq {
  padding-left: 24px;
  width: 64px;
}

.erp-table thead th.th-right {
  text-align: left;
}

.erp-table thead th.th-actions {
  text-align: center;
  padding-right: 24px;
  width: 80px;
}

.erp-row {
  height: 64px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-row:last-child {
  border-bottom: none;
}

.row-excluded {
  opacity: 0.65;
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-table tbody td {
  padding: 12px 16px;
  vertical-align: middle;
}

.erp-table tbody td.td-seq {
  padding-left: 24px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.erp-table tbody td.td-right {
  text-align: left;
}

.erp-table tbody td.td-actions {
  text-align: center;
  padding-right: 24px;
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

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.exclusion-note {
  margin-top: 2px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-icon-error, #e7000b);
}

.cell-muted {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.numeric-cell {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none !important;
  box-shadow: none !important;
  -webkit-tap-highlight-color: transparent !important;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.empty-lines-cell {
  padding: 36px 24px !important;
  text-align: center;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Accordion Card */
.accordion-card {
  overflow: hidden;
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
}

.detail-description {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.6;
  color: var(--alias-color-text-secondary, #404040);
}

@media (max-width: 1024px) {
  .detail-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .detail-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
