<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import {
  Bell,
  Building2,
  Calendar,
  ChevronDown,
  MoreVertical,
  Filter,
  Check,
  Copy,
  Download,
  RotateCcw,
  ExternalLink,
  X
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import MetricCard from '../../components/MetricCard.vue';
import BadgeGroup from '../../components/BadgeGroup.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/BaseDropdownMenu.vue';
import BaseTabs from '../../components/BaseTabs.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';

import { procurementPlansStore } from './procurementPlanData';
import { purchaseRequisitionsStore } from './purchaseRequisitionData';
import { rfqsStore, awardRecommendationsStore as sourcingAwardsStore } from './sourcingData';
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

const hoveredStatusKey = ref<StatusBucketKey | null>(null);
const hoveredBar = ref<number | null>(null);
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

const centerTarget = computed(() => {
  if (hoveredStatusKey.value) {
    const found = statusData.value.find((s) => s.key === hoveredStatusKey.value);
    if (found) {
      return {
        pct: found.pct,
        label: found.label.toUpperCase()
      };
    }
  }
  const total = statusData.value.reduce((a, b) => a + b.count, 0) || 1;
  const activeCount =
    (statusData.value.find((s) => s.key === 'approved')?.count || 0) +
    (statusData.value.find((s) => s.key === 'issued')?.count || 0);
  return {
    pct: Math.round((activeCount / total) * 100),
    label: 'ON TRACK'
  };
});

const RADIUS = 70;
const CIRC = 2 * Math.PI * RADIUS;

const donutSegments = computed(() => {
  const total = statusData.value.reduce((sum, s) => sum + s.count, 0) || 1;
  let offset = 0;
  return statusData.value.map((s) => {
    const len = (s.count / total) * CIRC;
    const seg = {
      key: s.key,
      color: s.color,
      dashArray: `${len} ${Math.max(0, CIRC - len)}`,
      dashOffset: -offset
    };
    offset += len;
    return seg;
  });
});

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
        sub: `Policy exception waiver · ${formatCompactETB(pex.requested_amount)}`,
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

const entityMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'ent-all',
    label: 'All Entities',
    icon: selectedEntity.value === 'all' ? Check : undefined,
    onClick: () => {
      selectedEntity.value = 'all';
    }
  },
  ...entityChoices.value.map((name) => ({
    key: `ent-${name}`,
    label: name,
    icon: selectedEntity.value === name ? Check : undefined,
    onClick: () => {
      selectedEntity.value = name;
    }
  }))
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
    <!-- Transparent Breadcrumb + Right-Edge Feature Badge Group (Matches StockSummary.vue) -->
    <AppBreadcrumb :items="[{ label: 'Dashboard' }]">
      <template #extra>
        <BaseDropdownMenu :items="entityMenuItems" align="right" minWidth="200px">
          <template #trigger="{ toggle, isOpen }">
            <button type="button" class="btn-select" :class="{ active: isOpen }" @click="toggle">
              <Building2 :size="14" />
              <span>{{ selectedEntityLabel }}</span>
              <ChevronDown :size="14" />
            </button>
          </template>
        </BaseDropdownMenu>

        <BadgeGroup
          badgeLabel="Procurement"
          :message="`${selectedEntityLabel} · ${horizonLabels[selectedHorizon]}`"
          color="success"
          size="md"
          :dot="true"
        />
      </template>
    </AppBreadcrumb>

    <!-- ROW 1: 4 Executive KPI Cards -->
    <div class="kpi-grid">
      <MetricCard
        label="COMMITTED SPEND"
        :value="formatCompactETB(committedSpendEtb)"
        :show-change="true"
        change="11.8%"
        direction="Up"
        sentiment="Positive"
        :comparison="`${activeOrders.length} active orders`"
        :show-menu="false"
      />
      <MetricCard
        label="OPEN SOURCING"
        :value="openSourcingCount"
        :show-supporting-text="true"
        :supporting-text="`${activeAwardReviewsCount} award reviews`"
        :show-menu="false"
      />
      <MetricCard
        label="NEEDS APPROVAL"
        :value="pendingActionTotalCount"
        :show-menu="true"
        @menu-click="alertsModalTab = 'all'; showAllAlertsModal = true"
      />
      <MetricCard
        label="AP HANDOVER"
        :value="formatCompactETB(apHandoverEtb)"
        :show-change="true"
        change="96.4%"
        direction="Up"
        sentiment="Positive"
        :comparison="`${activeHandovers.length} verified handovers`"
        :show-menu="false"
      />
    </div>

    <!-- ROW 2: ORDER STATUS DISTRIBUTION + PROCUREMENT ALERTS -->
    <div class="split-grid">
      <!-- Left: Status Distribution Donut (Emerald-Led Palette) -->
      <div class="card status-card">
        <div class="status-card-header">
          <span class="status-card-title">Purchase Order Status</span>
          <span class="status-card-scope">{{ horizonLabels[selectedHorizon] }}</span>
        </div>
        <div class="distribution-body">
          <div class="donut-wrap">
            <svg class="donut" viewBox="0 0 208 208">
              <circle class="donut-track" cx="104" cy="104" :r="RADIUS" />
              <circle
                v-for="seg in donutSegments"
                :key="seg.key"
                cx="104"
                cy="104"
                :r="RADIUS"
                :stroke="seg.color"
                :stroke-dasharray="seg.dashArray"
                :stroke-dashoffset="seg.dashOffset"
                class="donut-segment"
                :class="{
                  'is-dimmed': hoveredStatusKey !== null && hoveredStatusKey !== seg.key,
                  'is-hovered': hoveredStatusKey === seg.key
                }"
                @mouseenter="hoveredStatusKey = seg.key"
                @mouseleave="hoveredStatusKey = null"
              />
            </svg>
            <div class="donut-center">
              <span class="donut-pct">{{ centerTarget.pct }}%</span>
              <span class="donut-pct-label">{{ centerTarget.label }}</span>
            </div>
          </div>

          <ul class="legend">
            <li
              v-for="s in statusData"
              :key="s.key"
              class="legend-item"
              :class="{ 'is-hovered': hoveredStatusKey === s.key }"
              @mouseenter="hoveredStatusKey = s.key"
              @mouseleave="hoveredStatusKey = null"
            >
              <div class="legend-item-left">
                <span class="legend-dot" :style="{ backgroundColor: s.color }"></span>
                <span class="legend-label">{{ s.label }}</span>
              </div>
              <span class="legend-value">{{ s.count.toLocaleString() }} - {{ s.pct }}%</span>
            </li>
          </ul>
        </div>
      </div>

      <!-- Right: Procurement Alerts (Action Button Appears on Hover) -->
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
            v-for="item in allAttentionItems.slice(0, 3)"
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

    <!-- ROW 3: PROCUREMENT SPEND ANALYSIS (Brand-Blue Bars + Hover Tooltip) -->
    <div class="card">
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
    <Teleport to="body">
      <div
        v-if="showAllAlertsModal"
        class="qmt-modal-backdrop"
        @click.self="showAllAlertsModal = false"
      >
        <div class="qmt-modal-card" role="dialog" aria-modal="true">
          <div class="qmt-modal-header">
            <h3 class="qmt-modal-title">Procurement Alerts</h3>
            <button
              type="button"
              class="btn-modal-close"
              aria-label="Close"
              @click="showAllAlertsModal = false"
            >
              <X :size="16" />
            </button>
          </div>
          <div class="qmt-modal-body">
            <BaseTabs v-model="alertsModalTab" :tabs="alertsModalTabs" type="rounded" />
            <ul class="alert-list modal-alert-border">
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
              <li v-if="modalFilteredAlerts.length === 0" class="alert-item">
                <div class="alert-text">
                  <p class="alert-sub">No alerts in this category.</p>
                </div>
              </li>
            </ul>
          </div>
          <div class="qmt-modal-footer">
            <AppButton variant="secondary-gray" size="sm" @click="showAllAlertsModal = false">
              Close
            </AppButton>
          </div>
        </div>
      </div>
    </Teleport>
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

/* Generic Card (Aligned 1:1 with StockSummary.vue) */
.card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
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

/* Split row */
.split-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}
@media (max-width: 1024px) { .split-grid { grid-template-columns: 1fr; } }

/* Distribution Card (Thick-Ring Donut) */
.status-card {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.status-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}
.status-card-title {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  text-transform: uppercase;
  color: var(--alias-color-text-secondary, #404040);
  letter-spacing: 0;
}
.status-card-scope {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  text-transform: uppercase;
  color: var(--alias-color-text-tertiary, #737373);
  letter-spacing: 0;
}
.distribution-body {
  display: flex;
  align-items: center;
  gap: 24px;
  width: 100%;
}
.donut-wrap {
  position: relative;
  width: 208px;
  height: 208px;
  flex-shrink: 0;
}
.donut {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}
.donut-track {
  fill: none;
  stroke: var(--alias-color-border-subtle, #e5e5e5);
  stroke-width: 34;
}
.donut-segment {
  fill: none;
  stroke-width: 34;
  stroke-linecap: butt;
  cursor: pointer;
  transition:
    stroke-dasharray 0.8s cubic-bezier(0.22, 1, 0.36, 1),
    stroke-dashoffset 0.8s cubic-bezier(0.22, 1, 0.36, 1),
    stroke-width 0.25s ease,
    opacity 0.25s ease;
}
.donut-segment.is-hovered {
  stroke-width: 38;
}
.donut-segment.is-dimmed {
  opacity: 0.3;
}
.donut-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}
.donut-pct {
  font-size: var(--qmt-font-size-3xl, 26px);
  font-weight: 700;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1;
  letter-spacing: 0;
  font-variant-numeric: tabular-nums;
}
.donut-pct-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  letter-spacing: 0;
  color: var(--alias-color-text-tertiary, #737373);
  text-transform: uppercase;
  margin-top: 4px;
}

.legend {
  list-style: none;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 0;
  margin: 0;
}
.legend-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  cursor: pointer;
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.legend-item.is-hovered {
  transform: translateX(2px);
}
.legend-item.is-hovered .legend-label,
.legend-item.is-hovered .legend-value {
  color: var(--alias-color-text-secondary, #404040);
}
.legend-item-left {
  display: flex;
  align-items: center;
  gap: 8px;
}
.legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.legend-label {
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  transition: color 0.15s ease;
}
.legend-value {
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  font-variant-numeric: tabular-nums;
  transition: color 0.15s ease;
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
  padding: 28px 24px 16px 24px;
  height: 360px;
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
.modal-alert-border {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  overflow: hidden;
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
