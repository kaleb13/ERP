<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ExternalLink, MoreVertical, ArrowRight, CheckCircle2, Copy, RefreshCw, Ban } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getEntityLabel, formatMoney } from './purchaseRequisitionData';
import {
  quotationEvaluationScoresStore,
  awardRecommendationLinesStore,
  awardRecommendationsStore,
  quotationStatusOptions,
  sourcingActivityLogsStore,
  type QuotationStatus,
  getQuotationById,
  getQuotationLines,
  getRfqById,
  getRfqCriteria,
  getCriterionById,
  getSupplierForRfqSupplier,
  getSupplierLogoForRfqSupplier,
  getQuotationStatusLabel,
  getQuotationStatusColor,
  getIncotermLabel,
  getPaymentTermLabel,
  getBrandLabel,
  getCountryLabel
} from './sourcingData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { openStatusModal } = useStatusTransitionModal();

const qId = computed(() => Number(route.params.id));
const quotation = computed(() => getQuotationById(qId.value));
const qStatus = computed<QuotationStatus>(() => quotation.value?.quotation_status_lookup_value_id ?? 'received');

const openQuotationStatusTransition = () => {
  const q = quotation.value;
  if (!q) return;
  const reasonRequired = new Set(['non_responsive', 'rejected', 'superseded']);
  openStatusModal({
    entityType: 'Supplier Quotation',
    entityName: q.quotation_number,
    current: q.quotation_status_lookup_value_id,
    currentLabel: getQuotationStatusLabel(q.quotation_status_lookup_value_id),
    currentColor: getQuotationStatusColor(q.quotation_status_lookup_value_id),
    options: quotationStatusOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: opt.color,
      requiresReason: reasonRequired.has(opt.value),
      reasonLabel: `${opt.label} Reason`,
      reasonPlaceholder: `Explain why quotation ${q.quotation_number} is marked ${opt.label}...`
    })),
    onApply: (nextStatus, reason) => {
      const next = nextStatus as QuotationStatus;
      q.quotation_status_lookup_value_id = next;
      if (next === 'non_responsive') {
        q.non_responsive_reason = reason?.trim() || q.non_responsive_reason || '';
      } else if (next === 'rejected' && reason?.trim()) {
        q.notes = [q.notes, `Rejected: ${reason.trim()}`].filter(Boolean).join(' · ');
      } else if (['received', 'under_evaluation', 'shortlisted', 'negotiating'].includes(next)) {
        q.non_responsive_reason = '';
      }
      if (parentRfq.value) {
        sourcingActivityLogsStore.value.unshift({
          id: Date.now(),
          entityType: 'rfq',
          entityId: parentRfq.value.id,
          actor: 'Hanna Girma',
          action: `marked ${q.quotation_number} as ${getQuotationStatusLabel(next)}${reason ? ` — ${reason}` : '.'}`,
          timestamp: formatDisplayDate(new Date().toISOString().split('T')[0])
        });
      }
      toast.success(`${q.quotation_number} marked ${getQuotationStatusLabel(next)}.`);
    }
  });
};

const moveQuotationStatus = (next: QuotationStatus) => {
  const q = quotation.value;
  if (!q) return;
  q.quotation_status_lookup_value_id = next;
  toast.success(`${q.quotation_number} updated to ${getQuotationStatusLabel(next)}.`);
};

const openCreateAwardFromQuotation = () => {
  if (!quotation.value) return;
  router.push({
    path: '/procurement/awards/create',
    query: { rfqId: String(quotation.value.rfq_id), quotationId: String(quotation.value.id) }
  });
};

const topMoreMenu = computed<DropdownMenuItem[]>(() => {
  const q = quotation.value;
  if (!q) return [];
  const items: DropdownMenuItem[] = [
    {
      key: 'change_status',
      label: 'Change Status',
      icon: RefreshCw,
      onClick: openQuotationStatusTransition
    }
  ];
  if (!['superseded', 'awarded', 'rejected', 'expired'].includes(q.quotation_status_lookup_value_id)) {
    items.push({
      key: 'revise',
      label: 'Create Revised Offer',
      icon: ArrowRight,
      onClick: () =>
        router.push({
          path: '/procurement/quotations/create',
          query: { reviseFromId: String(q.id) }
        })
    });
  }
  if (q.quotation_status_lookup_value_id !== 'non_responsive') {
    items.push({
      key: 'non_responsive',
      label: 'Mark Non-Responsive',
      icon: Ban,
      destructive: true,
      onClick: openQuotationStatusTransition
    });
  }
  items.push({ key: 'div', divider: true });
  items.push({
    key: 'copy',
    label: 'Copy Quotation Number',
    icon: Copy,
    onClick: () => {
      navigator.clipboard?.writeText(q.quotation_number);
      toast.info(`Copied ${q.quotation_number}.`);
    }
  });
  return items;
});
const parentRfq = computed(() => (quotation.value ? getRfqById(quotation.value.rfq_id) : null));
const lines = computed(() => getQuotationLines(qId.value));

const scores = computed(() =>
  quotationEvaluationScoresStore.value.filter((s) => s.supplier_quotation_id === qId.value)
);

const linkedAward = computed(() => {
  const lineIds = new Set(lines.value.map((l) => l.id));
  const awLine = awardRecommendationLinesStore.value.find((al) => lineIds.has(al.supplier_quotation_line_id));
  return awLine
    ? awardRecommendationsStore.value.find((a) => a.id === awLine.award_recommendation_id) ?? null
    : null;
});

const getCriterionLabel = (recId: number) => {
  if (!parentRfq.value) return `Criterion #${recId}`;
  const rec = getRfqCriteria(parentRfq.value.id).find((c) => c.id === recId);
  const master = rec ? getCriterionById(rec.evaluation_criterion_id) : null;
  return master ? `${master.code} — ${master.name}` : `Criterion #${recId}`;
};

const stripHtml = (val: string | null | undefined) =>
  (val || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Quotations', to: '/procurement/quotations' },
  { label: quotation.value ? quotation.value.quotation_number : 'Quotation Detail' }
]);
</script>

<template>
  <div class="quotation-detail-page">
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="quotation" #badge>
          <BaseBadge
            :color="getQuotationStatusColor(quotation.quotation_status_lookup_value_id)"
            size="sm"
            clickable
            title="Click to update quotation status"
            @click="openQuotationStatusTransition"
          >
            {{ getQuotationStatusLabel(quotation.quotation_status_lookup_value_id) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="quotation" class="top-bar-actions">
        <BaseDropdownMenu :items="topMoreMenu" minWidth="210px">
          <template #trigger="{ isOpen, toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              :active="isOpen"
              title="More Quotation Actions"
              @click.stop="toggle"
            >
              <MoreVertical :size="18" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <AppButton
          v-if="qStatus === 'received'"
          variant="primary"
          size="md"
          @click="moveQuotationStatus('under_evaluation')"
        >
          <template #icon-left><ArrowRight :size="14" /></template>
          Submit
        </AppButton>
        <AppButton
          v-else-if="qStatus === 'under_evaluation'"
          variant="primary"
          size="md"
          @click="moveQuotationStatus('shortlisted')"
        >
          <template #icon-left><CheckCircle2 :size="14" /></template>
          Submit
        </AppButton>
        <AppButton
          v-else-if="['shortlisted', 'negotiating'].includes(qStatus) && !linkedAward"
          variant="primary"
          size="md"
          @click="openCreateAwardFromQuotation"
        >
          <template #icon-left><ExternalLink :size="14" /></template>
          Create Recommendation
        </AppButton>
      </div>
    </div>

    <div v-if="!quotation" class="detail-card empty-detail-card">
      <p class="empty-title">Supplier quotation not found</p>
      <p class="empty-sub">The requested quotation does not exist in the current store.</p>
    </div>

    <template v-else>
      <!-- Card 1: Compact Hero Card -->
      <div class="detail-card hero-card">
        <div class="hero-identity-row">
          <BaseAvatar
            :src="getSupplierLogoForRfqSupplier(quotation.rfq_supplier_id)"
            :name="getSupplierForRfqSupplier(quotation.rfq_supplier_id)"
            size="lg"
            status="company"
            :bordered="true"
            :placeholder="!getSupplierLogoForRfqSupplier(quotation.rfq_supplier_id)"
          />
          <div class="hero-identity">
            <div class="hero-title-row">
              <h2 class="hero-title">{{ quotation.quotation_number }} — {{ getSupplierForRfqSupplier(quotation.rfq_supplier_id) }}</h2>
              <BaseBadge v-if="quotation.is_alternative_offer" color="purple" size="sm">Alternative Offer</BaseBadge>
            </div>
            <span class="hero-meta">
              Ref: {{ quotation.supplier_reference || '—' }}
              <template v-if="parentRfq"> · {{ parentRfq.rfq_number }}</template>
              · Rev {{ quotation.revision_number }} · {{ quotation.currency_id }}
            </span>
          </div>
        </div>

        <div class="hero-right">
          <div class="hero-meta-grid">
            <div class="meta-pair">
              <span class="meta-label">Quoted On</span>
              <span class="meta-value">{{ formatDisplayDate(quotation.quoted_at) }}</span>
            </div>
            <div class="meta-pair">
              <span class="meta-label">Valid Until</span>
              <span class="meta-value">{{ formatDisplayDate(quotation.valid_until) }}</span>
            </div>
            <div class="meta-pair">
              <span class="meta-label">Grand Total</span>
              <span class="meta-value meta-value-accent"><MoneyValue :value="formatMoney(quotation.grand_total, quotation.currency_id)" /></span>
            </div>
          </div>
        </div>
      </div>

      <!-- Priority #1: Quoted Lines Table -->
      <div class="detail-card table-card">
        <div class="table-card-header">
          <div class="card-heading">
            <h3 class="card-title">Quoted Lines ({{ lines.length }})</h3>
            <p class="card-subtitle">Line-level unit prices, brand/origin offered, and technical specification compliance.</p>
          </div>
        </div>

        <!-- Nested Status Alerts (Inside Quoted Lines card — never floating on canvas) -->
        <div
          v-if="quotation.non_responsive_reason || quotation.quotation_status_lookup_value_id === 'superseded' || linkedAward"
          class="lines-alert-pad alert-stack"
        >
          <BaseAlert
            v-if="quotation.non_responsive_reason"
            type="subtle"
            status="error"
            title="Marked Non-Responsive"
            :description="quotation.non_responsive_reason"
          />

          <BaseAlert
            v-if="quotation.quotation_status_lookup_value_id === 'superseded'"
            type="subtle"
            status="warning"
            title="Superseded Quotation Revision"
            description="This revision has been replaced by a newer revised quotation and is excluded from final award evaluation."
          />

          <BaseAlert
            v-if="linkedAward"
            type="subtle"
            status="success"
            title="Selected in Award Recommendation"
            :description="`Lines from this quotation are included in ${linkedAward.recommendation_number}.`"
          >
            <template #button>
              <AppButton
                variant="secondary-gray"
                size="md"
                @click="router.push(`/procurement/awards/${linkedAward.id}`)"
              >
                Open {{ linkedAward.recommendation_number }}
                <template #icon-right><ExternalLink :size="14" /></template>
              </AppButton>
            </template>
          </BaseAlert>
        </div>
        <div class="table-scroll-x">
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-seq">No.</th>
                <th>Item</th>
                <th>Brand / Origin</th>
                <th class="th-right">Qty</th>
                <th class="th-right">Unit Price</th>
                <th class="th-right">Total</th>
                <th>Compliance</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="lines.length === 0">
                <td colspan="7" class="empty-cell">No quoted line items recorded.</td>
              </tr>
              <tr v-for="l in lines" :key="l.id" class="erp-row">
                <td class="td-seq">{{ l.line_number }}</td>
                <td>
                  <div class="cell-stack">
                    <span class="cell-primary">{{ stripHtml(l.description) }}</span>
                    <span class="cell-sub">
                      Code: {{ l.supplier_item_code || '—' }}
                      <template v-if="stripHtml(l.deviation_note)"> · Deviation: {{ stripHtml(l.deviation_note) }}</template>
                    </span>
                  </div>
                </td>
                <td>
                  <span class="cell-muted">{{ getBrandLabel(l.brand_offered_id) }} · {{ getCountryLabel(l.country_of_origin_id) }}</span>
                </td>
                <td class="td-right"><span class="numeric-cell">{{ l.quoted_quantity }} {{ l.measurement_id || '' }}</span></td>
                <td class="td-right"><span class="numeric-cell"><MoneyValue :value="formatMoney(l.unit_price, quotation.currency_id)" /></span></td>
                <td class="td-right"><span class="numeric-cell"><MoneyValue :value="formatMoney(l.line_total, quotation.currency_id)" /></span></td>
                <td>
                  <BaseBadge
                    :color="l.meets_specification === true ? 'success' : l.meets_specification === false ? 'error' : 'gray'"
                    size="sm"
                  >
                    {{ l.meets_specification === true ? 'Yes' : l.meets_specification === false ? 'No' : 'Pending' }}
                  </BaseBadge>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Priority #2: Panel Evaluation Score Breakdown (Collapsed by default) -->
      <BaseCollapsible
        :title="`Evaluation Panel Scores (${scores.length})`"
        :default-open="false"
        :flush="true"
        radius="lg"
      >
        <div class="table-scroll-x">
          <table class="erp-table">
            <thead>
              <tr>
                <th>Criterion</th>
                <th>Evaluator</th>
                <th class="th-right">Raw Score</th>
                <th>Pass / Fail</th>
                <th>Remark</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="scores.length === 0">
                <td colspan="5" class="empty-cell">No evaluation panel scores recorded for this quotation yet.</td>
              </tr>
              <tr v-for="sc in scores" :key="sc.id" class="erp-row">
                <td><span class="cell-primary">{{ getCriterionLabel(sc.rfq_evaluation_criterion_id) }}</span></td>
                <td><span class="cell-muted">{{ sc.scored_by }}</span></td>
                <td class="td-right"><span class="numeric-cell">{{ sc.raw_score }}</span></td>
                <td>
                  <BaseBadge :color="sc.is_pass === false ? 'error' : 'success'" size="sm">
                    {{ sc.is_pass === false ? 'Fail' : 'Pass' }}
                  </BaseBadge>
                </td>
                <td><span class="cell-muted">{{ sc.remark || '—' }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </BaseCollapsible>

      <!-- Secondary (Collapsed): Commercial Summary -->
      <BaseCollapsible title="Commercial Summary" :default-open="false" radius="lg">
        <div class="detail-grid-3">
          <div class="detail-field">
            <span class="detail-label">Parent RFQ / Tender</span>
            <button
              v-if="parentRfq"
              type="button"
              class="detail-link-btn"
              @click="router.push(`/procurement/rfqs/${parentRfq.id}`)"
            >
              {{ parentRfq.rfq_number }} — {{ parentRfq.title }}
            </button>
            <span v-else class="detail-value">—</span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Evaluated Landed Total (ETB)</span>
            <span class="detail-value detail-value-accent">
              <MoneyValue :value="quotation.evaluated_total !== null ? formatMoney(quotation.evaluated_total, 'ETB') : '—'" />
            </span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Evaluation Score &amp; Rank</span>
            <span class="detail-value">
              {{ quotation.total_score !== null ? `${quotation.total_score.toFixed(1)} pts (Rank #${quotation.rank ?? '—'})` : 'Pending Evaluation' }}
            </span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Subtotal / Discount / Tax</span>
            <span class="detail-value">
              <MoneyValue :value="formatMoney(quotation.subtotal, quotation.currency_id)" /> /
              -<MoneyValue :value="formatMoney(quotation.discount_total, quotation.currency_id)" /> /
              +<MoneyValue :value="formatMoney(quotation.tax_total, quotation.currency_id)" />
            </span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Freight &amp; Other Charges</span>
            <span class="detail-value">
              <MoneyValue :value="formatMoney(quotation.freight_amount, quotation.currency_id)" /> ·
              Other: <MoneyValue :value="formatMoney(quotation.other_charges, quotation.currency_id)" />
            </span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Incoterm</span>
            <span class="detail-value">{{ getIncotermLabel(quotation.incoterm_lookup_value_id) }}</span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Payment Term</span>
            <span class="detail-value">{{ getPaymentTermLabel(quotation.payment_term_id) }}</span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Committed Lead Time</span>
            <span class="detail-value">{{ quotation.lead_time_days !== null ? `${quotation.lead_time_days} days` : '—' }}</span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Ports &amp; Carrier</span>
            <span class="detail-value">
              <template v-if="quotation.port_of_loading || quotation.port_of_discharge">
                {{ quotation.port_of_loading || '—' }} → {{ quotation.port_of_discharge || '—' }}
                <template v-if="quotation.carrier_name"> ({{ quotation.carrier_name }})</template>
              </template>
              <template v-else>Domestic Delivery</template>
            </span>
          </div>
          <div class="detail-field">
            <span class="detail-label">Entity</span>
            <span class="detail-value">{{ getEntityLabel(quotation.entity_id) }}</span>
          </div>
        </div>
      </BaseCollapsible>

      <!-- Secondary (Collapsed): Terms -->
      <BaseCollapsible title="Terms" :default-open="false" radius="lg">
        <div class="terms-notes-stack">
          <p v-if="stripHtml(quotation.delivery_terms)" class="detail-notes-sub">
            <strong>Delivery Terms:</strong> {{ stripHtml(quotation.delivery_terms) }}
          </p>
          <p v-if="stripHtml(quotation.payment_terms_text)" class="detail-notes-sub">
            <strong>Payment Terms:</strong> {{ stripHtml(quotation.payment_terms_text) }}
          </p>
          <p v-if="stripHtml(quotation.warranty_terms)" class="detail-notes-sub">
            <strong>Warranty Terms:</strong> {{ stripHtml(quotation.warranty_terms) }}
          </p>
          <p class="detail-notes-sub">
            <strong>Buyer Notes:</strong> {{ stripHtml(quotation.notes) || 'No buyer notes documented.' }}
          </p>
        </div>
      </BaseCollapsible>
    </template>
  </div>
</template>

<style scoped>
.quotation-detail-page {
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
  flex-wrap: wrap;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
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

.hero-card {
  padding: 16px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.hero-identity {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hero-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.hero-identity-row {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.terms-notes-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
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
  align-items: center;
  gap: 24px;
}

.meta-pair {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.meta-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.meta-value-accent,
.detail-value-accent {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.blueprint-card {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.card-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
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
  gap: 18px 24px;
}

.detail-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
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

.alert-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.table-card-header {
  padding: 18px 24px 12px;
}

.lines-alert-pad {
  padding: 0 24px 14px;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  padding: 12px 16px;
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table td {
  padding: 14px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.erp-row:last-child td {
  border-bottom: none;
}

.th-seq,
.td-seq {
  width: 48px;
  text-align: center;
  color: var(--alias-color-text-secondary, #404040);
}

.th-right,
.td-right {
  text-align: left;
}

.cell-stack {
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

.cell-muted {
  color: var(--alias-color-text-secondary, #404040);
}

.numeric-cell {
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-cell {
  padding: 28px 24px;
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 13px);
}

.card-accordion-header {
  padding: 18px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.card-accordion-header.is-collapsed {
  border-bottom: none;
}

.card-accordion-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.header-chevron {
  color: var(--alias-color-text-tertiary, #737373);
}

.card-accordion-body {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.detail-notes-sub {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.6;
  color: var(--alias-color-text-secondary, #404040);
}

@media (max-width: 960px) {
  .detail-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .detail-grid-3 {
    grid-template-columns: 1fr;
  }

  .card-accordion-header,
  .card-accordion-body {
    padding: 14px 16px;
  }
}
</style>
