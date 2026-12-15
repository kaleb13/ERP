<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  ShoppingCart,
  Megaphone,
  Clock,
  Send,
  Building2,
  Calendar,
  ChevronDown,
  MoreVertical,
  Filter,
  Check,
  Copy,
  Download,
  RotateCcw,
  ExternalLink
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import MetricCard from '../../components/MetricCard.vue';
import BaseBadge, { type BadgeColor } from '../../components/BaseBadge.vue';
import BaseAvatar from '../../components/BaseAvatar.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/BaseDropdownMenu.vue';
import UnderlineTabs, { type UnderlineTabItem } from '../../components/UnderlineTabs.vue';
import MoneyValue from '../../components/MoneyValue.vue';
import { BarChart, LineChart, PieChart, type PieChartSlice } from '../../components/charts';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';

import { procurementPlansStore } from './procurementPlanData';
import { purchaseRequisitionsStore } from './purchaseRequisitionData';
import { rfqsStore, awardRecommendationsStore as sourcingAwardsStore } from './sourcingData';
import { purchaseOrdersStore, type PurchaseOrderStatus } from './purchaseOrderData';
import { goodsReceiptsStore, type GoodsReceiptStatus } from './goodsReceiptData';
import {
  supplierInvoicesStore,
  invoiceMatchesStore,
  matchExceptionsStore,
  apHandoversStore
} from './invoiceMatchingData';
import { suppliersStore, getEligibilityBadgeColor } from './supplierData';
import { supplierRegistrationsStore } from './supplierRegistrationData';
import { policyExceptionsStore } from './policyExceptionData';
import { supplierImprovementActionsStore } from './supplierPerformanceData';

const router = useRouter();
const { toast } = useToast();

// ─── Top Bar Scope & Window Controls ─────────────────────────────────────────

type HorizonKey = 'fy' | 'quarter' | 'month';

const selectedEntity = ref<string>('all');
const selectedHorizon = ref<HorizonKey>('fy');

const horizonLabels: Record<HorizonKey, string> = {
  fy: 'FY 2026/27',
  quarter: 'This Quarter',
  month: 'This Month'
};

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

const horizonMenuItems = computed<DropdownMenuItem[]>(() =>
  (['fy', 'quarter', 'month'] as HorizonKey[]).map((key) => ({
    key: `hz-${key}`,
    label: horizonLabels[key],
    icon: selectedHorizon.value === key ? Check : undefined,
    onClick: () => {
      selectedHorizon.value = key;
    }
  }))
);

const topMoreMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'export-summary',
    label: 'Export Summary',
    icon: Download,
    onClick: () => {
      exportDashboardCsv();
    }
  },
  {
    key: 'reset-scope',
    label: 'Reset Filters',
    icon: RotateCcw,
    onClick: () => {
      selectedEntity.value = 'all';
      selectedHorizon.value = 'fy';
      attentionTab.value = 'all';
      snapshotTab.value = 'orders';
      toast.info('Dashboard scope reset to All Entities.');
    }
  }
]);

// ─── Scope Helpers & Currency Normalization ──────────────────────────────────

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

function formatCompactEtb(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) return `ETB ${(amount / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `ETB ${(amount / 1_000).toFixed(1)}K`;
  return `ETB ${Math.round(amount).toLocaleString('en-US')}`;
}

const horizonFactor = computed(() => {
  if (selectedHorizon.value === 'quarter') return 0.42;
  if (selectedHorizon.value === 'month') return 0.16;
  return 1;
});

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

const activeSuppliers = computed(() =>
  suppliersStore.value.filter((s) => matchesEntityName(s.entity_name))
);

// ─── Row 1: 4 Executive KPI Cards (Bare on #FAFAFA Canvas) ───────────────────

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

// ─── Row 2: LineChart (Spend & Invoicing) + PieChart (Spend by Category) ─────

const trendCategories = computed(() => {
  if (selectedHorizon.value === 'month') return ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'];
  if (selectedHorizon.value === 'quarter') return ['Oct', 'Nov', 'Dec'];
  return ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
});

const trendSeries = computed(() => {
  const basePoMillions = Math.max(2.4, committedSpendEtb.value / 1_000_000);
  const baseInvMillions = Math.max(1.6, apHandoverEtb.value / 1_000_000);

  const weights =
    selectedHorizon.value === 'month'
      ? [0.21, 0.27, 0.24, 0.28]
      : selectedHorizon.value === 'quarter'
      ? [0.3, 0.34, 0.36]
      : [0.13, 0.15, 0.16, 0.18, 0.17, 0.21];

  return [
    {
      name: 'Committed Orders',
      data: weights.map((w) => Number((basePoMillions * w).toFixed(2)))
    },
    {
      name: 'Matched Invoices',
      data: weights.map((w, idx) =>
        Number((baseInvMillions * w * (0.86 + idx * 0.02)).toFixed(2))
      )
    }
  ];
});

const formatMillionsTick = (val: number) => `ETB ${val.toFixed(2)}M`;

const categorySpendSlices = computed<PieChartSlice[]>(() => {
  const totals = new Map<string, number>();
  for (const po of activeOrders.value) {
    if (po.status === 'draft') continue;
    const cat = (po.category_name || 'General').trim();
    const shortCat =
      cat.length > 22 ? cat.split(/[&,/]/)[0].trim() : cat;
    const amt = toEtb(po.grand_total, po.currency_code, po.exchange_rate) * horizonFactor.value;
    totals.set(shortCat, (totals.get(shortCat) || 0) + amt);
  }
  return Array.from(totals.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({
      label,
      value: Math.round(value)
    }));
});

// ─── Row 3 Left: Horizontal BarChart (Pipeline Volume by Stage) ──────────────

const pipelineCategories = [
  'Requisitions',
  'Tenders',
  'Orders',
  'Receipts',
  'Matches',
  'Handovers'
];

const pipelineSeries = computed(() => [
  {
    name: 'Documents',
    data: [
      activeRequisitions.value.length,
      activeRfqs.value.length,
      activeOrders.value.length,
      activeReceipts.value.length,
      activeMatches.value.length,
      activeHandovers.value.length
    ]
  }
]);

// ─── Row 3 Right: Needs Attention Queue (UnderlineTabs + Flush Table) ────────

type AttentionBucket = 'all' | 'approvals' | 'sourcing' | 'matching' | 'compliance';

interface AttentionQueueItem {
  key: string;
  bucket: Exclude<AttentionBucket, 'all'>;
  code: string;
  title: string;
  stageLabel: string;
  date: string | null;
  amount: number | null;
  currency: string;
  statusLabel: string;
  statusColor: BadgeColor;
  to: string;
}

const attentionTab = ref<AttentionBucket>('all');

const allAttentionItems = computed<AttentionQueueItem[]>(() => {
  const items: AttentionQueueItem[] = [];

  // 1. Purchase Requisitions awaiting review/approval
  for (const pr of activeRequisitions.value) {
    if (['submitted', 'under_review', 'returned'].includes(pr.requisition_status_lookup_value_id)) {
      items.push({
        key: `pr-${pr.id}`,
        bucket: 'approvals',
        code: pr.requisition_number,
        title: pr.title,
        stageLabel: 'Requisition',
        date: pr.required_date,
        amount: pr.estimated_total || null,
        currency: pr.currency_id || 'ETB',
        statusLabel:
          pr.requisition_status_lookup_value_id === 'returned'
            ? 'Returned'
            : 'Needs Review',
        statusColor: 'warning',
        to: `/procurement/requisitions/${pr.id}`
      });
    }
  }

  // 2. Purchase Orders pending approval
  for (const po of activeOrders.value) {
    if (po.status === 'pending_approval') {
      items.push({
        key: `po-${po.id}`,
        bucket: 'approvals',
        code: po.order_number,
        title: po.supplier_name,
        stageLabel: 'Order',
        date: po.order_date,
        amount: po.grand_total,
        currency: po.currency_code,
        statusLabel: 'Pending Approval',
        statusColor: 'warning',
        to: `/procurement/orders/${po.id}`
      });
    }
  }

  // 3. Open / Under Evaluation RFQs & Tenders
  for (const rfq of activeRfqs.value) {
    if (['issued', 'open', 'closed', 'under_evaluation'].includes(rfq.rfq_status_lookup_value_id)) {
      const st = rfq.rfq_status_lookup_value_id;
      items.push({
        key: `rfq-${rfq.id}`,
        bucket: 'sourcing',
        code: rfq.rfq_number,
        title: rfq.title,
        stageLabel: rfq.is_public ? 'Tender' : 'RFQ',
        date: rfq.closing_at,
        amount: rfq.estimated_value || null,
        currency: rfq.currency_id || 'ETB',
        statusLabel:
          st === 'under_evaluation'
            ? 'Evaluating'
            : st === 'closed'
            ? 'Bid Opening'
            : 'Open Bidding',
        statusColor: st === 'under_evaluation' ? 'indigo' : 'primary',
        to: `/procurement/rfqs/${rfq.id}`
      });
    }
  }

  // 4. Invoice Match Exceptions & Unmatched Invoices
  for (const match of activeMatches.value) {
    if (match.result === 'exception' || match.result === 'failed') {
      items.push({
        key: `im-${match.id}`,
        bucket: 'matching',
        code: match.match_number,
        title: match.supplier_name,
        stageLabel: 'Invoice Match',
        date: match.matched_at,
        amount: match.invoiced_amount,
        currency: 'ETB',
        statusLabel: 'Variance Hold',
        statusColor: 'error',
        to: `/procurement/invoice-matches/${match.id}`
      });
    }
  }

  // 5. Policy Exceptions, Supplier Registrations & Open Improvement Actions
  for (const pex of policyExceptionsStore.value) {
    if (pex.state === 'active' && pex.policy_exception_status_lookup_value_id === 'submitted') {
      items.push({
        key: `pex-${pex.id}`,
        bucket: 'compliance',
        code: pex.exception_number,
        title: pex.source_document_title,
        stageLabel: 'Policy Waiver',
        date: pex.submitted_at,
        amount: pex.requested_amount,
        currency: pex.currency_id || 'ETB',
        statusLabel: 'Needs Review',
        statusColor: 'warning',
        to: `/procurement/policy-exceptions/${pex.id}`
      });
    }
  }

  for (const reg of supplierRegistrationsStore.value) {
    if (
      reg.state === 'active' &&
      ['pending_verification', 'pending_review'].includes(reg.status)
    ) {
      items.push({
        key: `reg-${reg.id}`,
        bucket: 'compliance',
        code: reg.registration_number,
        title: reg.legal_name,
        stageLabel: 'Onboarding',
        date: reg.submitted_at,
        amount: null,
        currency: 'ETB',
        statusLabel: 'Verification',
        statusColor: 'blue',
        to: `/procurement/supplier-registrations/${reg.id}`
      });
    }
  }

  for (const sia of supplierImprovementActionsStore.value) {
    if (sia.state === 'active' && !['verified', 'closed', 'cancelled'].includes(sia.status)) {
      items.push({
        key: `sia-${sia.id}`,
        bucket: 'compliance',
        code: sia.action_number,
        title: sia.supplier_name,
        stageLabel: 'Remediation',
        date: sia.due_date,
        amount: null,
        currency: 'ETB',
        statusLabel: 'Open Action',
        statusColor: 'indigo',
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

const attentionTabs = computed<UnderlineTabItem<AttentionBucket>[]>(() => {
  const list = allAttentionItems.value;
  const countOf = (b: Exclude<AttentionBucket, 'all'>) =>
    list.filter((i) => i.bucket === b).length;
  return [
    {
      id: 'all',
      label: 'All',
      count: list.length,
      countColor: list.length > 0 ? 'warning' : undefined
    },
    { id: 'approvals', label: 'Approvals', count: countOf('approvals') },
    { id: 'sourcing', label: 'Sourcing', count: countOf('sourcing') },
    { id: 'matching', label: 'Matching', count: countOf('matching') },
    { id: 'compliance', label: 'Compliance', count: countOf('compliance') }
  ];
});

const visibleAttentionRows = computed(() => {
  const list =
    attentionTab.value === 'all'
      ? allAttentionItems.value
      : allAttentionItems.value.filter((i) => i.bucket === attentionTab.value);
  return list.slice(0, 6);
});

// ─── Row 4: Operations Snapshot Card (Orders | Suppliers | Receipts) ─────────

type SnapshotTab = 'orders' | 'suppliers' | 'receipts';
const snapshotTab = ref<SnapshotTab>('orders');

const snapshotTabs = computed<UnderlineTabItem<SnapshotTab>[]>(() => [
  { id: 'orders', label: 'Orders', count: activeOrders.value.length },
  { id: 'suppliers', label: 'Suppliers', count: activeSuppliers.value.length },
  { id: 'receipts', label: 'Receipts', count: activeReceipts.value.length }
]);

const snapshotDirectoryRoute = computed(() => {
  if (snapshotTab.value === 'suppliers') return '/procurement/suppliers';
  if (snapshotTab.value === 'receipts') return '/procurement/receipts';
  return '/procurement/orders';
});

const snapshotDirectoryLabel = computed(() => {
  if (snapshotTab.value === 'suppliers') return 'Supplier Hub';
  if (snapshotTab.value === 'receipts') return 'All Receipts';
  return 'All Orders';
});

const recentOrders = computed(() =>
  [...activeOrders.value]
    .sort((a, b) => (b.order_date || '').localeCompare(a.order_date || ''))
    .slice(0, 6)
);

const topSuppliers = computed(() => {
  const spendBySupplier = new Map<number, { orders: number; spendEtb: number }>();
  for (const po of activeOrders.value) {
    if (po.status === 'draft') continue;
    const prev = spendBySupplier.get(po.supplier_id) || { orders: 0, spendEtb: 0 };
    prev.orders += 1;
    prev.spendEtb += toEtb(po.grand_total, po.currency_code, po.exchange_rate) * horizonFactor.value;
    spendBySupplier.set(po.supplier_id, prev);
  }

  return activeSuppliers.value
    .map((sup) => {
      const agg = spendBySupplier.get(sup.id) || {
        orders: sup.linked_counts.purchase_orders,
        spendEtb: sup.linked_counts.purchase_orders * 485000 * horizonFactor.value
      };
      return {
        supplier: sup,
        orderCount: agg.orders,
        spendEtb: Math.round(agg.spendEtb),
        scoreText: sup.scorecard ? `${sup.scorecard.overall_score.toFixed(1)} / 100` : '—'
      };
    })
    .sort((a, b) => b.spendEtb - a.spendEtb)
    .slice(0, 6);
});

const recentReceipts = computed(() =>
  [...activeReceipts.value]
    .sort((a, b) => (b.received_at || '').localeCompare(a.received_at || ''))
    .slice(0, 6)
);

function getPoStatusBadge(status: PurchaseOrderStatus): { label: string; color: BadgeColor } {
  switch (status) {
    case 'approved':
      return { label: 'Approved', color: 'success' };
    case 'issued':
      return { label: 'Issued', color: 'primary' };
    case 'acknowledged':
      return { label: 'Acknowledged', color: 'indigo' };
    case 'partially_received':
      return { label: 'Partial Receipt', color: 'blue' };
    case 'fully_received':
    case 'closed':
      return { label: 'Received', color: 'success' };
    case 'partially_invoiced':
      return { label: 'Invoiced', color: 'purple' };
    case 'pending_approval':
      return { label: 'Pending Approval', color: 'warning' };
    case 'short_closed':
      return { label: 'Short Closed', color: 'warning' };
    case 'cancelled':
      return { label: 'Cancelled', color: 'error' };
    default:
      return { label: 'Draft', color: 'warning' };
  }
}

function getGrnStatusBadge(status: GoodsReceiptStatus): { label: string; color: BadgeColor } {
  switch (status) {
    case 'posted':
    case 'accepted':
      return { label: status === 'posted' ? 'Posted' : 'Accepted', color: 'success' };
    case 'inspected':
      return { label: 'Inspected', color: 'indigo' };
    case 'partially_accepted':
      return { label: 'Partial', color: 'blue' };
    case 'pending_inspection':
    case 'received':
      return { label: status === 'pending_inspection' ? 'In Inspection' : 'Received', color: 'primary' };
    case 'rejected':
    case 'cancelled':
      return { label: status === 'rejected' ? 'Rejected' : 'Cancelled', color: 'error' };
    default:
      return { label: 'Draft', color: 'warning' };
  }
}

function formatEligibilityLabel(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' ');
}

// ─── Row 5: Canonical Transparent-Canvas Activity Log (Figma 10679:31692) ────

type ActivityCategory = 'all' | 'orders' | 'sourcing' | 'invoicing';

interface DashboardActivityEntry {
  id: string;
  category: Exclude<ActivityCategory, 'all'>;
  text: string;
  date: string;
  docCode: string;
  to: string;
}

const activityFilter = ref<ActivityCategory>('all');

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
    .slice(0, 7);
});

const filteredActivityEntries = computed(() =>
  activityFilter.value === 'all'
    ? allActivityEntries.value
    : allActivityEntries.value.filter((e) => e.category === activityFilter.value)
);

const activityFilterItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'af-all',
    label: 'All Activity',
    icon: activityFilter.value === 'all' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'all';
    }
  },
  {
    key: 'af-orders',
    label: 'Orders & Receipts',
    icon: activityFilter.value === 'orders' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'orders';
    }
  },
  {
    key: 'af-sourcing',
    label: 'Sourcing & Tenders',
    icon: activityFilter.value === 'sourcing' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'sourcing';
    }
  },
  {
    key: 'af-invoicing',
    label: 'Matching & Handovers',
    icon: activityFilter.value === 'invoicing' ? Check : undefined,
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
  }
]);

function exportDashboardCsv() {
  const rows = [
    ['Metric', 'Value'],
    ['Scope', selectedEntityLabel.value],
    ['Window', horizonLabels[selectedHorizon.value]],
    ['Committed Spend (ETB)', String(committedSpendEtb.value)],
    ['Open Sourcing', String(openSourcingCount.value)],
    ['Needs Approval', String(pendingActionTotalCount.value)],
    ['AP Handover (ETB)', String(apHandoverEtb.value)]
  ];
  const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'procurement-dashboard-summary.csv';
  link.click();
  URL.revokeObjectURL(url);
  toast.success('Exported procurement dashboard summary.');
}
</script>

<template>
  <div class="dashboard-page">
    <!-- Transparent Top Bar on #FAFAFA Canvas (Zero Card Wrapper) -->
    <div class="dashboard-top-bar">
      <AppBreadcrumb :items="[{ label: 'Dashboard' }]" :noMargin="true" />

      <div class="top-bar-controls">
        <BaseDropdownMenu :items="entityMenuItems" align="right" minWidth="200px">
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="sm" @click="toggle">
              <template #icon-left><Building2 :size="15" /></template>
              {{ selectedEntityLabel }}
              <template #icon-right><ChevronDown :size="14" /></template>
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <BaseDropdownMenu :items="horizonMenuItems" align="right" minWidth="168px">
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="sm" @click="toggle">
              <template #icon-left><Calendar :size="15" /></template>
              {{ horizonLabels[selectedHorizon] }}
              <template #icon-right><ChevronDown :size="14" /></template>
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <BaseDropdownMenu :items="topMoreMenuItems" align="right" minWidth="176px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="sm"
              :iconOnly="true"
              aria-label="Dashboard options"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>

    <!-- ROW 1: 4 Executive KPI Cards Bare on #FAFAFA Canvas (Above-the-Metrics Rule) -->
    <div class="metrics-grid">
      <MetricCard
        label="Committed Spend"
        :value="formatCompactEtb(committedSpendEtb)"
        :subtext="`${activeOrders.length} active purchase orders`"
        trend="+11.8%"
        trendType="up"
        :icon="ShoppingCart"
        :show-menu="false"
      />
      <MetricCard
        label="Open Sourcing"
        :value="openSourcingCount"
        :subtext="`${activeAwardReviewsCount} award reviews in progress`"
        :icon="Megaphone"
        :show-menu="false"
      />
      <MetricCard
        label="Needs Approval"
        :value="pendingActionTotalCount"
        subtext="Approvals, matches, waivers"
        :icon="Clock"
        :show-menu="false"
      />
      <MetricCard
        label="AP Handover"
        :value="formatCompactEtb(apHandoverEtb)"
        :subtext="`${activeHandovers.length} verified invoice handovers`"
        trend="96.4%"
        trendType="up"
        :icon="Send"
        :show-menu="false"
      />
    </div>

    <!-- ROW 2: Spend & Invoicing LineChart + Category Spend Donut PieChart -->
    <div class="charts-pair-primary">
      <LineChart
        title="Spend Velocity"
        subtitle="Committed orders compared with matched supplier invoices (ETB Millions)"
        :categories="trendCategories"
        :series="trendSeries"
        variant="area"
        palette="brand"
        :value-formatter="formatMillionsTick"
        :height="232"
      >
        <template #actions>
          <AppButton
            variant="secondary-gray"
            size="sm"
            @click="router.push('/procurement/orders')"
          >
            Orders
          </AppButton>
        </template>
      </LineChart>

      <PieChart
        title="Category Spend"
        subtitle="Committed order share across categories"
        :slices="categorySpendSlices"
        variant="donut"
        palette="brand"
        center-label="Committed"
        :center-value="formatCompactEtb(committedSpendEtb)"
        :value-formatter="formatCompactEtb"
        :size="176"
      />
    </div>

    <!-- ROW 3: End-to-End Pipeline Volume + Needs Attention Action Queue -->
    <div class="charts-pair-secondary">
      <BarChart
        title="Pipeline Stages"
        subtitle="Active documents across Source-to-Pay"
        :categories="pipelineCategories"
        :series="pipelineSeries"
        orientation="horizontal"
        layout="single"
        palette="brand"
        :show-values="true"
        :height="252"
      />

      <section class="dashboard-card flush-table-card">
        <div class="card-top-header">
          <div class="card-heading-stack">
            <h2 class="section-title">Needs Attention</h2>
            <p class="section-subtitle">
              Items awaiting approval, bid evaluation, variance review, or onboarding
            </p>
          </div>
        </div>

        <div class="tabs-pad">
          <UnderlineTabs
            v-model="attentionTab"
            :tabs="attentionTabs"
            size="sm"
            color="brand"
            :show-bottom-border="false"
          />
        </div>

        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Document</th>
              <th>Stage</th>
              <th>Date</th>
              <th>Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="visibleAttentionRows.length === 0">
              <td colspan="5" class="empty-table-cell">
                No pending items in this queue.
              </td>
            </tr>
            <tr
              v-for="item in visibleAttentionRows"
              :key="item.key"
              class="clickable-row"
              @click="router.push(item.to)"
            >
              <td class="td-lead">
                <div class="cell-stack">
                  <span class="cell-primary tabular-nums">{{ item.code }}</span>
                  <span class="cell-sub">{{ item.title }}</span>
                </div>
              </td>
              <td class="cell-nowrap">
                <span class="cell-muted">{{ item.stageLabel }}</span>
              </td>
              <td class="cell-nowrap">
                <span class="cell-muted">
                  {{ item.date ? formatDisplayDate(item.date) : '—' }}
                </span>
              </td>
              <td class="cell-nowrap tabular-nums">
                <span v-if="item.amount !== null" class="cell-muted">
                  <MoneyValue :amount="item.amount" :currency="item.currency" />
                </span>
                <span v-else class="cell-muted">—</span>
              </td>
              <td class="cell-nowrap">
                <BaseBadge :color="item.statusColor" size="sm">
                  {{ item.statusLabel }}
                </BaseBadge>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>

    <!-- ROW 4: Full-Width Operations Snapshot (Orders | Suppliers | Receipts) -->
    <section class="dashboard-card flush-table-card">
      <div class="card-top-header">
        <div class="card-heading-stack">
          <h2 class="section-title">Operations Snapshot</h2>
          <p class="section-subtitle">
            Recent purchase orders, top committed suppliers, and warehouse goods receipts
          </p>
        </div>

        <AppButton
          variant="secondary-gray"
          size="sm"
          @click="router.push(snapshotDirectoryRoute)"
        >
          {{ snapshotDirectoryLabel }}
          <template #icon-right><ExternalLink :size="14" /></template>
        </AppButton>
      </div>

      <div class="tabs-pad">
        <UnderlineTabs
          v-model="snapshotTab"
          :tabs="snapshotTabs"
          size="sm"
          color="brand"
          :show-bottom-border="false"
        />
      </div>

      <!-- TAB 1: ORDERS -->
      <table v-if="snapshotTab === 'orders'" class="erp-table">
        <thead>
          <tr>
            <th class="th-lead">Order</th>
            <th>Supplier</th>
            <th>Method</th>
            <th>Delivery</th>
            <th>Amount</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="recentOrders.length === 0">
            <td colspan="6" class="empty-table-cell">No active purchase orders found.</td>
          </tr>
          <tr
            v-for="po in recentOrders"
            :key="po.id"
            class="clickable-row"
            @click="router.push(`/procurement/orders/${po.id}`)"
          >
            <td class="td-lead">
              <div class="cell-stack">
                <span class="cell-primary tabular-nums">{{ po.order_number }}</span>
                <span class="cell-sub">{{ po.category_name }}</span>
              </div>
            </td>
            <td>
              <span class="cell-muted">{{ po.supplier_name }}</span>
            </td>
            <td class="cell-nowrap">
              <span class="cell-muted">{{ po.purchase_method_name }}</span>
            </td>
            <td class="cell-nowrap">
              <span class="cell-muted">
                {{
                  po.expected_delivery_date
                    ? formatDisplayDate(po.expected_delivery_date)
                    : formatDisplayDate(po.order_date)
                }}
              </span>
            </td>
            <td class="cell-nowrap tabular-nums">
              <span class="cell-muted">
                <MoneyValue :amount="po.grand_total" :currency="po.currency_code" />
              </span>
            </td>
            <td class="cell-nowrap">
              <BaseBadge :color="getPoStatusBadge(po.status).color" size="sm">
                {{ getPoStatusBadge(po.status).label }}
              </BaseBadge>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- TAB 2: SUPPLIERS -->
      <table v-else-if="snapshotTab === 'suppliers'" class="erp-table">
        <thead>
          <tr>
            <th class="th-lead">Supplier</th>
            <th>Origin</th>
            <th>Orders</th>
            <th>Committed</th>
            <th>Score</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="topSuppliers.length === 0">
            <td colspan="6" class="empty-table-cell">No suppliers found for this scope.</td>
          </tr>
          <tr
            v-for="row in topSuppliers"
            :key="row.supplier.id"
            class="clickable-row"
            @click="router.push(`/procurement/suppliers/${row.supplier.id}`)"
          >
            <td class="td-lead">
              <div class="supplier-lead-cell">
                <BaseAvatar
                  :src="row.supplier.logo_url"
                  :name="row.supplier.legal_name"
                  size="sm"
                  bordered
                />
                <div class="cell-stack">
                  <span class="cell-primary">{{ row.supplier.legal_name }}</span>
                  <span class="cell-sub tabular-nums">{{ row.supplier.code }}</span>
                </div>
              </div>
            </td>
            <td class="cell-nowrap">
              <span class="cell-muted">
                {{ row.supplier.origin === 'foreign' ? 'Foreign' : 'Local' }}
              </span>
            </td>
            <td class="cell-nowrap tabular-nums">
              <span class="cell-muted">{{ row.orderCount }}</span>
            </td>
            <td class="cell-nowrap tabular-nums">
              <span class="cell-muted">
                <MoneyValue :amount="row.spendEtb" currency="ETB" />
              </span>
            </td>
            <td class="cell-nowrap tabular-nums">
              <span class="cell-muted">{{ row.scoreText }}</span>
            </td>
            <td class="cell-nowrap">
              <BaseBadge
                :color="getEligibilityBadgeColor(row.supplier.eligibility_status)"
                size="sm"
              >
                {{ formatEligibilityLabel(row.supplier.eligibility_status) }}
              </BaseBadge>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- TAB 3: RECEIPTS -->
      <table v-else class="erp-table">
        <thead>
          <tr>
            <th class="th-lead">Receipt</th>
            <th>Supplier</th>
            <th>Location</th>
            <th>Received</th>
            <th>Lines</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="recentReceipts.length === 0">
            <td colspan="6" class="empty-table-cell">No goods receipts recorded yet.</td>
          </tr>
          <tr
            v-for="grn in recentReceipts"
            :key="grn.id"
            class="clickable-row"
            @click="router.push(`/procurement/receipts/${grn.id}`)"
          >
            <td class="td-lead">
              <div class="cell-stack">
                <span class="cell-primary tabular-nums">{{ grn.receipt_number }}</span>
                <span class="cell-sub tabular-nums">{{ grn.purchase_order_number }}</span>
              </div>
            </td>
            <td>
              <span class="cell-muted">{{ grn.supplier_name }}</span>
            </td>
            <td>
              <span class="cell-muted">{{ grn.location_name }}</span>
            </td>
            <td class="cell-nowrap">
              <span class="cell-muted">{{ formatDisplayDate(grn.received_at) }}</span>
            </td>
            <td class="cell-nowrap tabular-nums">
              <span class="cell-muted">{{ grn.lines.length }}</span>
            </td>
            <td class="cell-nowrap">
              <BaseBadge :color="getGrnStatusBadge(grn.status).color" size="sm">
                {{ getGrnStatusBadge(grn.status).label }}
              </BaseBadge>
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <!-- ROW 5: Canonical Transparent-Canvas Activity Log (Figma 10679:31692) -->
    <section class="activity-section">
      <div class="activity-header">
        <h2 class="activity-title">Activity Log</h2>
        <div class="activity-actions">
          <BaseDropdownMenu :items="activityFilterItems" align="right" minWidth="196px">
            <template #trigger="{ toggle }">
              <AppButton
                variant="secondary-gray"
                size="md"
                :iconOnly="true"
                aria-label="Filter activity log"
                @click="toggle"
              >
                <Filter :size="16" />
              </AppButton>
            </template>
          </BaseDropdownMenu>

          <BaseDropdownMenu :items="activityMoreItems" align="right" minWidth="196px">
            <template #trigger="{ toggle }">
              <AppButton
                variant="secondary-gray"
                size="md"
                :iconOnly="true"
                aria-label="Activity log options"
                @click="toggle"
              >
                <MoreVertical :size="16" />
              </AppButton>
            </template>
          </BaseDropdownMenu>
        </div>
      </div>

      <div v-if="filteredActivityEntries.length === 0" class="activity-empty">
        No procurement activity entries match the selected filter.
      </div>
      <div v-else class="activity-timeline">
        <div
          v-for="(entry, idx) in filteredActivityEntries"
          :key="entry.id"
          class="activity-row"
        >
          <div class="activity-track">
            <span
              class="activity-dot"
              :class="{ 'activity-dot--current': idx === 0 }"
            ></span>
            <span
              v-if="idx < filteredActivityEntries.length - 1"
              class="activity-connector"
            ></span>
          </div>
          <p class="activity-text">
            {{ entry.text }} — {{ formatDisplayDate(entry.date) }}
            <span class="activity-inline-actions">
              <AppButton
                variant="secondary-gray"
                size="sm"
                @click="router.push(entry.to)"
              >
                Open {{ entry.docCode }}
                <template #icon-right><ExternalLink :size="13" /></template>
              </AppButton>
            </span>
          </p>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.dashboard-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  font-family: var(--qmt-font-family-sans);
}

/* Transparent Canvas Top Bar (Zero Card Container) */
.dashboard-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
}

.top-bar-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

/* Row 1: 4 Bare MetricCards on #FAFAFA Canvas */
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

/* Row 2 & Row 3: Two-Column Analytics & Action Grids */
.charts-pair-primary {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
  gap: 20px;
  align-items: stretch;
}

.charts-pair-secondary {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.45fr);
  gap: 20px;
  align-items: stretch;
}

/* Unify QMT Chart Cards to 12px Radius */
.charts-pair-primary :deep(.qmt-chart-card),
.charts-pair-secondary :deep(.qmt-chart-card) {
  border-radius: 12px;
}

/* Clean QMT Dashboard & Flush Table Cards */
.dashboard-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.flush-table-card {
  padding: 0;
  gap: 0;
  overflow: hidden;
}

.card-top-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px 12px;
}

.card-heading-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 16px);
  line-height: 24px;
  font-weight: 600;
  letter-spacing: 0;
  color: var(--alias-color-text-secondary, #404040);
}

.section-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 14px);
  line-height: 20px;
  font-weight: 400;
  letter-spacing: 0;
  color: var(--alias-color-text-tertiary, #737373);
}

.tabs-pad {
  padding: 0 24px 14px;
}

/* Authoritative QMT Table Visual Contract (Compact 36px Header, Left-Aligned All Columns) */
.erp-table {
  width: 100%;
  border-collapse: collapse;
  font-family: var(--qmt-font-family-sans);
}

.erp-table thead th {
  height: 36px;
  padding: 0 16px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  text-align: left;
  font-size: var(--qmt-font-size-xs, 12px);
  line-height: 18px;
  font-weight: 600;
  letter-spacing: 0;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.erp-table thead th.th-lead {
  padding-left: 24px;
}

.erp-table thead th:last-child {
  padding-right: 24px;
}

.erp-table tbody td {
  padding: 12px 16px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  text-align: left;
  font-size: var(--qmt-font-size-sm, 14px);
  line-height: 20px;
  font-weight: 400;
  letter-spacing: 0;
  color: var(--alias-color-text-secondary, #404040);
  vertical-align: middle;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
}

.erp-table tbody td:last-child {
  padding-right: 24px;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 140ms ease;
}

.clickable-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 14px);
  line-height: 20px;
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 12px);
  line-height: 18px;
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 280px;
}

.cell-muted {
  color: var(--alias-color-text-secondary, #404040);
}

.cell-nowrap {
  white-space: nowrap;
}

.supplier-lead-cell {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.empty-table-cell {
  padding: 28px 24px !important;
  text-align: center !important;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 14px);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

/* Canonical Transparent-Canvas Activity Log (Figma 10679:31692) */
.activity-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
  background: transparent;
  padding: 4px 0 0;
}

.activity-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.activity-title {
  margin: 0;
  font-size: var(--qmt-font-size-xl, 20px);
  line-height: 30px;
  font-weight: 600;
  letter-spacing: 0;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.activity-empty {
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 20px 24px;
  font-size: var(--qmt-font-size-sm, 14px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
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
  padding-top: 9px;
}

.activity-dot {
  width: 5px;
  height: 5px;
  border-radius: 9999px;
  background-color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.activity-dot--current {
  background-color: var(--alias-color-icon-secondary, #404040);
}

.activity-connector {
  width: 1px;
  flex: 1;
  min-height: 16px;
  margin-top: 8px;
  margin-bottom: -1px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
}

.activity-text {
  margin: 0;
  padding-bottom: 16px;
  font-size: var(--qmt-font-size-md, 16px);
  line-height: 24px;
  font-weight: 400;
  letter-spacing: 0;
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-inline-actions {
  display: inline-flex;
  vertical-align: middle;
  margin-left: 10px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 140ms ease;
}

.activity-row:hover .activity-inline-actions,
.activity-row:focus-within .activity-inline-actions {
  opacity: 1;
  pointer-events: auto;
}

@media (max-width: 1200px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .charts-pair-primary,
  .charts-pair-secondary {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .metrics-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
