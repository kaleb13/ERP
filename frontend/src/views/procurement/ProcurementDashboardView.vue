<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import {
  Bell, Calendar, ChevronDown, MoreVertical, Filter, Copy, Download, RotateCcw, ExternalLink,
  Banknote, FileSearch, Clock, ShieldCheck
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseModal from '../../components/common/overlays/BaseModal.vue';
import BaseTabs from '../../components/common/navigation/BaseTabs.vue';
import InsightsCarouselCard, { type DashboardInsightItem } from '../../components/common/ui/InsightsCarouselCard.vue';
import RfqSpotlightBanner, { type RfqSpotlightItem } from '../../components/procurement/RfqSpotlightBanner.vue';
import { LineChart, type LineChartSeries } from '../../components/common/charts';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';

import { procurementPlansStore } from './procurementPlanData';
import { employeeProfiles, purchaseRequisitionsStore } from './purchaseRequisitionData';
import {
  rfqsStore,
  rfqLinesStore,
  rfqSuppliersStore,
  awardRecommendationsStore as sourcingAwardsStore
} from './sourcingData';
import { purchaseOrdersStore } from './purchaseOrderData';
import { goodsReceiptsStore } from './goodsReceiptData';
import {
  supplierInvoicesStore,
  invoiceMatchesStore,
  matchExceptionsStore,
  apHandoversStore
} from './invoiceMatchingData';
import { suppliersStore } from './supplierData';
import { supplierRegistrationsStore } from './supplierRegistrationData';
import { policyExceptionsStore } from './policyExceptionData';
import { supplierImprovementActionsStore } from './supplierPerformanceData';

const router = useRouter();
const { toast } = useToast();

// ─── Scope, Horizon & Hover Controls ─────────────────────────────────────────

type HorizonKey = 'fy' | 'quarter' | 'month';
type StatusBucketKey = 'approved' | 'issued' | 'pending' | 'draft' | 'attention';
type AttentionBucket = 'all' | 'approvals' | 'sourcing' | 'matching' | 'compliance';
type ActivityCategory = 'all' | 'orders' | 'sourcing' | 'invoicing';

const selectedEntity = ref<string>('all');
const selectedHorizon = ref<HorizonKey>('fy');
const selectedCategoryFilter = ref<string>('all');
const spendSort = ref<'default' | 'desc' | 'asc'>('default');
const activityFilter = ref<ActivityCategory>('all');

const hoveredBar = ref<number | null>(null);
const selectedFlowSeries = ref<'all' | 'Orders' | 'Invoices' | 'Receipts'>('all');
const showAllAlertsModal = ref(false);
const alertsModalTab = ref<AttentionBucket>('all');

const horizonLabels: Record<HorizonKey, string> = {
  fy: 'FY 2026/27',
  quarter: 'This Quarter',
  month: 'This Month'
};

const horizonFactor = computed(() => {
  if (selectedHorizon.value === 'quarter') return 0.42;
  if (selectedHorizon.value === 'month') return 0.16;
  return 1;
});

const entityChoices = computed<string[]>(() => {
  const names = new Set<string>();
  for (const plan of procurementPlansStore.value) {
    if (plan.entity_name) names.add(plan.entity_name);
  }
  for (const po of purchaseOrdersStore.value) {
    if (po.entity_name) names.add(po.entity_name);
  }
  for (const sup of suppliersStore.value) {
    if (sup.entity_name) names.add(sup.entity_name);
  }
  return Array.from(names);
});

const selectedEntityLabel = computed(() =>
  selectedEntity.value === 'all' ? 'All Entities' : selectedEntity.value
);

function matchesEntityName(entityName?: string | null): boolean {
  if (selectedEntity.value === 'all') return true;
  if (!entityName) return true;
  return entityName.toLowerCase() === selectedEntity.value.toLowerCase();
}

function toEtb(amount: number, currencyCode?: string, exchangeRate?: number | null): number {
  const clean = Number(amount) || 0;
  if (!currencyCode || currencyCode === 'ETB') return clean;
  if (exchangeRate && exchangeRate > 0) return clean * exchangeRate;
  if (currencyCode === 'USD') return clean * 124;
  if (currencyCode === 'EUR') return clean * 134;
  return clean;
}

function formatCompactETB(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) return `ETB ${(amount / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `ETB ${(amount / 1_000).toFixed(1)}K`;
  return `ETB ${Math.round(amount).toLocaleString('en-US')}`;
}

function formatETB(n: number): string {
  return 'ETB ' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ─── Scoped Live Collections ─────────────────────────────────────────────────

const activeOrders = computed(() =>
  purchaseOrdersStore.value.filter(
    (po) =>
      po.state === 'active' &&
      po.status !== 'cancelled' &&
      matchesEntityName(po.entity_name)
  )
);

const activeRequisitions = computed(() =>
  purchaseRequisitionsStore.value.filter(
    (pr) => pr.state === 'active' && pr.requisition_status_lookup_value_id !== 'cancelled'
  )
);

const activeRfqs = computed(() =>
  rfqsStore.value.filter(
    (r) => r.state === 'active' && r.rfq_status_lookup_value_id !== 'cancelled'
  )
);

// ─── Below-KPI Spotlight: Approved / Live RFQs (dismissible via ×) ───────────

const DISMISSED_RFQS_STORAGE_KEY = 'haleta-dismissed-rfq-spotlights-v1';

const loadDismissedRfqIds = (): number[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DISMISSED_RFQS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'number') : [];
  } catch {
    return [];
  }
};

const dismissedRfqIds = ref<number[]>(loadDismissedRfqIds());

const BUYER_DIRECTORY: Record<string, string> = {
  'EMP-88': 'Hanna Girma',
  'EMP-90': 'Amanuel Tesfaye',
  'EMP-92': 'Marta Tadesse',
  'EMP-97': 'Tigist Hailu'
};

const USER_AVATAR_BY_NAME: Record<string, string> = {
  ...Object.fromEntries(employeeProfiles.map((p) => [p.label.toLowerCase(), p.avatar])),
  'marta tadesse': 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=160&h=160&fit=crop&crop=faces',
  'amanuel tesfaye': 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=160&h=160&fit=crop&crop=faces',
  'tigist hailu': 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=160&h=160&fit=crop&crop=faces'
};

const resolveCreatorAvatar = (name: string, empId: string): string | undefined => {
  const byName = USER_AVATAR_BY_NAME[(name || '').trim().toLowerCase()];
  if (byName) return byName;
  return employeeProfiles.find((p) => p.value === empId)?.avatar;
};

const RFQ_STAGE_META: Record<
  string,
  { eyebrow: string; label: string; step: number; pct: number }
> = {
  approved: { eyebrow: 'Approved RFQ', label: 'Approved', step: 1, pct: 20 },
  issued: { eyebrow: 'Issued RFQ', label: 'Issued', step: 2, pct: 40 },
  open: { eyebrow: 'Open RFQ', label: 'Bidding Open', step: 3, pct: 60 },
  closed: { eyebrow: 'Closed RFQ', label: 'Ready for Opening', step: 4, pct: 75 },
  under_evaluation: { eyebrow: 'Evaluation in Progress', label: 'Under Evaluation', step: 4, pct: 88 }
};

const spotlightRfqItems = computed<RfqSpotlightItem[]>(() => {
  const hidden = new Set(dismissedRfqIds.value);
  return activeRfqs.value
    .filter(
      (r) =>
        ['approved', 'issued', 'open', 'closed', 'under_evaluation'].includes(
          r.rfq_status_lookup_value_id
        ) && !hidden.has(r.id)
    )
    .sort((a, b) => (b.issued_at || b.publish_at || b.closing_at).localeCompare(a.issued_at || a.publish_at || a.closing_at))
    .map((rfq) => {
      const stage = RFQ_STAGE_META[rfq.rfq_status_lookup_value_id] || RFQ_STAGE_META.approved;
      const parts = (rfq.contact_information || '')
        .split('·')
        .map((p) => p.trim())
        .filter(Boolean);
      const unitName = parts[0] && !parts[0].includes('@') ? parts[0] : '';
      const parsedCreator = parts[1] && !parts[1].includes('@') ? parts[1] : '';
      const creatorName = parsedCreator || BUYER_DIRECTORY[rfq.buyer_employee_id] || 'Procurement Desk';
      const linesCount = rfqLinesStore.value.filter((l) => l.rfq_id === rfq.id && l.state === 'active').length;
      const invitedRows = rfqSuppliersStore.value.filter((s) => s.rfq_id === rfq.id && s.state === 'active');
      const respondedCount = invitedRows.filter((s) =>
        Boolean(s.responded_at) || s.rfq_supplier_status_lookup_value_id === 'responded'
      ).length;

      return {
        id: rfq.id,
        rfqNumber: rfq.rfq_number,
        eyebrow: rfq.is_public ? stage.eyebrow.replace('RFQ', 'Tender') : stage.eyebrow,
        title: rfq.title,
        description: rfq.scope_description,
        stageLabel: stage.label,
        stageStep: stage.step,
        stageTotal: 5,
        progressPct: stage.pct,
        creatorName,
        creatorAvatar: resolveCreatorAvatar(creatorName, rfq.buyer_employee_id),
        unitName,
        issuedDate: rfq.issued_at || rfq.publish_at || rfq.closing_at,
        closingDate: rfq.closing_at,
        linesCount,
        invitedCount: invitedRows.length,
        respondedCount,
        estimatedValue: rfq.estimated_value,
        currencyCode: rfq.currency_id || 'ETB',
        to: `/procurement/rfqs/${rfq.id}`
      };
    });
});

const handleDismissRfqSpotlight = (id: number) => {
  if (dismissedRfqIds.value.includes(id)) return;
  dismissedRfqIds.value = [...dismissedRfqIds.value, id];
  try {
    window.localStorage.setItem(DISMISSED_RFQS_STORAGE_KEY, JSON.stringify(dismissedRfqIds.value));
  } catch {
    // Ignore storage write errors
  }
};

const restoreDismissedRfqSpotlights = () => {
  dismissedRfqIds.value = [];
  try {
    window.localStorage.removeItem(DISMISSED_RFQS_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
  toast.info('Approved RFQ spotlight cards restored.');
};

const activeReceipts = computed(() =>
  goodsReceiptsStore.value.filter(
    (g) => g.state === 'active' && g.status !== 'cancelled'
  )
);

const activeInvoices = computed(() =>
  supplierInvoicesStore.value.filter(
    (inv) => inv.state === 'active' && inv.status !== 'cancelled'
  )
);

const activeMatches = computed(() =>
  invoiceMatchesStore.value.filter(
    (m) => m.state === 'active' && m.status !== 'cancelled'
  )
);

const activeHandovers = computed(() =>
  apHandoversStore.value.filter((h) => h.state === 'active')
);

// ─── Row 1: 4 Executive KPI Cards ────────────────────────────────────────────

const committedSpendEtb = computed(() => {
  const raw = activeOrders.value
    .filter((po) => po.status !== 'draft')
    .reduce(
      (sum, po) => sum + toEtb(po.grand_total, po.currency_code, po.exchange_rate),
      0
    );
  return Math.round(raw * horizonFactor.value);
});

const openSourcingCount = computed(() =>
  activeRfqs.value.filter((r) =>
    ['approved', 'issued', 'open', 'closed', 'under_evaluation'].includes(
      r.rfq_status_lookup_value_id
    )
  ).length
);

const activeAwardReviewsCount = computed(
  () => sourcingAwardsStore.value.filter((a) => a.state === 'active').length
);

const apHandoverEtb = computed(() => {
  const handoverSum = activeHandovers.value.reduce(
    (sum, h) => sum + (Number(h.payable_amount) || 0),
    0
  );
  const matchedFallback = activeInvoices.value
    .filter((i) => ['matched', 'approved', 'handed_over'].includes(i.status))
    .reduce(
      (sum, i) => sum + toEtb(i.grand_total, i.currency_code, i.exchange_rate),
      0
    );
  const base = handoverSum > 0 ? handoverSum : matchedFallback;
  return Math.round(base * horizonFactor.value);
});

// ─── Row 2 Left: Purchase Order Status Distribution (Emerald-Led Donut) ──────

const STATUS_META: Array<{ key: StatusBucketKey; label: string; color: string }> = [
  { key: 'approved', label: 'Approved & Received', color: 'var(--alias-color-icon-success, #009966)' },
  { key: 'issued', label: 'Issued & Active', color: 'var(--alias-color-icon-accent-indigo, #615FFF)' },
  { key: 'pending', label: 'Pending Approval', color: 'var(--alias-color-icon-warning, #E17100)' },
  { key: 'draft', label: 'Draft Orders', color: 'var(--alias-color-icon-info, #0069A8)' },
  { key: 'attention', label: 'Short Closed', color: 'var(--alias-color-icon-error, #E7000B)' }
];

const statusData = computed(() => {
  const counts: Record<StatusBucketKey, number> = {
    approved: 0,
    issued: 0,
    pending: 0,
    draft: 0,
    attention: 0
  };

  for (const po of activeOrders.value) {
    if (['approved', 'fully_received', 'closed', 'partially_invoiced'].includes(po.status)) {
      counts.approved += 1;
    } else if (['issued', 'acknowledged', 'partially_received'].includes(po.status)) {
      counts.issued += 1;
    } else if (po.status === 'pending_approval') {
      counts.pending += 1;
    } else if (po.status === 'short_closed') {
      counts.attention += 1;
    } else {
      counts.draft += 1;
    }
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  return STATUS_META.map((meta) => ({
    key: meta.key,
    label: meta.label,
    color: meta.color,
    count: counts[meta.key],
    pct: Math.round((counts[meta.key] / total) * 100)
  }));
});

// ─── Row 2 Left: Cumulative Procurement Flow (Figma 5678:400 Area Line Chart) ─

const TREND_MONTHS: Array<{ key: string; label: string }> = [
  { key: '2026-07', label: 'Jul' },
  { key: '2026-08', label: 'Aug' },
  { key: '2026-09', label: 'Sep' },
  { key: '2026-10', label: 'Oct' },
  { key: '2026-11', label: 'Nov' },
  { key: '2026-12', label: 'Dec' }
];

const visibleTrendMonths = computed(() => {
  if (selectedHorizon.value === 'month') return TREND_MONTHS.slice(3);
  if (selectedHorizon.value === 'quarter') return TREND_MONTHS.slice(2);
  return TREND_MONTHS;
});

const procurementTrendCategories = computed(() =>
  visibleTrendMonths.value.map((m) => m.label)
);

const procurementTrendSeries = computed<LineChartSeries[]>(() => {
  const ordersByMonth: number[] = [];
  const invoicesByMonth: number[] = [];
  const receiptsByMonth: number[] = [];

  for (const m of visibleTrendMonths.value) {
    const cutoff = `${m.key}-31`;

    const orders = activeOrders.value.filter(
      (po) => po.status !== 'draft' && (po.order_date || '').slice(0, 10) <= cutoff
    ).length;

    const invoices = activeInvoices.value.filter(
      (inv) => (inv.supplier_invoice_date || '').slice(0, 10) <= cutoff
    ).length;

    const receipts = activeReceipts.value.filter(
      (grn) => (grn.received_at || '').slice(0, 10) <= cutoff
    ).length;

    ordersByMonth.push(orders);
    invoicesByMonth.push(invoices);
    receiptsByMonth.push(receipts);
  }

  const allSeries: LineChartSeries[] = [
    { name: 'Orders', data: ordersByMonth },
    { name: 'Invoices', data: invoicesByMonth },
    { name: 'Receipts', data: receiptsByMonth }
  ];

  if (selectedFlowSeries.value === 'all') return allSeries;
  return allSeries.filter((s) => s.name === selectedFlowSeries.value);
});

const flowFilterItems = computed<DropdownMenuItem[]>(() => [
  { key: 'sec-flow-series', sectionLabel: 'Series' },
  {
    key: 'fs-all',
    label: 'All Series',
    selected: selectedFlowSeries.value === 'all',
    onClick: () => {
      selectedFlowSeries.value = 'all';
    }
  },
  ...(['Orders', 'Invoices', 'Receipts'] as const).map((name) => ({
    key: `fs-${name.toLowerCase()}`,
    label: name,
    selected: selectedFlowSeries.value === name,
    onClick: () => {
      selectedFlowSeries.value = name;
    }
  })),
  { key: 'div-flow-hz', divider: true },
  { key: 'sec-flow-hz', sectionLabel: 'Period' },
  ...(['fy', 'quarter', 'month'] as HorizonKey[]).map((key) => ({
    key: `fhz-${key}`,
    label: horizonLabels[key],
    selected: selectedHorizon.value === key,
    onClick: () => {
      selectedHorizon.value = key;
    }
  }))
]);

const trendAxisMax = computed(() => {
  const allVals = procurementTrendSeries.value.flatMap((s) => s.data);
  const peak = Math.max(4, ...allVals);
  return Math.ceil(peak / 4) * 4;
});

const formatTrendValue = (v: number): string =>
  `${Math.round(v).toLocaleString('en-US')}`;

// ─── Row 2 Right: Procurement Alerts (Hover-Reveal Review Buttons) ────────────

interface AttentionQueueItem {
  key: string;
  bucket: Exclude<AttentionBucket, 'all'>;
  title: string;
  sub: string;
  actionLabel: string;
  to: string;
}

const allAttentionItems = computed<AttentionQueueItem[]>(() => {
  const items: AttentionQueueItem[] = [];

  for (const pr of activeRequisitions.value) {
    if (['submitted', 'under_review', 'returned'].includes(pr.requisition_status_lookup_value_id)) {
      items.push({
        key: `pr-${pr.id}`,
        bucket: 'approvals',
        title: `${pr.requisition_number} · ${pr.title}`,
        sub: `Requisition ${pr.requisition_status_lookup_value_id === 'returned' ? 'returned' : 'awaiting review'}${pr.required_date ? ` · Due ${formatDisplayDate(pr.required_date)}` : ''}`,
        actionLabel: 'Review',
        to: `/procurement/requisitions/${pr.id}`
      });
    }
  }

  for (const po of activeOrders.value) {
    if (po.status === 'pending_approval') {
      items.push({
        key: `po-${po.id}`,
        bucket: 'approvals',
        title: `${po.order_number} · ${po.supplier_name}`,
        sub: `Purchase Order pending approval · ${formatCompactETB(toEtb(po.grand_total, po.currency_code, po.exchange_rate))}`,
        actionLabel: 'Approve',
        to: `/procurement/orders/${po.id}`
      });
    }
  }

  for (const rfq of activeRfqs.value) {
    if (['issued', 'open', 'closed', 'under_evaluation'].includes(rfq.rfq_status_lookup_value_id)) {
      const st = rfq.rfq_status_lookup_value_id;
      const stLabel =
        st === 'under_evaluation' ? 'evaluating bids' : st === 'closed' ? 'ready for opening' : 'open bidding';
      items.push({
        key: `rfq-${rfq.id}`,
        bucket: 'sourcing',
        title: `${rfq.rfq_number} · ${rfq.title}`,
        sub: `${rfq.is_public ? 'Tender' : 'RFQ'} ${stLabel}${rfq.closing_at ? ` · Closes ${formatDisplayDate(rfq.closing_at)}` : ''}`,
        actionLabel: 'Open',
        to: `/procurement/rfqs/${rfq.id}`
      });
    }
  }

  for (const match of activeMatches.value) {
    if (match.result === 'exception' || match.result === 'failed') {
      items.push({
        key: `im-${match.id}`,
        bucket: 'matching',
        title: `${match.match_number} · ${match.supplier_name}`,
        sub: `Invoice variance hold · ${formatCompactETB(match.invoiced_amount)}`,
        actionLabel: 'Resolve',
        to: `/procurement/invoice-matches/${match.id}`
      });
    }
  }

  for (const pex of policyExceptionsStore.value) {
    if (pex.state === 'active' && pex.policy_exception_status_lookup_value_id === 'submitted') {
      items.push({
        key: `pex-${pex.id}`,
        bucket: 'compliance',
        title: `${pex.exception_number} · ${pex.source_document_title}`,
        sub: `Policy exception waiver · ${formatCompactETB(pex.requested_amount ?? 0)}`,
        actionLabel: 'Review',
        to: `/procurement/policy-exceptions/${pex.id}`
      });
    }
  }

  for (const reg of supplierRegistrationsStore.value) {
    if (
      reg.state === 'active' &&
      ['contact_otp', 'application', 'submitted', 'under_review'].includes(reg.supplier_registration_status_lookup_value_id)
    ) {
      items.push({
        key: `reg-${reg.id}`,
        bucket: 'compliance',
        title: `${reg.registration_number} · ${reg.legal_name}`,
        sub: 'Supplier onboarding awaiting verification',
        actionLabel: 'Verify',
        to: `/procurement/supplier-registrations/${reg.id}`
      });
    }
  }

  for (const sia of supplierImprovementActionsStore.value) {
    if (sia.state === 'active' && !['verified', 'closed', 'cancelled'].includes(sia.improvement_action_status_lookup_value_id)) {
      items.push({
        key: `sia-${sia.id}`,
        bucket: 'compliance',
        title: `${sia.code} · ${sia.title}`,
        sub: `Open supplier remediation${sia.target_date ? ` · Due ${formatDisplayDate(sia.target_date)}` : ''}`,
        actionLabel: 'Inspect',
        to: `/procurement/improvement-actions/${sia.id}`
      });
    }
  }

  return items;
});

const pendingActionTotalCount = computed(() => {
  const openMatchEx = matchExceptionsStore.value.filter(
    (e) => e.state === 'active' && !e.resolved_at
  ).length;
  return Math.max(allAttentionItems.value.length, openMatchEx);
});

const alertsModalTabs = computed(() => {
  const list = allAttentionItems.value;
  const countOf = (b: Exclude<AttentionBucket, 'all'>) =>
    list.filter((i) => i.bucket === b).length;
  return [
    { id: 'all' as const, label: 'All', count: list.length },
    { id: 'approvals' as const, label: 'Approvals', count: countOf('approvals') },
    { id: 'sourcing' as const, label: 'Sourcing', count: countOf('sourcing') },
    { id: 'matching' as const, label: 'Matching', count: countOf('matching') },
    { id: 'compliance' as const, label: 'Compliance', count: countOf('compliance') }
  ];
});

const modalFilteredAlerts = computed(() =>
  alertsModalTab.value === 'all'
    ? allAttentionItems.value
    : allAttentionItems.value.filter((i) => i.bucket === alertsModalTab.value)
);

// ─── Row 3: Procurement Spend Analysis (Vertical Bar Chart) ──────────────────

const rawCategoryBars = computed(() => {
  const totals = new Map<string, number>();
  for (const po of activeOrders.value) {
    if (po.status === 'draft') continue;
    const cat = (po.category_name || 'General').trim();
    const shortCat = cat.length > 20 ? cat.split(/[&,/]/)[0].trim() : cat;
    const amt = toEtb(po.grand_total, po.currency_code, po.exchange_rate) * horizonFactor.value;
    totals.set(shortCat, (totals.get(shortCat) || 0) + amt);
  }
  return Array.from(totals.entries())
    .map(([label, value]) => ({
      key: label.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      label,
      value: Math.round(value)
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);
});

const categorySpendBars = computed(() => {
  let list = [...rawCategoryBars.value];
  if (selectedCategoryFilter.value !== 'all') {
    list = list.filter((b) => b.key === selectedCategoryFilter.value);
  }
  if (spendSort.value === 'desc') {
    list = [...list].sort((a, b) => b.value - a.value);
  } else if (spendSort.value === 'asc') {
    list = [...list].sort((a, b) => a.value - b.value);
  }
  return list;
});

const spendAxisMax = computed(() => {
  const maxVal = Math.max(100_000, ...rawCategoryBars.value.map((b) => b.value));
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxVal)));
  return Math.ceil((maxVal * 1.15) / magnitude) * magnitude;
});

// ─── Row 3 Right: Live Executive Insights Carousel ───────────────────────────

const dashboardInsights = computed<DashboardInsightItem[]>(() => {
  const totalOrders = activeOrders.value.length;
  const onTrackCount =
    (statusData.value.find((s) => s.key === 'approved')?.count || 0) +
    (statusData.value.find((s) => s.key === 'issued')?.count || 0);
  const pendingOrdersCount = statusData.value.find((s) => s.key === 'pending')?.count || 0;
  const onTrackPct = totalOrders > 0 ? Math.round((onTrackCount / totalOrders) * 100) : 0;

  const totalInvoices = activeInvoices.value.length;
  const cleanInvoicesCount = activeInvoices.value.filter((i) =>
    ['matched', 'approved', 'handed_over'].includes(i.status)
  ).length;
  const firstPassPct = totalInvoices > 0 ? Math.round((cleanInvoicesCount / totalInvoices) * 100) : 100;

  const topCat = rawCategoryBars.value[0];
  const totalCatSpend = rawCategoryBars.value.reduce((sum, c) => sum + c.value, 0) || 1;
  const topCatPct = topCat ? Math.round((topCat.value / totalCatSpend) * 100) : 0;

  const matchExceptionsCount = activeMatches.value.filter(
    (m) => m.result === 'exception' || m.result === 'failed'
  ).length;
  const pendingApprovalsCount = allAttentionItems.value.filter((i) => i.bucket === 'approvals').length;
  const pendingComplianceCount = allAttentionItems.value.filter((i) => i.bucket === 'compliance').length;

  return [
    {
      id: 'po-on-track',
      value: `${onTrackPct}%`,
      direction: onTrackPct >= 60 ? 'up' : 'down',
      tone: onTrackPct >= 60 ? 'success' : 'warning',
      highlight: 'of purchase orders are on track',
      textAfter: `for ${horizonLabels[selectedHorizon.value]}`,
      description: `${onTrackCount} of ${totalOrders} active orders in ${selectedEntityLabel.value} are approved, issued, or received, with ${pendingOrdersCount} awaiting approval.`,
      to: '/procurement/orders',
      actionLabel: 'Open Purchase Orders'
    },
    {
      id: 'invoice-match-rate',
      value: `${firstPassPct}%`,
      direction: firstPassPct >= 75 ? 'up' : 'down',
      tone: firstPassPct >= 75 ? 'brand' : 'warning',
      highlight: 'matched invoices cleared',
      textAfter: 'without variance holds',
      description: `${formatCompactETB(apHandoverEtb.value)} is cleared across ${activeHandovers.value.length} verified AP handover packages (${cleanInvoicesCount} of ${totalInvoices} active invoices).`,
      to: '/procurement/invoice-matches',
      actionLabel: 'Open Invoice Matches'
    },
    {
      id: 'category-concentration',
      value: `${topCatPct}%`,
      direction: 'up',
      tone: topCatPct >= 55 ? 'warning' : 'brand',
      highlight: 'of committed spend',
      textAfter: topCat ? `is concentrated in ${topCat.label}` : 'is evenly distributed',
      description: topCat
        ? `${formatCompactETB(topCat.value)} of ${formatCompactETB(committedSpendEtb.value)} committed spend sits in ${topCat.label}. Consider framework pricing for volume leverage.`
        : 'No committed category spend recorded for the selected entity and horizon.',
      to: '/procurement/orders',
      actionLabel: 'Review Spend'
    },
    {
      id: 'open-sourcing',
      value: String(openSourcingCount.value),
      direction: openSourcingCount.value > 0 ? 'up' : 'flat',
      tone: 'warning',
      highlight: 'active sourcing events',
      textAfter: 'are moving toward award',
      description: `${activeAwardReviewsCount.value} award recommendation(s) are currently active across open RFQs and tenders awaiting evaluation or final award.`,
      to: '/procurement/rfqs',
      actionLabel: 'Open Sourcing Events'
    },
    {
      id: 'attention-queue',
      value: String(pendingActionTotalCount.value),
      direction: pendingActionTotalCount.value > 0 ? 'down' : 'flat',
      tone: pendingActionTotalCount.value > 0 ? 'error' : 'success',
      highlight: pendingActionTotalCount.value > 0 ? 'items need review' : 'queue is clear',
      textAfter: pendingActionTotalCount.value > 0 ? 'across approvals and holds' : 'across procurement desks',
      description:
        pendingActionTotalCount.value > 0
          ? `${pendingApprovalsCount} pending approvals, ${matchExceptionsCount} invoice match exceptions, and ${pendingComplianceCount} onboarding or compliance reviews require action.`
          : 'All requisitions, purchase orders, invoice matches, and compliance tasks are up to date.',
      to: '/procurement/requisitions',
      actionLabel: 'Review Queue'
    }
  ];
});

const handleInsightNavigate = (item: DashboardInsightItem) => {
  if (item.to) router.push(item.to);
};

const handleInsightCopy = () => {
  toast.info('Insight copied to clipboard.');
};

const axisTicks = computed(() => {
  const max = spendAxisMax.value;
  return [
    max,
    Math.round(max * 0.75),
    Math.round(max * 0.5),
    Math.round(max * 0.25),
    0
  ];
});

const formatAxisTick = (tick: number): string => {
  if (tick === 0) return '0';
  if (tick >= 1_000_000) return `${(tick / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  return `${Math.round(tick / 1_000)}K`;
};

const barHeightPct = (val: number): number =>
  Math.max(4, Math.min(100, (val / spendAxisMax.value) * 100));

const spendFilterItems = computed<DropdownMenuItem[]>(() => [
  { key: 'sec-cat', sectionLabel: 'Category' },
  {
    key: 'cat-all',
    label: 'All Categories',
    selected: selectedCategoryFilter.value === 'all',
    onClick: () => {
      selectedCategoryFilter.value = 'all';
    }
  },
  ...rawCategoryBars.value.map((c) => ({
    key: `cat-${c.key}`,
    label: c.label,
    selected: selectedCategoryFilter.value === c.key,
    onClick: () => {
      selectedCategoryFilter.value = c.key;
    }
  })),
  { key: 'div-sort', divider: true },
  { key: 'sec-sort', sectionLabel: 'Sort' },
  {
    key: 'sort-default',
    label: 'Default Order',
    selected: spendSort.value === 'default',
    onClick: () => {
      spendSort.value = 'default';
    }
  },
  {
    key: 'sort-desc',
    label: 'Highest Spend',
    selected: spendSort.value === 'desc',
    onClick: () => {
      spendSort.value = 'desc';
    }
  },
  {
    key: 'sort-asc',
    label: 'Lowest Spend',
    selected: spendSort.value === 'asc',
    onClick: () => {
      spendSort.value = 'asc';
    }
  }
]);

const horizonMenuItems = computed<DropdownMenuItem[]>(() =>
  (['fy', 'quarter', 'month'] as HorizonKey[]).map((key) => ({
    key: `hz-${key}`,
    label: horizonLabels[key],
    selected: selectedHorizon.value === key,
    onClick: () => {
      selectedHorizon.value = key;
    }
  }))
);

const dashboardMenuItems = computed<DropdownMenuItem[]>(() => [
  { key: 'sec-ent', sectionLabel: 'Entity Scope' },
  {
    key: 'ent-all',
    label: 'All Entities',
    selected: selectedEntity.value === 'all',
    onClick: () => {
      selectedEntity.value = 'all';
    }
  },
  ...entityChoices.value.map((name) => ({
    key: `ent-${name}`,
    label: name,
    selected: selectedEntity.value === name,
    onClick: () => {
      selectedEntity.value = name;
    }
  })),
  { key: 'div-hz', divider: true },
  { key: 'sec-hz', sectionLabel: 'Period' },
  ...(['fy', 'quarter', 'month'] as HorizonKey[]).map((key) => ({
    key: `top-hz-${key}`,
    label: horizonLabels[key],
    selected: selectedHorizon.value === key,
    onClick: () => {
      selectedHorizon.value = key;
    }
  })),
  { key: 'div-act', divider: true },
  {
    key: 'top-export-csv',
    label: 'Export Spend CSV',
    icon: Download,
    onClick: exportDashboardCsv
  },
  ...(dismissedRfqIds.value.length > 0
    ? [
        {
          key: 'top-restore-rfq-spotlights',
          label: 'Show RFQ Updates',
          icon: RotateCcw,
          onClick: restoreDismissedRfqSpotlights
        }
      ]
    : []),
  {
    key: 'top-reset',
    label: 'Reset Filters',
    icon: RotateCcw,
    onClick: () => {
      selectedEntity.value = 'all';
      selectedCategoryFilter.value = 'all';
      spendSort.value = 'default';
      selectedHorizon.value = 'fy';
      toast.info('Procurement dashboard filters reset.');
    }
  }
]);

const spendMoreItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'export-csv',
    label: 'Export Spend CSV',
    icon: Download,
    onClick: exportDashboardCsv
  },
  {
    key: 'reset-spend',
    label: 'Reset Filters',
    icon: RotateCcw,
    onClick: () => {
      selectedEntity.value = 'all';
      selectedCategoryFilter.value = 'all';
      spendSort.value = 'default';
      selectedHorizon.value = 'fy';
      toast.info('Procurement dashboard filters reset.');
    }
  }
]);

// ─── Row 4: Procurement Activity Log (Transparent Timeline) ──────────────────

interface DashboardActivityEntry {
  id: string;
  category: Exclude<ActivityCategory, 'all'>;
  text: string;
  date: string;
  docCode: string;
  to: string;
}

const allActivityEntries = computed<DashboardActivityEntry[]>(() => {
  const entries: DashboardActivityEntry[] = [];

  for (const po of activeOrders.value.slice(0, 3)) {
    entries.push({
      id: `act-po-${po.id}`,
      category: 'orders',
      text: `${po.buyer_name || 'Procurement Desk'} issued purchase order ${po.order_number} to ${po.supplier_name}`,
      date: po.issued_at || po.order_date,
      docCode: po.order_number,
      to: `/procurement/orders/${po.id}`
    });
  }

  for (const grn of activeReceipts.value.slice(0, 2)) {
    entries.push({
      id: `act-grn-${grn.id}`,
      category: 'orders',
      text: `${grn.received_by_name || 'Warehouse Receiving'} recorded goods receipt ${grn.receipt_number} against ${grn.purchase_order_number}`,
      date: grn.received_at,
      docCode: grn.receipt_number,
      to: `/procurement/receipts/${grn.id}`
    });
  }

  for (const rfq of activeRfqs.value.slice(0, 2)) {
    entries.push({
      id: `act-rfq-${rfq.id}`,
      category: 'sourcing',
      text: `Sourcing desk published ${rfq.rfq_number} (${rfq.title}) closing ${formatDisplayDate(rfq.closing_at)}`,
      date: rfq.issued_at || rfq.publish_at || rfq.closing_at,
      docCode: rfq.rfq_number,
      to: `/procurement/rfqs/${rfq.id}`
    });
  }

  for (const ho of activeHandovers.value.slice(0, 2)) {
    entries.push({
      id: `act-aph-${ho.id}`,
      category: 'invoicing',
      text: `${ho.handed_over_by} handed over verified match ${ho.match_number} (${ho.handover_number}) for ${ho.supplier_name}`,
      date: ho.handed_over_at,
      docCode: ho.handover_number,
      to: `/procurement/ap-handovers/${ho.id}`
    });
  }

  return entries
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, 6);
});

const filteredActivityEntries = computed(() =>
  activityFilter.value === 'all'
    ? allActivityEntries.value
    : allActivityEntries.value.filter((e) => e.category === activityFilter.value)
);

const activityFilterItems = computed<DropdownMenuItem[]>(() => [
  { key: 'sec-act', sectionLabel: 'Activity Scope' },
  {
    key: 'af-all',
    label: 'All Activity',
    selected: activityFilter.value === 'all',
    onClick: () => {
      activityFilter.value = 'all';
    }
  },
  {
    key: 'af-orders',
    label: 'Orders & Receipts',
    selected: activityFilter.value === 'orders',
    onClick: () => {
      activityFilter.value = 'orders';
    }
  },
  {
    key: 'af-sourcing',
    label: 'Sourcing & Tenders',
    selected: activityFilter.value === 'sourcing',
    onClick: () => {
      activityFilter.value = 'sourcing';
    }
  },
  {
    key: 'af-invoicing',
    label: 'Matching & Handovers',
    selected: activityFilter.value === 'invoicing',
    onClick: () => {
      activityFilter.value = 'invoicing';
    }
  }
]);

const activityMoreItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'copy-log',
    label: 'Copy Activity Log',
    icon: Copy,
    onClick: () => {
      const text = filteredActivityEntries.value
        .map((e) => `${e.text} — ${formatDisplayDate(e.date)}`)
        .join('\n');
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
      toast.info('Activity log copied to clipboard.');
    }
  },
  {
    key: 'reset-act',
    label: 'Reset Activity Filter',
    icon: RotateCcw,
    onClick: () => {
      activityFilter.value = 'all';
    }
  }
]);

function exportDashboardCsv() {
  const rows = [
    ['Category', 'Committed Spend (ETB)'],
    ...categorySpendBars.value.map((b) => [b.label, String(b.value)])
  ];
  const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `procurement-spend-${selectedHorizon.value}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  toast.success('Spend CSV exported');
}

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    showAllAlertsModal.value = false;
  }
};

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
  <div class="procurement-dashboard-page">
    <!-- Transparent Breadcrumb + Single 3-Dot Menu -->
    <AppBreadcrumb :items="[{ label: 'Dashboard' }]">
      <template #extra>
        <BaseDropdownMenu :items="dashboardMenuItems" align="right" minWidth="216px">
          <template #trigger="{ toggle, isOpen }">
            <button
              type="button"
              class="btn-icon-square"
              :class="{ active: isOpen }"
              title="Dashboard options"
              aria-label="Dashboard options"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </button>
          </template>
        </BaseDropdownMenu>
      </template>
    </AppBreadcrumb>

    <!-- ROW 1: 4 Executive KPI Cards -->
    <div class="kpi-grid">
      <MetricCard
        label="COMMITTED SPEND"
        :value="formatCompactETB(committedSpendEtb)"
        :trailing-icon="true"
        :icon="Banknote"
        icon-tone="purple"
        :show-change="true"
        change="11.8%"
        direction="Up"
        sentiment="Positive"
        :comparison="`${activeOrders.length} active orders`"
        :clickable="true"
        @click="router.push('/procurement/orders')"
      />
      <MetricCard
        label="OPEN SOURCING"
        :value="openSourcingCount"
        :trailing-icon="true"
        :icon="FileSearch"
        icon-tone="info"
        :show-supporting-text="true"
        :supporting-text="`${activeAwardReviewsCount} award reviews`"
        :clickable="true"
        @click="router.push('/procurement/rfqs')"
      />
      <MetricCard
        label="NEEDS APPROVAL"
        :value="pendingActionTotalCount"
        :trailing-icon="true"
        :icon="Clock"
        icon-tone="warning"
        :show-supporting-text="true"
        supporting-text="Awaiting review"
        :clickable="true"
        @click="alertsModalTab = 'all'; showAllAlertsModal = true"
      />
      <MetricCard
        label="AP HANDOVER"
        :value="formatCompactETB(apHandoverEtb)"
        :trailing-icon="true"
        :icon="ShieldCheck"
        icon-tone="success"
        :show-change="true"
        change="96.4%"
        direction="Up"
        sentiment="Positive"
        :comparison="`${activeHandovers.length} verified handovers`"
        :clickable="true"
        @click="router.push('/procurement/ap-handovers')"
      />
    </div>

    <!-- APPROVED / ACTIVE RFQ SPOTLIGHT (appears automatically below KPI cards) -->
    <RfqSpotlightBanner
      :items="spotlightRfqItems"
      @open="(item) => router.push(item.to)"
      @dismiss="handleDismissRfqSpotlight"
    />

    <!-- ROW 2: WIDE PROCUREMENT FLOW LINE CHART + INSIGHTS CAROUSEL -->
    <div class="analytics-split-grid">
      <!-- Left (wide): QMT Line Chart Base (Area gradient fade, 1.5px strokes, fixed height, top legend, filter button) -->
      <LineChart
        title="Procurement Flow"
        :subtitle="`Cumulative orders, invoices, and receipts · ${horizonLabels[selectedHorizon]}`"
        :categories="procurementTrendCategories"
        :series="procurementTrendSeries"
        variant="area"
        palette="categorical"
        :min-value="0"
        :max-value="trendAxisMax"
        :show-end-labels="false"
        :show-legend="true"
        :show-dots="false"
        :stroke-width="1.5"
        :area-gradient="true"
        tooltip-placement="side"
        :value-formatter="formatTrendValue"
        :tick-formatter="formatTrendValue"
        :height="224"
        :show-table-toggle="true"
        class="flow-line-chart-card"
      >
        <template #actions>
          <BaseDropdownMenu :items="flowFilterItems" align="right" minWidth="190px">
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="flow-filter-btn"
                :class="{ 'is-active': isOpen || selectedFlowSeries !== 'all' }"
                title="Filter flow chart"
                aria-label="Filter flow chart"
                @click.stop="toggle"
              >
                <Filter :size="15" />
              </button>
            </template>
          </BaseDropdownMenu>
        </template>
      </LineChart>

      <!-- Right: Calm Editorial Insights Carousel Card -->
      <InsightsCarouselCard
        title="Insights"
        :items="dashboardInsights"
        :interval-ms="6500"
        @navigate="handleInsightNavigate"
        @copy="handleInsightCopy"
      />
    </div>

    <!-- ROW 3: PROCUREMENT SPEND ANALYSIS + PROCUREMENT ALERTS -->
    <div class="spend-alerts-grid">
      <div class="card spend-card">
        <div class="card-header">
          <div>
            <h3 class="card-title">PROCUREMENT SPEND ANALYSIS</h3>
            <p class="card-subtitle">Breakdown of {{ formatETB(committedSpendEtb) }} committed spend</p>
          </div>
          <div class="header-controls">
            <BaseDropdownMenu :items="spendFilterItems" align="right" min-width="210px">
              <template #trigger="{ toggle, isOpen }">
                <button
                  type="button"
                  class="btn-icon-square"
                  :class="{ active: isOpen || selectedCategoryFilter !== 'all' || spendSort !== 'default' }"
                  title="Filter categories"
                  @click="toggle"
                >
                  <Filter :size="16" />
                </button>
              </template>
            </BaseDropdownMenu>

            <BaseDropdownMenu :items="horizonMenuItems" align="right" min-width="156px">
              <template #trigger="{ toggle, isOpen }">
                <button
                  type="button"
                  class="btn-select"
                  :class="{ active: isOpen }"
                  @click="toggle"
                >
                  <Calendar :size="14" />
                  <span>{{ horizonLabels[selectedHorizon] }}</span>
                  <ChevronDown :size="14" />
                </button>
              </template>
            </BaseDropdownMenu>

            <BaseDropdownMenu :items="spendMoreItems" align="right" min-width="190px">
              <template #trigger="{ toggle, isOpen }">
                <button
                  type="button"
                  class="btn-more"
                  :class="{ active: isOpen }"
                  title="More options"
                  @click="toggle"
                >
                  <MoreVertical :size="16" />
                </button>
              </template>
            </BaseDropdownMenu>
          </div>
        </div>

        <div class="chart-body">
          <div class="chart-y-axis">
            <span v-for="tick in axisTicks" :key="tick">{{ formatAxisTick(tick) }}</span>
          </div>
          <div class="chart-plot">
            <div class="chart-gridlines">
              <span v-for="tick in axisTicks" :key="tick"></span>
            </div>
            <div class="bars">
              <div
                v-for="(bar, i) in categorySpendBars"
                :key="bar.key"
                class="bar-col"
                @mouseenter="hoveredBar = i"
                @mouseleave="hoveredBar = null"
              >
                <div class="bar-area">
                  <div
                    class="bar"
                    :class="{ 'bar-active': hoveredBar === i }"
                    :style="{ height: barHeightPct(bar.value) + '%' }"
                  >
                    <div v-if="hoveredBar === i" class="bar-tooltip">
                      <span class="tip-cat">{{ bar.label }}</span>
                      <span class="tip-val">{{ formatETB(bar.value) }}</span>
                      <span class="tip-label">Committed Spend</span>
                    </div>
                  </div>
                </div>
                <span class="bar-label">{{ bar.label }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Right: Procurement Alerts (Moved below; Action Button Appears on Hover) -->
      <div class="card">
        <div class="card-header">
          <h3 class="card-title alert-title">
            <Bell :size="16" class="alert-bell" />
            PROCUREMENT ALERTS
          </h3>
          <a
            href="#"
            class="link-view-all"
            @click.prevent="alertsModalTab = 'all'; showAllAlertsModal = true"
          >
            View All
          </a>
        </div>
        <ul class="alert-list">
          <li
            v-for="item in allAttentionItems.slice(0, 5)"
            :key="item.key"
            class="alert-item"
            @click="router.push(item.to)"
          >
            <div class="alert-text">
              <p class="alert-main">{{ item.title }}</p>
              <p class="alert-sub">{{ item.sub }}</p>
            </div>
            <div class="hover-action-slot" @click.stop>
              <AppButton
                variant="secondary-gray"
                size="xs"
                @click="router.push(item.to)"
              >
                {{ item.actionLabel }}
              </AppButton>
            </div>
          </li>
          <li v-if="allAttentionItems.length === 0" class="alert-item">
            <div class="alert-text">
              <p class="alert-main">No active procurement alerts</p>
              <p class="alert-sub">All requisitions, tenders, and invoices are up to date</p>
            </div>
          </li>
        </ul>
      </div>
    </div>

    <!-- ROW 4: PROCUREMENT ACTIVITY LOG (Transparent Timeline, Hover-Reveal Open Button) -->
    <div class="ledger-section">
      <div class="ledger-header">
        <div>
          <h3 class="ledger-title">Procurement Activity Log</h3>
          <p class="card-subtitle">
            End-to-end audit trail across requisitions, tenders, purchase orders, receipts, and handovers.
          </p>
        </div>
        <div class="header-controls">
          <BaseDropdownMenu :items="activityFilterItems" align="right" min-width="206px">
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="btn-icon-square"
                :class="{ active: isOpen || activityFilter !== 'all' }"
                title="Filter activity"
                @click="toggle"
              >
                <Filter :size="16" />
              </button>
            </template>
          </BaseDropdownMenu>

          <BaseDropdownMenu :items="activityMoreItems" align="right" min-width="196px">
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="btn-more"
                :class="{ active: isOpen }"
                title="Activity options"
                @click="toggle"
              >
                <MoreVertical :size="16" />
              </button>
            </template>
          </BaseDropdownMenu>
        </div>
      </div>

      <ul class="timeline">
        <li
          v-for="(entry, i) in filteredActivityEntries"
          :key="entry.id"
          class="timeline-item"
        >
          <span class="timeline-dot" :class="{ 'timeline-dot-latest': i === 0 }"></span>
          <div class="timeline-content">
            <span class="timeline-text">
              {{ entry.text }} — {{ formatDisplayDate(entry.date) }}
            </span>
            <div class="hover-action-slot">
              <AppButton variant="secondary-gray" size="xs" @click="router.push(entry.to)">
                Open {{ entry.docCode }}
                <template #icon-right>
                  <ExternalLink :size="14" />
                </template>
              </AppButton>
            </div>
          </div>
        </li>
      </ul>
    </div>

    <!-- ALL PROCUREMENT ALERTS MODAL -->
    <BaseModal
      :show="showAllAlertsModal"
      title="Procurement Alerts"
      :subtitle="`${modalFilteredAlerts.length} item${modalFilteredAlerts.length === 1 ? '' : 's'} awaiting review`"
      size="lg"
      :flush="true"
      @close="showAllAlertsModal = false"
    >
      <div class="modal-alerts-tabs-bar">
        <BaseTabs v-model="alertsModalTab" :tabs="alertsModalTabs" type="rounded" />
      </div>
      <ul class="alert-list modal-alert-list">
        <li
          v-for="item in modalFilteredAlerts"
          :key="item.key"
          class="alert-item"
          @click="showAllAlertsModal = false; router.push(item.to)"
        >
          <div class="alert-text">
            <p class="alert-main">{{ item.title }}</p>
            <p class="alert-sub">{{ item.sub }}</p>
          </div>
          <div class="hover-action-slot" @click.stop>
            <AppButton
              variant="secondary-gray"
              size="xs"
              @click="showAllAlertsModal = false; router.push(item.to)"
            >
              {{ item.actionLabel }}
            </AppButton>
          </div>
        </li>
        <li v-if="modalFilteredAlerts.length === 0" class="alert-item modal-alert-empty">
          <div class="alert-text">
            <p class="alert-sub">No alerts in this category.</p>
          </div>
        </li>
      </ul>
      <template #footer>
        <AppButton variant="secondary-gray" size="sm" @click="showAllAlertsModal = false">
          Close
        </AppButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.procurement-dashboard-page {
  animation: fadeIn 0.4s ease-out;
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
  font-family: var(--qmt-font-family-sans);
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

/* Generic Card (Aligned 1:1 with StockSummary.vue, elevated calm surface) */
.card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  box-shadow: 0 1px 2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.04));
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}
.card:hover {
  border-color: var(--alias-color-border-primary, #d4d4d4);
  box-shadow: 0 4px 14px -4px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.08));
}
.card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}
.card-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 700;
  letter-spacing: 0;
  color: var(--alias-color-text-tertiary, #737373);
  text-transform: uppercase;
  margin: 0;
}
.card-subtitle {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 4px 0 0 0;
}

.btn-more {
  background: none;
  border: none;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
}
.btn-more:hover,
.btn-more.active {
  color: var(--alias-color-icon-secondary, #404040);
  background: var(--alias-color-background-hover, #f5f5f5);
}

/* KPI grid */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
}
@media (max-width: 1100px) { .kpi-grid { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 600px) { .kpi-grid { grid-template-columns: 1fr; } }

/* Split rows */
.split-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  align-items: stretch;
}
@media (max-width: 1024px) { .split-grid { grid-template-columns: 1fr; } }

.analytics-split-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.85fr) minmax(300px, 1fr);
  gap: 20px;
  align-items: stretch;
}
.spend-alerts-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(320px, 1fr);
  gap: 20px;
  align-items: stretch;
}
@media (max-width: 1120px) {
  .analytics-split-grid,
  .spend-alerts-grid {
    grid-template-columns: 1fr;
  }
}

.spend-card {
  display: flex;
  flex-direction: column;
}

.flow-line-chart-card {
  box-shadow: 0 1px 2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.04));
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
  height: 100%;
  box-sizing: border-box;
}
.flow-line-chart-card:hover {
  border-color: var(--alias-color-border-primary, #d4d4d4);
  box-shadow: 0 4px 14px -4px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.08));
}
.flow-filter-btn {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease, border-color 150ms ease;
}
.flow-filter-btn:hover,
.flow-filter-btn.is-active {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
  color: var(--alias-color-icon-secondary, #404040);
}

/* Alerts (Action Button Hidden Until Row Hover) */
.alert-title { display: flex; align-items: center; gap: 8px; }
.alert-bell { color: var(--alias-color-icon-tertiary, #737373); }
.link-view-all {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 500;
  text-decoration: none;
}
.link-view-all:hover { text-decoration: underline; }
.alert-list { list-style: none; margin: 0; padding: 0; }
.alert-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.alert-item:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}
.alert-item:last-child { border-bottom: none; }
.alert-main {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}
.alert-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 3px 0 0 0;
}

/* Hover-Reveal Action Slot */
.hover-action-slot {
  opacity: 0;
  transform: translateX(6px);
  pointer-events: none;
  transition: opacity 0.18s ease, transform 0.18s ease;
  flex-shrink: 0;
}
.alert-item:hover .hover-action-slot,
.alert-item:focus-within .hover-action-slot,
.timeline-item:hover .hover-action-slot,
.timeline-item:focus-within .hover-action-slot {
  opacity: 1;
  transform: translateX(0);
  pointer-events: auto;
}

/* Header Controls */
.header-controls { display: flex; align-items: center; gap: 8px; }
.btn-icon-square {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-icon-square:hover,
.btn-icon-square.active {
  background: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
  color: var(--alias-color-icon-secondary, #404040);
}
.btn-select {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 12px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-select:hover,
.btn-select.active {
  background: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

/* Vertical Column Bar Chart (Consistent Primary Brand Blue Across All Dashboards) */
.chart-body {
  display: flex;
  gap: 12px;
  padding: 24px 24px 16px 24px;
  flex: 1;
  min-height: 296px;
  height: 312px;
}
.chart-y-axis {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-end;
  padding-bottom: 28px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  width: 44px;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
}
.chart-plot {
  position: relative;
  flex: 1;
}
.chart-gridlines {
  position: absolute;
  inset: 0 0 28px 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.chart-gridlines span {
  display: block;
  border-top: 1px dashed var(--alias-color-border-subtle, #e5e5e5);
  height: 0;
}
.bars {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: stretch;
  gap: 28px;
  padding: 0 16px;
}
.bar-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  cursor: pointer;
  min-width: 0;
}
.bar-area {
  position: relative;
  flex: 1;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.bar {
  position: relative;
  width: 100%;
  max-width: 110px;
  background: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  border-radius: 8px 8px 0 0;
  transition:
    height 0.8s cubic-bezier(0.22, 1, 0.36, 1),
    background-color 0.2s ease,
    border-color 0.2s ease;
}
.bar-active {
  z-index: 20;
  background: var(--alias-color-background-brand-blue-subtle, #e1eefd);
  border-color: var(--alias-color-border-brand, #83bff6);
}
.bar-label {
  text-align: center;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  height: 28px;
  line-height: 28px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.bar-tooltip {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  box-shadow: 0 10px 20px -5px var(--qmt-color-shadow-medium, rgba(10, 13, 18, 0.14));
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  white-space: nowrap;
  z-index: 25;
  pointer-events: none;
  animation: tipFade 0.15s ease-out;
}
@keyframes tipFade {
  from { opacity: 0; transform: translate(-50%, 4px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}
.tip-cat { font-size: var(--qmt-font-size-xs, 11px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.tip-val { font-size: var(--qmt-font-size-sm, 13px); font-weight: 700; color: var(--alias-color-text-secondary, #404040); font-variant-numeric: tabular-nums; }
.tip-label { font-size: var(--qmt-font-size-xs, 11px); color: var(--alias-color-text-tertiary, #737373); }

/* Activity Timeline (Transparent Canvas, Secondary First Dot, Tertiary Previous Dots) */
.ledger-section {
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 4px 4px 0 4px;
}
.ledger-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  border: none;
  padding: 0;
}
.ledger-title {
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 700;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}
.ledger-section .card-subtitle {
  color: var(--alias-color-text-tertiary, #737373);
}

.timeline {
  list-style: none;
  padding: 22px 4px 8px 4px;
  margin: 0;
}
.timeline-item {
  position: relative;
  padding: 4px 8px 26px 24px;
  margin-left: -4px;
  border-radius: 8px;
  transition: background-color 0.15s ease;
}
.timeline-item:last-child { padding-bottom: 4px; }
.timeline-item::before {
  content: '';
  position: absolute;
  left: 7px;
  top: 19px;
  bottom: -2px;
  width: 1.5px;
  background: var(--alias-color-border-subtle, #e5e5e5);
}
.timeline-item:last-child::before { display: none; }
.timeline-dot {
  position: absolute;
  left: 3.5px;
  top: 10px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--alias-color-icon-tertiary, #737373);
  transition: background-color 0.25s ease;
}
.timeline-dot-latest {
  background: var(--alias-color-icon-secondary, #404040);
}
.timeline-content {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  min-height: 28px;
}
.timeline-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}
.timeline-item:hover .timeline-text {
  color: var(--alias-color-text-secondary, #404040);
}

/* Top-Anchored Modal (View All Procurement Alerts) */
.qmt-modal-backdrop {
  position: fixed;
  inset: 0;
  background: var(--alias-color-background-overlay, rgba(10, 13, 18, 0.45));
  backdrop-filter: blur(2px);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: var(--qmt-modal-top-offset, clamp(48px, 7vh, 72px)) 24px var(--qmt-modal-bottom-offset, 40px);
  z-index: 9999;
}
.qmt-modal-card {
  width: 100%;
  max-width: 660px;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  box-shadow: 0 20px 30px -10px var(--qmt-color-shadow-strong, rgba(10, 13, 18, 0.2));
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.qmt-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}
.qmt-modal-title {
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}
.btn-modal-close {
  width: 32px;
  height: 32px;
  border-radius: 9999px;
  background: transparent;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.btn-modal-close:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}
.qmt-modal-body {
  padding: 20px 24px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.qmt-modal-footer {
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  background: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  justify-content: flex-end;
}
.modal-alerts-tabs-bar {
  padding: 14px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  overflow-x: auto;
}
.modal-alert-list .alert-item {
  padding: 16px 24px;
}
.modal-alert-empty {
  cursor: default;
}
.modal-alert-empty:hover {
  background-color: transparent;
}

@media (max-width: 768px) {
  .procurement-dashboard-page {
    gap: 16px;
  }

  .card-header {
    padding: 14px 16px;
    flex-wrap: wrap;
    gap: 10px;
  }

  .status-card {
    padding: 16px;
    gap: 16px;
  }

  .distribution-body {
    flex-direction: column;
    align-items: center;
    gap: 16px;
  }

  .donut-wrap {
    width: 172px;
    height: 172px;
  }

  .donut-pct {
    font-size: 22px;
  }

  .donut-pct-label {
    font-size: 10px;
  }

  .legend {
    width: 100%;
    gap: 10px;
  }

  .legend-item {
    font-size: 12.5px;
    gap: 8px;
  }

  .chart-body {
    padding: 18px 14px 12px;
    height: 250px;
  }

  .chart-plot {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }

  .bars {
    min-width: 380px;
    gap: 12px;
    padding: 0 8px;
  }

  .alert-item {
    padding: 12px 16px;
    gap: 10px;
  }

  .hover-action-slot {
    opacity: 1;
    transform: none;
    pointer-events: auto;
  }
}
</style>
