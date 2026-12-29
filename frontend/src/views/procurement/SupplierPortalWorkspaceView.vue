<!--
  HALETA ERP — SUPPLIER PORTAL WORKSPACE (/procurement/supplier-portal/:supplierId)
  =================================================================================
  A buyer-side operator acts on behalf of a partner supplier here. Supplier
  company setup and portal-user registration live in Supplier Registration /
  Supplier Hub and are shown read-only in the Details tab.

  Tabs:  Overview · Bidding · Deliveries · Invoices · Price Lists · Alerts · Details
  Primary actions sit inside the active tab's own section header (never in the
  breadcrumb, because this page is a tabbed hub). Concise records open in a centered
  modal; rich multi-line records open in a bottom drawer; 1:N create flows route to
  dedicated tabular pages.
-->
<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted, onUnmounted, nextTick, h, defineComponent, type PropType } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Plus, Bell, FileSpreadsheet, FileText, Truck, Receipt, MoreVertical, Check, CheckCircle2, MessageSquare, Edit2, AlertTriangle, FileCheck2, Calendar, RefreshCw, Building2, LayoutDashboard, Upload, Eye, Filter
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable from '../../components/common/tables/AppDataTable.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge, { type BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseModal from '../../components/common/overlays/BaseModal.vue';
import BaseStepper, { type BaseStepperItem } from '../../components/common/workflow/BaseStepper.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import UnderlineTabs, { type UnderlineTabItem } from '../../components/common/navigation/UnderlineTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import { BarChart } from '../../components/common/charts';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormToggle from '../../components/common/forms/FormToggle.vue';
import FormFileUpload from '../../components/common/forms/FormFileUpload.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import {
  formatCurrency,
  getDocReviewBadgeColor,
  getPortalStatusBadgeColor,
  getChangeStatusBadgeColor,
  getGradeLabel,
  getGradeBadgeColor,
  type SupplierPriceListItemRow,
  getOpenChangeRequest,
  type SupplierChangeRequestItem
} from './supplierData';
import {
  activePortalSupplier,
  setActivePortalSupplierById,
  getVerificationRecord,
  getVerificationBadgeMeta,
  getUnreadCountForSupplier,
  getPoLines,
  portalPurchaseOrdersStore,
  portalFrameworksStore,
  deliveryNoticesStore,
  portalReceiptsStore,
  supplierReturnsStore,
  portalInvoicesStore,
  portalContractsStore,
  portalGuaranteesStore,
  portalClaimsStore,
  portalImportShipmentsStore,
  portalNotificationsStore,
  portalDocumentRequestsStore,
  type PortalDetailKind,
  type PortalPurchaseOrder,
  type SupplierDeliveryNotice,
  type SupplierReturnRecord,
  type PortalClaim,
  type PortalContractMilestone,
  type PortalImportDocument,
  type PortalDocumentRequest,
  type PortalNotification,
  type PortalNotifCategory
} from './supplierPortalData';
import { getCategoryLabel } from './purchaseRequisitionData';
import {
  rfqsStore,
  rfqSuppliersStore,
  rfqClarificationsStore,
  rfqSupplierDocumentsStore,
  bidSubmissionsStore,
  supplierQuotationsStore,
  sourcingActivityLogsStore,
  getRfqRequiredDocs
} from './sourcingData';
import {
  supplierScorecardsStore,
  supplierImprovementActionsStore,
  performanceActivityLogsStore,
  getScorecardLines,
  getKpiGroupLineById,
  getRatingBandById,
  getScorecardGradeLabel,
  getScorecardGradeColor,
  getPeriodTypeLabel,
  getImprovementTypeLabel,
  getImprovementStatusLabel,
  getImprovementStatusColor,
  type SupplierImprovementActionRecord
} from './supplierPerformanceData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const todayIso = () => new Date().toISOString().split('T')[0];
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const rangeText = (from: string, to: string | null) =>
  to ? `${formatDisplayDate(from)} to ${formatDisplayDate(to)}` : `From ${formatDisplayDate(from)}`;

// Plain-text meta line: parts are separated by spacing, never by symbols
const meta = (...parts: unknown[]) =>
  parts.filter((p) => p !== null && p !== undefined && p !== '' && p !== false).map(String);
const MetaLine = defineComponent({
  props: { parts: { type: Array as PropType<unknown[]>, required: true } },
  setup(props) {
    return () =>
      h(
        'span',
        { class: 'meta-row' },
        meta(...props.parts).map((p, i) => h('span', { key: i }, p))
      );
  }
});

// ─── Route param sync (:supplierId) ──────────────────────────────────────────
watch(
  () => route.params.supplierId,
  (rawId) => {
    const parsed = Number(rawId);
    if (!Number.isNaN(parsed) && parsed > 0) setActivePortalSupplierById(parsed);
  },
  { immediate: true }
);

const currentSupplierId = computed(() => activePortalSupplier.value?.id ?? 501);
const activeSupplierCode = computed(() => activePortalSupplier.value?.code ?? 'SUP-501');
const currentVerification = computed(() => getVerificationRecord(currentSupplierId.value));
const verificationMeta = computed(() => getVerificationBadgeMeta(currentVerification.value.stage));

// ─── Tabs & route sync ───────────────────────────────────────────────────────
type PortalTab = 'overview' | 'bidding' | 'deliveries' | 'invoices' | 'price_lists' | 'alerts' | 'details';
type DeliveriesSubTab = 'orders' | 'notices' | 'returns' | 'receipts' | 'imports';
type InvoicesSubTab = 'invoices' | 'contracts' | 'claims';

const activeTab = ref<PortalTab>('overview');
const deliveriesSubTab = ref<DeliveriesSubTab>('orders');
const invoicesSubTab = ref<InvoicesSubTab>('invoices');

const tabAliases: Record<string, PortalTab> = {
  overview: 'overview',
  performance: 'overview',
  bidding: 'bidding',
  sourcing: 'bidding',
  tenders: 'bidding',
  deliveries: 'deliveries',
  orders: 'deliveries',
  fulfillment: 'deliveries',
  delivery_notices: 'deliveries',
  returns: 'deliveries',
  invoices: 'invoices',
  billing: 'invoices',
  price_lists: 'price_lists',
  alerts: 'alerts',
  accounts: 'alerts',
  details: 'details',
  verification: 'details',
  profile: 'details'
};

const syncFromRouteQuery = () => {
  const tab = String(route.query.tab || '').trim();
  const sub = String(route.query.sub || '').trim();
  const stage = currentVerification.value.stage;
  const fallback: PortalTab = stage === 'contact_otp' || stage === 'application' ? 'details' : 'overview';
  activeTab.value = tabAliases[tab] ?? fallback;

  if (tab === 'returns' || sub === 'returns') deliveriesSubTab.value = 'returns';
  else if (sub === 'notices' || sub === 'delivery_notices' || tab === 'delivery_notices') deliveriesSubTab.value = 'notices';
  else if (sub === 'receipts') deliveriesSubTab.value = 'receipts';
  else if (sub === 'imports') deliveriesSubTab.value = 'imports';
  else if (sub === 'orders' || sub === 'pos') deliveriesSubTab.value = 'orders';

  if (sub === 'claims') invoicesSubTab.value = 'claims';
  else if (sub === 'contracts' || sub === 'guarantees') invoicesSubTab.value = 'contracts';
  else if (sub === 'invoices') invoicesSubTab.value = 'invoices';

  const openKindRaw = String(route.query.openKind || '').trim() as PortalDetailKind;
  const openIdRaw = Number(route.query.openId || 0);
  if (openKindRaw && Number.isFinite(openIdRaw) && openIdRaw > 0) {
    nextTick(() => {
      openDetail(openKindRaw, openIdRaw);
      const nextQuery = { ...route.query };
      delete nextQuery.openKind;
      delete nextQuery.openId;
      router.replace({ query: nextQuery });
    });
  }
};

watch(
  () => [route.params.supplierId, route.query.tab, route.query.sub, route.query.openKind, route.query.openId],
  () => syncFromRouteQuery(),
  { immediate: true }
);

const goToTab = (tab: PortalTab, sub?: string) => {
  activeTab.value = tab;
  router.replace({ query: sub ? { tab, sub } : { tab } });
};
const setDeliveriesSub = (next: DeliveriesSubTab) => {
  deliveriesSubTab.value = next;
  router.replace({ query: { tab: 'deliveries', sub: next } });
};
const setInvoicesSub = (next: InvoicesSubTab) => {
  invoicesSubTab.value = next;
  router.replace({ query: { tab: 'invoices', sub: next } });
};

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Portal', to: '/procurement/supplier-portal' },
  { label: activePortalSupplier.value?.legal_name ?? 'Supplier' }
]);

const heroVerificationHint = computed(() => {
  const stage = currentVerification.value.stage;
  if (stage === 'contact_otp') return 'Phone OTP pending';
  if (stage === 'returned') return 'Document renewal requested';
  if (stage === 'renewal_due') return 'Annual renewal due soon';
  return '';
});

// ═════════════════════════════════════════════════════════════════════════════
// BIDDING (#5) — every bid grouped by what the supplier still has to do
// ═════════════════════════════════════════════════════════════════════════════
type BidBucket = 'invited' | 'to_submit' | 'submitted' | 'closed';
const bidTab = ref<'all' | BidBucket>('all');
const bidSearch = ref('');
const bidCategoryFilter = ref('');
const bidPage = ref(1);
const bidPerPage = ref(10);

const daysUntil = (dateStr: string) => Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);

const myTenders = computed(() => {
  const code = activeSupplierCode.value;
  return rfqsStore.value
    .filter((rfq) => {
      if (['draft', 'approved'].includes(rfq.rfq_status_lookup_value_id)) return false;
      const invitedRow = rfqSuppliersStore.value.find((rs) => rs.rfq_id === rfq.id && rs.supplier_id === code);
      return !!invitedRow || rfq.is_public;
    })
    .map((rfq) => {
      const rs = rfqSuppliersStore.value.find((s) => s.rfq_id === rfq.id && s.supplier_id === code) ?? null;
      const myEnvelopes = rs
        ? bidSubmissionsStore.value.filter(
            (b) => b.rfq_id === rfq.id && b.rfq_supplier_id === rs.id && b.bid_submission_status_lookup_value_id !== 'withdrawn'
          )
        : [];
      const myQuote = rs
        ? supplierQuotationsStore.value.find((q) => q.rfq_id === rfq.id && q.rfq_supplier_id === rs.id) ?? null
        : null;
      const hasSubmitted = myEnvelopes.length > 0 || !!myQuote;
      const isOpen = ['issued', 'open'].includes(rfq.rfq_status_lookup_value_id);
      const needsAck = isOpen && rs !== null && !rs.acknowledged_at && rs.rfq_supplier_status_lookup_value_id === 'invited';
      const daysLeft = daysUntil(rfq.closing_at);

      let stepShort = 'Step 1 of 4 Review invitation';
      let progressPct = 25;
      if (['awarded', 'cancelled', 'failed'].includes(rfq.rfq_status_lookup_value_id)) {
        stepShort = 'Step 4 of 4 Outcome announced';
        progressPct = 100;
      } else if (['closed', 'under_evaluation'].includes(rfq.rfq_status_lookup_value_id)) {
        stepShort = 'Step 4 of 4 Under evaluation';
        progressPct = 85;
      } else if (hasSubmitted) {
        stepShort = 'Step 3 of 4 Bid submitted';
        progressPct = 75;
      } else if (rs?.acknowledged_at) {
        stepShort = 'Step 2 of 4 Preparing bid';
        progressPct = 50;
      }

      let statusLabel = 'Public Notice';
      let statusColor: BadgeColor = 'blue';
      if (rs?.rfq_supplier_status_lookup_value_id === 'declined') {
        statusLabel = 'Declined';
        statusColor = 'warning';
      } else if (rs?.rfq_supplier_status_lookup_value_id === 'disqualified') {
        statusLabel = 'Non Responsive';
        statusColor = 'error';
      } else if (myQuote && ['awarded', 'partially_awarded'].includes(myQuote.quotation_status_lookup_value_id)) {
        statusLabel = 'Awarded';
        statusColor = 'success';
      } else if (hasSubmitted) {
        statusLabel = 'Bid Submitted';
        statusColor = 'success';
      } else if (isOpen && rs?.acknowledged_at) {
        statusLabel = daysLeft <= 7 ? 'Submit Soon' : 'Ready to Submit';
        statusColor = daysLeft <= 7 ? 'warning' : 'primary';
      } else if (rs) {
        statusLabel = 'Invited';
        statusColor = 'indigo';
      }

      const bucket: BidBucket = hasSubmitted ? 'submitted' : !isOpen ? 'closed' : needsAck ? 'invited' : 'to_submit';

      const unanswered = rs
        ? rfqClarificationsStore.value.filter((c) => c.rfq_id === rfq.id && c.rfq_supplier_id === rs.id && !c.answer.trim()).length
        : 0;
      const addenda = rfqClarificationsStore.value.filter((c) => c.rfq_id === rfq.id && c.is_addendum && c.is_published).length;
      const answers = rfqClarificationsStore.value.filter(
        (c) => c.rfq_id === rfq.id && !c.is_addendum && c.is_published && c.answer.trim()
      ).length;
      const docsDue = rs
        ? getRfqRequiredDocs(rfq.id).filter(
            (req) =>
              req.is_mandatory &&
              !rfqSupplierDocumentsStore.value.find((d) => d.rfq_supplier_id === rs.id && d.rfq_required_document_id === req.id)
          ).length
        : 0;

      const openParts: string[] = [];
      if (docsDue > 0) openParts.push(`${plural(docsDue, 'document')} due`);
      if (unanswered > 0) openParts.push(`${plural(unanswered, 'question')} unanswered`);
      const updateParts: string[] = [];
      if (addenda > 0) updateParts.push(plural(addenda, 'addendum').replace('addendums', 'addenda'));
      if (answers > 0) updateParts.push(`${plural(answers, 'published answer')}`);

      return {
        rfq,
        rs,
        hasSubmitted,
        isOpen,
        needsAck,
        bucket,
        stepShort,
        progressPct,
        statusLabel,
        statusColor,
        openItemsText: openParts.length > 0 ? openParts.join(', ') : 'Nothing pending',
        updatesText: updateParts.length > 0 ? updateParts.join(', ') : 'No updates'
      };
    });
});

const bidTabs = computed<UnderlineTabItem<'all' | BidBucket>[]>(() => {
  const count = (b: BidBucket) => myTenders.value.filter((t) => t.bucket === b).length;
  return [
    { id: 'all', label: 'All', count: myTenders.value.length },
    { id: 'invited', label: 'Invited', count: count('invited'), countColor: count('invited') > 0 ? 'warning' : undefined },
    { id: 'to_submit', label: 'To Submit', count: count('to_submit'), countColor: count('to_submit') > 0 ? 'warning' : undefined },
    { id: 'submitted', label: 'Submitted', count: count('submitted') },
    { id: 'closed', label: 'Closed', count: count('closed') }
  ];
});

const bidCategoryOptions = computed(() => {
  const ids = Array.from(new Set(myTenders.value.map((t) => t.rfq.procurement_category_id)));
  return [{ value: '', label: 'All Categories' }, ...ids.map((id) => ({ value: id, label: getCategoryLabel(id) }))];
});
const bidFilterCount = computed(() => (bidCategoryFilter.value ? 1 : 0));
const resetBidFilters = () => (bidCategoryFilter.value = '');

const filteredTenders = computed(() => {
  const q = bidSearch.value.trim().toLowerCase();
  return myTenders.value.filter((t) => {
    if (bidTab.value !== 'all' && t.bucket !== bidTab.value) return false;
    if (q && ![t.rfq.rfq_number, t.rfq.title, getCategoryLabel(t.rfq.procurement_category_id)].join(' ').toLowerCase().includes(q)) return false;
    if (bidCategoryFilter.value && t.rfq.procurement_category_id !== bidCategoryFilter.value) return false;
    return true;
  });
});
const pagedTenders = computed(() => {
  const start = (bidPage.value - 1) * bidPerPage.value;
  return filteredTenders.value.slice(start, start + bidPerPage.value);
});
watch([bidSearch, bidCategoryFilter, bidTab], () => (bidPage.value = 1));

const pendingAckCount = computed(() => myTenders.value.filter((t) => t.needsAck).length);
const toSubmitCount = computed(() => myTenders.value.filter((t) => t.bucket === 'to_submit').length);

const openTenderDetail = (rfqId: number, view?: string) => {
  router.push({
    path: `/procurement/supplier-portal/${currentSupplierId.value}/tenders/${rfqId}`,
    query: view ? { view } : undefined
  });
};

const acknowledgeInvitation = (item: (typeof myTenders.value)[number]) => {
  const sup = activePortalSupplier.value;
  if (!sup) return;
  if (item.rs) {
    item.rs.acknowledged_at = todayIso();
    item.rs.rfq_supplier_status_lookup_value_id = 'acknowledged';
  }
  sourcingActivityLogsStore.value.unshift({
    id: Date.now(),
    entityType: 'rfq',
    entityId: item.rfq.id,
    actor: `${sup.legal_name} (Portal)`,
    action: `acknowledged tender invitation for ${item.rfq.rfq_number}.`,
    timestamp: formatDisplayDate(todayIso())
  });
  toast.success(`Invitation acknowledged for ${item.rfq.rfq_number}.`);
};

const getTenderRowActions = (item: (typeof myTenders.value)[number]): DropdownMenuItem[] => [
  { key: 'open', label: 'Open Bid', icon: FileText, onClick: () => openTenderDetail(item.rfq.id) },
  ...(item.needsAck ? [{ key: 'ack', label: 'Acknowledge', icon: Check, onClick: () => acknowledgeInvitation(item) }] : []),
  ...(item.isOpen ? [{ key: 'ask', label: 'Clarifications', icon: MessageSquare, onClick: () => openTenderDetail(item.rfq.id, 'clarifications') }] : [])
];

// ═════════════════════════════════════════════════════════════════════════════
// DELIVERIES (#6 PO · #7 DeliveryNotice/Line, Return, Receipt · #10 Imports)
// ═════════════════════════════════════════════════════════════════════════════
const supplierPos = computed(() => portalPurchaseOrdersStore.value.filter((p) => p.supplier_id === currentSupplierId.value));
const unackPoCount = computed(() => supplierPos.value.filter((p) => p.status === 'issued').length);
const supplierDeliveryNotices = computed(() => deliveryNoticesStore.value.filter((d) => d.supplier_id === currentSupplierId.value));
const supplierReceipts = computed(() => portalReceiptsStore.value.filter((r) => r.supplier_id === currentSupplierId.value));
const supplierReturns = computed(() => supplierReturnsStore.value.filter((r) => r.supplier_id === currentSupplierId.value));
const openReturnsCount = computed(() => supplierReturns.value.filter((r) => r.status === 'issued' || r.status === 'disputed').length);
const supplierImportShipments = computed(() => portalImportShipmentsStore.value.filter((s) => s.supplier_id === currentSupplierId.value));
const showImportsTab = computed(() => activePortalSupplier.value?.origin === 'foreign' || supplierImportShipments.value.length > 0);
const pendingImportOriginalsCount = computed(() =>
  supplierImportShipments.value.reduce((sum, sh) => sum + sh.documents.filter((d) => !d.original_received).length, 0)
);

watch(showImportsTab, (visible) => {
  if (!visible && deliveriesSubTab.value === 'imports') deliveriesSubTab.value = 'orders';
});

const deliveriesSubTabs = computed<UnderlineTabItem<DeliveriesSubTab>[]>(() => {
  const tabs: UnderlineTabItem<DeliveriesSubTab>[] = [
    { id: 'orders', label: 'Orders', count: supplierPos.value.length, countColor: unackPoCount.value > 0 ? 'warning' : undefined },
    { id: 'notices', label: 'Delivery Notices', count: supplierDeliveryNotices.value.length },
    { id: 'returns', label: 'Returns', count: supplierReturns.value.length, countColor: openReturnsCount.value > 0 ? 'warning' : undefined },
    { id: 'receipts', label: 'Receipts', count: supplierReceipts.value.length }
  ];
  if (showImportsTab.value) {
    tabs.push({
      id: 'imports',
      label: 'Imports',
      count: supplierImportShipments.value.length,
      countColor: pendingImportOriginalsCount.value > 0 ? 'warning' : undefined
    });
  }
  return tabs;
});

const deliveriesHead = computed(() => {
  const heads: Record<DeliveriesSubTab, { title: string; subtitle: string }> = {
    orders: { title: 'Purchase Orders', subtitle: 'Orders issued to this supplier. Open an order to see its lines and act on it.' },
    notices: { title: 'Delivery Notices', subtitle: 'Notices the supplier sends to announce an incoming delivery.' },
    returns: { title: 'Supplier Returns', subtitle: 'Goods sent back to the supplier, with credit note status.' },
    receipts: { title: 'Goods Receipts', subtitle: 'What the receiving store counted and accepted.' },
    imports: { title: 'Import Shipments', subtitle: 'Shipments in transit and the customs documents they need.' }
  };
  return heads[deliveriesSubTab.value];
});

const poStatusMeta = (status: PortalPurchaseOrder['status']): { label: string; color: BadgeColor } => {
  if (status === 'issued') return { label: 'Awaiting Ack', color: 'warning' };
  if (status === 'acknowledged') return { label: 'Acknowledged', color: 'primary' };
  if (status === 'change_requested') return { label: 'Change Requested', color: 'indigo' };
  if (status === 'in_delivery') return { label: 'In Delivery', color: 'blue' };
  return { label: 'Completed', color: 'success' };
};

const acknowledgePo = (po: PortalPurchaseOrder) => {
  po.status = 'acknowledged';
  if (!po.supplier_promised_date) po.supplier_promised_date = po.expected_delivery_date;
  toast.success(`${po.po_number} acknowledged.`);
};

const showPoDateModal = ref(false);
const activePoRecord = ref<PortalPurchaseOrder | null>(null);
const poPromisedDateInput = ref('');
const openPoDateModal = (po: PortalPurchaseOrder) => {
  activePoRecord.value = po;
  poPromisedDateInput.value = po.supplier_promised_date || po.expected_delivery_date;
  showPoDateModal.value = true;
};
const savePoPromisedDate = () => {
  if (!activePoRecord.value || !poPromisedDateInput.value) {
    toast.error('Select a promised delivery date.');
    return;
  }
  activePoRecord.value.supplier_promised_date = poPromisedDateInput.value;
  if (activePoRecord.value.status === 'issued') activePoRecord.value.status = 'acknowledged';
  toast.success(`Promised date saved for ${activePoRecord.value.po_number}.`);
  showPoDateModal.value = false;
};

const showPoChangeDrawer = ref(false);
const poChangeNote = ref('');
const poChangeDate = ref('');
const openPoChangeDrawer = (po: PortalPurchaseOrder) => {
  activePoRecord.value = po;
  poChangeDate.value = po.supplier_promised_date || po.expected_delivery_date;
  poChangeNote.value = po.supplier_note || '';
  showPoChangeDrawer.value = true;
};
const submitPoChangeRequest = () => {
  if (!activePoRecord.value || !poChangeNote.value.trim()) {
    toast.error('Describe the requested change.');
    return;
  }
  activePoRecord.value.status = 'change_requested';
  if (poChangeDate.value) activePoRecord.value.supplier_promised_date = poChangeDate.value;
  activePoRecord.value.supplier_note = poChangeNote.value.trim();
  showPoChangeDrawer.value = false;
  toast.warning(`Change request submitted for ${activePoRecord.value.po_number}.`);
};

// ─── Delivery Notice navigation (dedicated create page + Create from Order picker) ───
const openCreateDeliveryPage = (prefillPo?: string) => {
  router.push({
    path: `/procurement/supplier-portal/${currentSupplierId.value}/delivery-notices/create`,
    query: prefillPo ? { po: prefillPo } : undefined
  });
};

const openEditDeliveryPage = (dn: SupplierDeliveryNotice) => {
  router.push({
    path: `/procurement/supplier-portal/${currentSupplierId.value}/delivery-notices/create`,
    query: { edit: String(dn.id) }
  });
};

const showRaiseFromOrderModal = ref(false);
const raiseOrderSelection = ref('');
const raiseOrderError = ref('');
const openOrderOptions = computed(() =>
  supplierPos.value
    .filter((p) => p.status !== 'completed')
    .map((p) => ({ value: p.po_number, label: `${p.po_number} ${p.title}` }))
);
const selectedRaiseOrder = computed(
  () => supplierPos.value.find((p) => p.po_number === raiseOrderSelection.value) ?? null
);
const selectedRaiseOrderLines = computed(() =>
  raiseOrderSelection.value ? getPoLines(raiseOrderSelection.value) : []
);
const openRaiseFromOrderModal = () => {
  raiseOrderError.value = '';
  raiseOrderSelection.value = '';
  showRaiseFromOrderModal.value = true;
};
const confirmRaiseFromOrder = () => {
  if (!raiseOrderSelection.value) {
    raiseOrderError.value = 'Select a purchase order to pre-load its lines.';
    return;
  }
  showRaiseFromOrderModal.value = false;
  openCreateDeliveryPage(raiseOrderSelection.value);
};

const getDeliveryActions = (dn: SupplierDeliveryNotice): DropdownMenuItem[] => [
  { key: 'edit', label: 'Edit', icon: Edit2, disabled: dn.status === 'received', onClick: () => openEditDeliveryPage(dn) },
  {
    key: 'transit',
    label: 'In Transit',
    icon: Truck,
    disabled: dn.status === 'in_transit' || dn.status === 'received',
    onClick: () => {
      dn.status = 'in_transit';
      toast.info(`${dn.notice_number} marked in transit.`);
    }
  }
];

const receiptVerdictMeta = (verdict: string): { label: string; color: BadgeColor } => {
  if (verdict === 'passed') return { label: 'Passed', color: 'success' };
  if (verdict === 'concession') return { label: 'Concession', color: 'blue' };
  if (verdict === 'partial_reject') return { label: 'Partial Reject', color: 'error' };
  return { label: 'Pending QC', color: 'warning' };
};

// Returns — credit note
const showCreditNoteModal = ref(false);
const activeReturnRecord = ref<SupplierReturnRecord | null>(null);
const creditNoteInput = ref('');
const openCreditNoteModal = (ret: SupplierReturnRecord) => {
  activeReturnRecord.value = ret;
  creditNoteInput.value = ret.credit_note_ref || '';
  showCreditNoteModal.value = true;
};
const saveCreditNote = () => {
  if (!activeReturnRecord.value || !creditNoteInput.value.trim()) {
    toast.error('Enter a credit note reference.');
    return;
  }
  activeReturnRecord.value.credit_note_ref = creditNoteInput.value.trim();
  activeReturnRecord.value.status = 'credited';
  toast.success(`Credit note attached to ${activeReturnRecord.value.return_number}.`);
  showCreditNoteModal.value = false;
};
const markReturnPickedUp = (ret: SupplierReturnRecord) => {
  ret.status = 'picked_up';
  toast.info(`${ret.return_number} marked picked up.`);
};
const flagReturnDisputed = (ret: SupplierReturnRecord) => {
  ret.status = 'disputed';
  toast.warning(`${ret.return_number} flagged as disputed.`);
};
const getReturnActions = (ret: SupplierReturnRecord): DropdownMenuItem[] => [
  { key: 'credit', label: ret.credit_note_ref ? 'Update Credit Note' : 'Attach Credit Note', icon: FileCheck2, onClick: () => openCreditNoteModal(ret) },
  { key: 'pickup', label: 'Picked Up', icon: Check, disabled: ret.status === 'picked_up' || ret.status === 'credited', onClick: () => markReturnPickedUp(ret) },
  { key: 'dispute', label: 'Dispute', icon: AlertTriangle, disabled: ret.status === 'disputed' || ret.status === 'credited', onClick: () => flagReturnDisputed(ret) }
];

// Imports (#10) — courier tracking & customs flags
const showCourierModal = ref(false);
const activeImportDoc = ref<PortalImportDocument | null>(null);
const courierInput = ref('');
const openCourierModal = (doc: PortalImportDocument) => {
  activeImportDoc.value = doc;
  courierInput.value = doc.courier_tracking || '';
  showCourierModal.value = true;
};
const saveCourierTracking = () => {
  if (!activeImportDoc.value) return;
  activeImportDoc.value.courier_tracking = courierInput.value.trim();
  toast.success(`Courier tracking updated for ${activeImportDoc.value.doc_type}.`);
  showCourierModal.value = false;
};
const toggleImportDocFlag = (doc: PortalImportDocument, field: 'scan_uploaded' | 'original_received') => {
  doc[field] = !doc[field];
  if (field === 'original_received' && doc.original_received && !doc.scan_uploaded) doc.scan_uploaded = true;
};
const shipmentStatusMeta = (s: string): { label: string; color: BadgeColor } =>
  s === 'customs_cleared'
    ? { label: 'Cleared', color: 'success' }
    : s === 'at_port'
      ? { label: 'At Port', color: 'blue' }
      : s === 'in_transit'
        ? { label: 'In Transit', color: 'primary' }
        : { label: 'Booked', color: 'indigo' };

// ═════════════════════════════════════════════════════════════════════════════
// INVOICES (#8) · CONTRACTS (#9) · CLAIMS (#9)
// ═════════════════════════════════════════════════════════════════════════════
const supplierInvoices = computed(() => portalInvoicesStore.value.filter((i) => i.supplier_id === currentSupplierId.value));
const invoiceExceptionCount = computed(() => supplierInvoices.value.filter((i) => i.match_verdict === 'exception_hold').length);
const supplierContracts = computed(() => portalContractsStore.value.filter((c) => c.supplier_id === currentSupplierId.value));
const supplierFrameworks = computed(() => portalFrameworksStore.value.filter((f) => f.supplier_id === currentSupplierId.value));
const supplierGuarantees = computed(() => portalGuaranteesStore.value.filter((g) => g.supplier_id === currentSupplierId.value));
const supplierClaims = computed(() => portalClaimsStore.value.filter((c) => c.supplier_id === currentSupplierId.value));
const openClaimsCount = computed(() => supplierClaims.value.filter((c) => ['open', 'under_review', 'disputed'].includes(c.status)).length);

const invoicesSubTabs = computed<UnderlineTabItem<InvoicesSubTab>[]>(() => [
  { id: 'invoices', label: 'Invoices', count: supplierInvoices.value.length, countColor: invoiceExceptionCount.value > 0 ? 'warning' : undefined },
  { id: 'contracts', label: 'Contracts', count: supplierContracts.value.length },
  { id: 'claims', label: 'Claims', count: supplierClaims.value.length, countColor: openClaimsCount.value > 0 ? 'warning' : undefined }
]);

const invoicesHead = computed(() => {
  const heads: Record<InvoicesSubTab, { title: string; subtitle: string }> = {
    invoices: { title: 'Invoices', subtitle: 'Invoice references with their match result and payment progress.' },
    contracts: { title: 'Contracts', subtitle: 'Signed contracts and the payment milestones the supplier delivers against.' },
    claims: { title: 'Claims', subtitle: 'Claims raised against this supplier, awaiting a response or settlement.' }
  };
  return heads[invoicesSubTab.value];
});

const currencyOptions = [
  { value: 'ETB', label: 'ETB' },
  { value: 'USD', label: 'USD' },
  { value: 'EUR', label: 'EUR' }
];

const showInvoiceModal = ref(false);
const invoiceError = ref('');
const invoiceTypeOptions = [
  { value: 'standard', label: 'Standard Invoice' },
  { value: 'credit_note', label: 'Credit Note' },
  { value: 'debit_note', label: 'Debit Note' },
  { value: 'advance', label: 'Advance Invoice' }
];
const invoiceTypeLabel = (t?: string) =>
  invoiceTypeOptions.find((o) => o.value === t)?.label ?? 'Standard Invoice';

// Supplier submits SupplierInvoiceReference fields only — matching (InvoiceMatch) is buyer/system-owned
const invoiceForm = reactive({
  invoice_number: '',
  purchase_order_number: '',
  invoice_type: 'standard' as 'standard' | 'credit_note' | 'debit_note' | 'advance',
  fiscal_invoice_number: '',
  invoice_date: todayIso(),
  due_date: todayIso(),
  amount: 0,
  currency_id: 'ETB',
  attachment_ref: ''
});
const invoicePoOptions = computed(() => supplierPos.value.map((p) => ({ value: p.po_number, label: `${p.po_number} ${p.title}` })));

const onInvoicePoChange = (val: string | number | null) => {
  invoiceForm.purchase_order_number = val ? String(val) : '';
  const po = supplierPos.value.find((p) => p.po_number === invoiceForm.purchase_order_number);
  if (po) {
    invoiceForm.amount = po.total_amount;
    invoiceForm.currency_id = po.currency_id;
  }
};

const openInvoiceModal = () => {
  invoiceError.value = '';
  invoiceForm.invoice_number = '';
  invoiceForm.invoice_type = 'standard';
  invoiceForm.fiscal_invoice_number = '';
  invoiceForm.invoice_date = todayIso();
  invoiceForm.due_date = todayIso();
  invoiceForm.attachment_ref = '';
  invoiceForm.amount = 0;
  invoiceForm.currency_id = 'ETB';
  onInvoicePoChange('');
  showInvoiceModal.value = true;
};

const submitSupplierInvoice = () => {
  const num = invoiceForm.invoice_number.trim();
  if (!num || !invoiceForm.purchase_order_number || Number(invoiceForm.amount) <= 0) {
    invoiceError.value = 'Enter an invoice number, select a purchase order, and enter a positive amount.';
    return;
  }
  // Schema UNIQUE (supplier_id, invoice_number)
  if (portalInvoicesStore.value.some((inv) => inv.supplier_id === currentSupplierId.value && inv.invoice_number.toLowerCase() === num.toLowerCase())) {
    invoiceError.value = `Duplicate blocked: invoice ${num} is already registered for this supplier.`;
    return;
  }
  const gross = Number(invoiceForm.amount);
  const subtotal = invoiceForm.currency_id === 'ETB' ? Number((gross / 1.15).toFixed(2)) : gross;
  const vat = invoiceForm.currency_id === 'ETB' ? Number((gross - subtotal).toFixed(2)) : 0;
  portalInvoicesStore.value.unshift({
    id: Date.now(),
    reference_number: `SIR-2026-${String(portalInvoicesStore.value.length + 455).padStart(4, '0')}`,
    invoice_number: num,
    supplier_id: currentSupplierId.value,
    purchase_order_number: invoiceForm.purchase_order_number,
    invoice_type: invoiceForm.invoice_type,
    fiscal_invoice_number: invoiceForm.fiscal_invoice_number.trim() || undefined,
    invoice_date: invoiceForm.invoice_date,
    due_date: invoiceForm.due_date,
    subtotal,
    vat_amount: vat,
    withholding_amount: 0,
    amount: gross,
    currency_id: invoiceForm.currency_id,
    attachment_ref: invoiceForm.attachment_ref.trim() || `${num}.pdf`,
    // Match mode assigned internally by buyer tolerance policy during InvoiceMatch
    match_type: '3-Way',
    match_verdict: 'pending_match',
    exception_note: '',
    ap_handover_ref: null,
    payment_status: 'under_review'
  });
  showInvoiceModal.value = false;
  toast.success(`Invoice ${num} submitted. Procurement will review and run matching.`);
};

const markMilestoneReady = (ms: PortalContractMilestone) => {
  if (ms.status !== 'upcoming') return;
  ms.status = 'ready_for_acceptance';
  toast.success(`Milestone ${ms.title} marked ready for acceptance.`);
};
const milestoneStatusMeta = (status: PortalContractMilestone['status']): { label: string; color: BadgeColor } => {
  if (status === 'invoiced') return { label: 'Invoiced', color: 'success' };
  if (status === 'accepted') return { label: 'Accepted', color: 'blue' };
  if (status === 'ready_for_acceptance') return { label: 'Ready', color: 'indigo' };
  return { label: 'Upcoming', color: 'warning' };
};

const showClaimDrawer = ref(false);
const activeClaimRecord = ref<PortalClaim | null>(null);
const claimForm = reactive({ decision: 'agreed' as 'agreed' | 'disputed' | 'under_review', agreed_amount: 0, response: '' });
const openClaimDrawer = (claim: PortalClaim) => {
  activeClaimRecord.value = claim;
  claimForm.decision = claim.status === 'disputed' ? 'disputed' : 'agreed';
  claimForm.agreed_amount = claim.agreed_amount ?? claim.claimed_amount;
  claimForm.response = claim.supplier_response || '';
  showClaimDrawer.value = true;
};
const saveClaimResponse = () => {
  if (!activeClaimRecord.value || !claimForm.response.trim()) {
    toast.error('Provide a response explaining acceptance or dispute.');
    return;
  }
  activeClaimRecord.value.status = claimForm.decision;
  activeClaimRecord.value.supplier_response = claimForm.response.trim();
  if (claimForm.decision === 'agreed') activeClaimRecord.value.agreed_amount = Number(claimForm.agreed_amount) || 0;
  showClaimDrawer.value = false;
  toast.success(`Response submitted for ${activeClaimRecord.value.claim_number}.`);
};

// ═════════════════════════════════════════════════════════════════════════════
// PRICE LISTS (#3) — dedicated create page, live-synced to Supplier Hub
// ═════════════════════════════════════════════════════════════════════════════
const openCreatePriceListPage = () => {
  router.push(`/procurement/supplier-portal/${currentSupplierId.value}/price-lists/create`);
};

const priceListColumns: DynamicTableColumn[] = [
  { key: 'product_name', label: 'Item or Service Name', type: 'text', minWidth: '220px' },
  { key: 'unit_price', label: 'Unit Price', type: 'number', width: '130px', min: 0 },
  { key: 'measurement_id', label: 'Unit', type: 'text', width: '100px' },
  { key: 'lead_time_days', label: 'Lead Days', type: 'number', width: '110px', min: 0 },
  {
    key: 'is_available',
    label: 'Available',
    type: 'checkbox',
    width: '115px',
    modalLabel: 'Available',
    modalDescription: 'Include this line as currently supplyable on the active price list.'
  }
];
const createPriceItemRow = (existingCount: number): SupplierPriceListItemRow => ({
  id: Date.now() + Math.floor(Math.random() * 1000),
  product_id: null,
  product_name: '',
  supplier_item_code: '',
  supplier_item_name: '',
  description: '',
  minimum_quantity: 0,
  maximum_quantity: null,
  unit_price: 0,
  measurement_id: '',
  lead_time_days: 0,
  pack_size: null,
  minimum_billable_quantity: null,
  is_available: true
});

// ═════════════════════════════════════════════════════════════════════════════
// DOCUMENT REQUESTS — the supplier replies with a note and an attachment
// ═════════════════════════════════════════════════════════════════════════════
const supplierDocRequests = computed(() => portalDocumentRequestsStore.value.filter((r) => r.supplier_id === currentSupplierId.value));
const openDocRequests = computed(() => supplierDocRequests.value.filter((r) => r.status === 'requested' || r.status === 'returned'));

const showReplyDrawer = ref(false);
const activeDocRequest = ref<PortalDocumentRequest | null>(null);
const replyForm = reactive({ attachment_ref: '', note: '' });
const replyError = ref('');
const openReplyDrawer = (req: PortalDocumentRequest) => {
  activeDocRequest.value = req;
  replyForm.attachment_ref = req.status === 'returned' ? '' : req.attachment_ref;
  replyForm.note = req.status === 'returned' ? '' : req.response_note;
  replyError.value = '';
  showReplyDrawer.value = true;
};
const submitDocReply = () => {
  if (!activeDocRequest.value) return;
  if (!replyForm.attachment_ref.trim()) {
    replyError.value = 'Attach the requested document before submitting.';
    return;
  }
  activeDocRequest.value.attachment_ref = replyForm.attachment_ref.trim();
  activeDocRequest.value.response_note = replyForm.note.trim();
  activeDocRequest.value.status = 'submitted';
  activeDocRequest.value.officer_remark = '';
  showReplyDrawer.value = false;
  toast.success(`Reply sent for ${activeDocRequest.value.title}.`);
};
const docRequestMeta = (s: PortalDocumentRequest['status']): { label: string; color: BadgeColor } => {
  if (s === 'accepted') return { label: 'Accepted', color: 'success' };
  if (s === 'submitted') return { label: 'Submitted', color: 'blue' };
  if (s === 'returned') return { label: 'Returned', color: 'error' };
  return { label: 'Awaiting Reply', color: 'warning' };
};

// ═════════════════════════════════════════════════════════════════════════════
// OVERVIEW — performance, improvement actions, agreements, needs response
// ═════════════════════════════════════════════════════════════════════════════
// Short, un-truncated chart labels (never ellipsis-clipped)
const kpiShortLabel = (name: string): string => {
  const map: Record<string, string> = {
    'On-Time Delivery': 'On Time',
    'On Time Delivery': 'On Time',
    'On-Time Service Completion': 'On Time',
    'Quality Acceptance': 'Quality',
    'Quality Acceptance Rate': 'Quality',
    'Commissioning & Quality Acceptance': 'Quality',
    'Service Quality & SLA Adherence': 'SLA',
    'Price Variance': 'Price',
    'Landed Price Variance': 'Price',
    Responsiveness: 'Response',
    'Communication & Responsiveness': 'Response',
    'Site Responsiveness & Conduct': 'Response',
    'Delivery In Full': 'In Full',
    'Invoice Accuracy': 'Invoices',
    'Invoice & Billing Accuracy': 'Invoices',
    'Lead Time': 'Lead Time',
    'Import Lead Time Compliance': 'Lead Time',
    'Export Documentation & Support': 'Export Docs'
  };
  if (map[name]) return map[name];
  const lower = name.toLowerCase();
  if (lower.includes('on-time') || lower.includes('on time')) return 'On Time';
  if (lower.includes('quality')) return 'Quality';
  if (lower.includes('price')) return 'Price';
  if (lower.includes('respons') || lower.includes('comm')) return 'Response';
  if (lower.includes('invoice') || lower.includes('billing')) return 'Invoices';
  if (lower.includes('lead')) return 'Lead Time';
  if (lower.includes('doc')) return 'Docs';
  if (lower.includes('sla')) return 'SLA';
  if (lower.includes('claim')) return 'Claims';
  if (lower.includes('full')) return 'In Full';
  return name.split(/\s+/)[0] || name;
};

const latestScorecard = computed(() => {
  const code = activeSupplierCode.value;
  const sup = activePortalSupplier.value;
  const published = supplierScorecardsStore.value
    .filter((sc) => sc.supplier_id === code && sc.scorecard_status_lookup_value_id === 'published')
    .sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? ''))[0];

  if (published) {
    const band = getRatingBandById(published.supplier_rating_band_id);
    const gradeKey = band?.grade_lookup_value_id ?? 'satisfactory';
    const lines = getScorecardLines(published.id).map((l) => {
      const kpi = getKpiGroupLineById(l.supplier_kpi_group_line_id);
      return { name: kpi?.name ?? 'KPI', weight: kpi?.weight_percent ?? 0, score: l.score };
    });
    return {
      number: published.scorecard_number,
      period: `${formatDisplayDate(published.evaluation_period_start)} to ${formatDisplayDate(published.evaluation_period_end)}`,
      periodType: getPeriodTypeLabel(published.period_type_lookup_value_id),
      score: published.overall_score,
      gradeLabel: getScorecardGradeLabel(gradeKey),
      gradeColor: getScorecardGradeColor(gradeKey),
      reviewNote: published.review_note,
      lines
    };
  }
  if (sup?.scorecard && sup.scorecard.status === 'published') {
    return {
      number: sup.scorecard.scorecard_number,
      period: sup.scorecard.period_label,
      periodType: 'Quarterly',
      score: sup.scorecard.overall_score,
      gradeLabel: getGradeLabel(sup.scorecard.grade),
      gradeColor: getGradeBadgeColor(sup.scorecard.grade),
      reviewNote: '',
      lines: sup.scorecard.lines.map((l) => ({ name: l.name, weight: l.weight, score: l.score }))
    };
  }
  return null;
});

const rankedKpiLines = computed(() => [...(latestScorecard.value?.lines ?? [])].sort((a, b) => b.score - a.score));
const kpiChartCategories = computed(() => rankedKpiLines.value.map((l) => kpiShortLabel(l.name)));
const kpiChartSubtitles = computed(() => rankedKpiLines.value.map((l) => `${l.name}, weight ${l.weight}%`));
const kpiChartSeries = computed(() =>
  rankedKpiLines.value.length > 0 ? [{ name: 'Score', data: rankedKpiLines.value.map((l) => l.score) }] : []
);
const formatScoreTick = (v: number) => String(Math.round(v));

const supplierImprovementActions = computed(() =>
  supplierImprovementActionsStore.value.filter((a) => a.supplier_id === activeSupplierCode.value && a.state === 'active')
);
const openImprovementActions = computed(() =>
  supplierImprovementActions.value.filter((a) => !['verified', 'cancelled', 'completed'].includes(a.improvement_action_status_lookup_value_id))
);

const showActionCompletionModal = ref(false);
const activeActionRecord = ref<SupplierImprovementActionRecord | null>(null);
const actionCompletionNote = ref('');
const actionCompletionError = ref('');

const openActionCompletionModal = (act: SupplierImprovementActionRecord) => {
  activeActionRecord.value = act;
  actionCompletionNote.value = '';
  actionCompletionError.value = '';
  showActionCompletionModal.value = true;
};

const submitSupplierActionCompletion = () => {
  const act = activeActionRecord.value;
  if (!act) return;
  const note = actionCompletionNote.value.trim();
  if (!note) {
    actionCompletionError.value = 'Describe the corrective steps you completed for procurement review.';
    return;
  }
  actionCompletionError.value = '';
  act.improvement_action_status_lookup_value_id = 'completed';
  act.completed_at = todayIso();
  performanceActivityLogsStore.value.unshift({
    id: Date.now(),
    entityType: 'action',
    entityId: act.id,
    actor: `${activePortalSupplier.value?.legal_name ?? 'Supplier'} (Portal)`,
    action: `submitted completion for ${act.code} awaiting buyer verification — ${note}`,
    timestamp: formatDisplayDate(todayIso())
  });
  showActionCompletionModal.value = false;
  toast.success(`${act.code} submitted for buyer verification.`);
};

const updateSupplierActionStatus = (act: SupplierImprovementActionRecord, nextStatus: 'in_progress' | 'completed') => {
  if (nextStatus === 'completed') {
    openActionCompletionModal(act);
    return;
  }
  act.improvement_action_status_lookup_value_id = nextStatus;
  performanceActivityLogsStore.value.unshift({
    id: Date.now(),
    entityType: 'action',
    entityId: act.id,
    actor: `${activePortalSupplier.value?.legal_name ?? 'Supplier'} (Portal)`,
    action: `started remediation work on ${act.code}.`,
    timestamp: formatDisplayDate(todayIso())
  });
  toast.success(`${act.code} marked in progress.`);
};

const frameworkPct = (utilized: number, ceiling: number) => (ceiling > 0 ? Math.min(100, Math.round((utilized / ceiling) * 100)) : 0);
const milestoneProgress = (milestones: PortalContractMilestone[]) =>
  `${milestones.filter((m) => m.status === 'accepted' || m.status === 'invoiced').length} of ${milestones.length} milestones done`;

// ═════════════════════════════════════════════════════════════════════════════
// SHARED RECORD DETAIL (Surface Escalation Law: Modal for concise records,
// Bottom Drawer for rich multi-line / interactive records)
// ═════════════════════════════════════════════════════════════════════════════
type DetailKind = PortalDetailKind;

interface DetailAction {
  label: string;
  variant: 'primary' | 'secondary-gray';
  run: () => void;
}
interface DetailClauseItem {
  clause_number: string;
  title: string;
  body: string;
  is_modified: boolean;
}
interface DetailView {
  surface: 'modal' | 'drawer';
  modalWidth?: 'md' | 'lg';
  drawerWidth?: string;
  infoTitle?: string;
  title: string;
  subtitle: string;
  badge?: { label: string; color: BadgeColor };
  fields: { label: string; value: string }[];
  secondaryFieldsTitle?: string;
  secondaryFields?: { label: string; value: string }[];
  tables: { title: string; columns: string[]; rows: string[][] }[];
  collapsibleTables?: { title: string; columns: string[]; rows: string[][] }[];
  clauses?: DetailClauseItem[];
  noteLabel?: string;
  note?: string;
  actions: DetailAction[];
}

const frameworkTypeLabel = (t: string) =>
  t === 'quantity_contract' ? 'Quantity Contract' : t === 'rate_contract' ? 'Rate Contract' : 'Value Contract';
const contractTypeLabel = (t: string) =>
  t === 'maintenance' ? 'Maintenance' : t === 'service' ? 'Service' : t === 'works' ? 'Works' : 'Supply';
const amendmentTypeLabel = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const signatureMethodLabel = (m: string) =>
  m === 'portal_acceptance' ? 'Portal Acceptance' : m === 'digital_certificate' ? 'Digital Certificate' : 'Wet Ink';

const showDetail = ref(false);
const detailTarget = ref<{ kind: DetailKind; id: number; forceSurface?: 'modal' | 'drawer' } | null>(null);
const openDetail = (kind: DetailKind, id: number, forceSurface?: 'modal' | 'drawer') => {
  detailTarget.value = { kind, id, forceSurface };
  showDetail.value = true;
};
const closeDetail = () => {
  showDetail.value = false;
};

const activeDetailSurface = computed<'modal' | 'drawer' | null>(() => {
  if (!detailView.value) return null;
  return detailTarget.value?.forceSurface ?? detailView.value.surface;
});
const showDetailModal = computed(() => showDetail.value && activeDetailSurface.value === 'modal');
const showDetailDrawer = computed({
  get: () => showDetail.value && activeDetailSurface.value === 'drawer',
  set: (v: boolean) => {
    if (!v) showDetail.value = false;
  }
});

const handleDetailKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && showDetailModal.value) {
    closeDetail();
  }
};
onMounted(() => window.addEventListener('keydown', handleDetailKeydown));
onUnmounted(() => window.removeEventListener('keydown', handleDetailKeydown));
watch(showDetailModal, (open) => {
  document.body.style.overflow = open ? 'hidden' : '';
});

const buildDetailView = (kind: DetailKind, id: number): DetailView | null => {
  if (kind === 'po') {
    const po = supplierPos.value.find((x) => x.id === id);
    if (!po) return null;
    const actions: DetailAction[] = [];
    if (po.status === 'issued') actions.push({ label: 'Acknowledge Order', variant: 'primary', run: () => acknowledgePo(po) });
    actions.push({ label: 'Confirm Promised Date', variant: 'secondary-gray', run: () => openPoDateModal(po) });
    if (po.status !== 'completed') {
      actions.push({ label: 'Request Change', variant: 'secondary-gray', run: () => openPoChangeDrawer(po) });
      actions.push({ label: 'Create Delivery Notice', variant: 'secondary-gray', run: () => openCreateDeliveryPage(po.po_number) });
    }
    return {
      surface: 'drawer',
      modalWidth: 'lg',
      infoTitle: 'Order Information',
      title: po.title,
      subtitle: `${po.po_number} · ${formatCurrency(po.total_amount, po.currency_id)}`,
      badge: poStatusMeta(po.status),
      fields: [
        { label: 'Issued', value: formatDisplayDate(po.issued_at) },
        { label: 'Delivery Date', value: formatDisplayDate(po.supplier_promised_date || po.expected_delivery_date) },
        { label: 'Location', value: po.delivery_location },
        { label: 'Total', value: formatCurrency(po.total_amount, po.currency_id) },
        { label: 'Received', value: `${po.received_pct}%` }
      ],
      tables: [
        {
          title: 'Order Lines',
          columns: ['Line', 'Item', 'Ordered', 'Delivered', 'Unit'],
          rows: getPoLines(po.po_number).map((l) => [String(l.line_number), l.description, String(l.ordered_qty), String(l.delivered_qty), l.uom])
        }
      ],
      note: po.supplier_note || undefined,
      actions
    };
  }
  if (kind === 'notice') {
    const dn = supplierDeliveryNotices.value.find((x) => x.id === id);
    if (!dn) return null;
    return {
      surface: 'drawer',
      modalWidth: 'lg',
      infoTitle: 'Delivery Information',
      title: dn.notice_number,
      subtitle: dn.supplier_notice_number ? `${dn.purchase_order_number} · Dispatch ${dn.supplier_notice_number}` : `${dn.purchase_order_number} · Delivery notice`,
      badge: noticeStatusMeta(dn.status),
      fields: [
        { label: 'Purchase Order', value: dn.purchase_order_number },
        { label: 'Dispatch Date', value: formatDisplayDate(dn.dispatch_date) },
        { label: 'Expected Arrival', value: formatDisplayDate(dn.expected_arrival_date) },
        { label: 'Vehicle', value: dn.carrier_vehicle },
        { label: 'Waybill', value: dn.waybill_reference },
        { label: 'Driver', value: dn.driver_name ? `${dn.driver_name} ${dn.driver_phone ?? ''}`.trim() : 'Not given' }
      ],
      tables: [
        {
          title: 'Announced Items',
          columns: ['Item', 'Quantity', 'Batch', 'Expiry'],
          rows: (dn.lines ?? []).map((l) => [l.description, `${l.announced_qty} ${l.uom}`, l.batch_number || 'None', l.expiry_date ? formatDisplayDate(l.expiry_date) : 'None'])
        }
      ],
      note: dn.notes || undefined,
      actions: [
        ...(dn.status !== 'received' ? [{ label: 'Edit', variant: 'primary' as const, run: () => openEditDeliveryPage(dn) }] : []),
        ...(dn.status === 'dispatched' ? [{ label: 'In Transit', variant: 'secondary-gray' as const, run: () => { dn.status = 'in_transit'; toast.info(`${dn.notice_number} marked in transit.`); } }] : [])
      ]
    };
  }
  if (kind === 'return') {
    const ret = supplierReturns.value.find((x) => x.id === id);
    if (!ret) return null;
    const actions: DetailAction[] = [];
    if (ret.status !== 'credited') actions.push({ label: ret.credit_note_ref ? 'Update Credit Note' : 'Attach Credit Note', variant: 'primary', run: () => openCreditNoteModal(ret) });
    if (ret.status === 'issued') actions.push({ label: 'Picked Up', variant: 'secondary-gray', run: () => markReturnPickedUp(ret) });
    if (ret.status === 'issued' || ret.status === 'picked_up') actions.push({ label: 'Dispute', variant: 'secondary-gray', run: () => flagReturnDisputed(ret) });
    return {
      surface: 'modal',
      modalWidth: 'md',
      title: ret.return_number,
      subtitle: 'Supplier return note',
      badge: returnStatusMeta(ret.status),
      fields: [
        { label: 'Purchase Order', value: ret.purchase_order_number },
        { label: 'Goods Receipt', value: ret.grn_number },
        { label: 'Return Date', value: formatDisplayDate(ret.return_date) },
        { label: 'Quantity', value: `${ret.returned_qty} ${ret.uom}` },
        { label: 'Value', value: formatCurrency(ret.return_value, ret.currency_id) },
        { label: 'Credit Note', value: ret.credit_note_ref || 'Not yet attached' }
      ],
      tables: [],
      noteLabel: 'Return Reason',
      note: ret.reason,
      actions
    };
  }
  if (kind === 'receipt') {
    const rec = supplierReceipts.value.find((x) => x.id === id);
    if (!rec) return null;
    return {
      surface: 'modal',
      modalWidth: 'md',
      title: rec.ref_number,
      subtitle: rec.kind,
      badge: receiptVerdictMeta(rec.verdict),
      fields: [
        { label: 'Purchase Order', value: rec.purchase_order_number },
        { label: 'Received', value: formatDisplayDate(rec.received_at) },
        { label: 'Delivered', value: `${rec.delivered_qty} ${rec.uom}` },
        { label: 'Counted', value: `${rec.received_qty} ${rec.uom}` },
        { label: 'Accepted', value: `${rec.accepted_qty} ${rec.uom}` },
        { label: 'Summary', value: rec.summary }
      ],
      tables: [],
      noteLabel: 'Inspection Remark',
      note: rec.note || undefined,
      actions: []
    };
  }
  if (kind === 'shipment') {
    const sh = supplierImportShipments.value.find((x) => x.id === id);
    if (!sh) return null;
    return {
      surface: 'drawer',
      modalWidth: 'lg',
      infoTitle: 'Shipment Information',
      title: sh.shipment_number,
      subtitle: `Letter of credit ${sh.lc_reference} · ETA ${formatDisplayDate(sh.eta_date)}`,
      badge: shipmentStatusMeta(sh.status),
      fields: [
        { label: 'Orders', value: sh.po_numbers },
        { label: 'Incoterm', value: sh.incoterm },
        { label: 'Port of Loading', value: sh.port_of_loading },
        { label: 'Port of Discharge', value: sh.port_of_discharge },
        { label: 'Vessel', value: sh.vessel_ref },
        { label: 'Expected Arrival', value: formatDisplayDate(sh.eta_date) }
      ],
      tables: [],
      note: 'A scan lets customs pre-check a document. Only the physical original clears the shipment.',
      actions: []
    };
  }
  if (kind === 'invoice') {
    const inv = supplierInvoices.value.find((x) => x.id === id);
    if (!inv) return null;
    return {
      surface: 'modal',
      modalWidth: 'md',
      title: inv.invoice_number,
      subtitle: inv.reference_number ? `${inv.reference_number} · ${inv.purchase_order_number}` : `Order ${inv.purchase_order_number}`,
      badge: invoiceMatchMeta(inv.match_verdict),
      fields: [
        { label: 'Invoice Type', value: invoiceTypeLabel(inv.invoice_type) },
        { label: 'Fiscal Receipt No', value: inv.fiscal_invoice_number || 'Not recorded' },
        { label: 'Invoice Date', value: formatDisplayDate(inv.invoice_date) },
        { label: 'Due Date', value: formatDisplayDate(inv.due_date) },
        { label: 'Subtotal', value: inv.subtotal !== undefined ? formatCurrency(inv.subtotal, inv.currency_id) : '—' },
        { label: 'VAT', value: inv.vat_amount !== undefined ? formatCurrency(inv.vat_amount, inv.currency_id) : '—' },
        { label: 'Withholding', value: inv.withholding_amount ? formatCurrency(inv.withholding_amount, inv.currency_id) : 'None' },
        { label: 'Grand Total', value: formatCurrency(inv.amount, inv.currency_id) },
        { label: 'Attachment', value: inv.attachment_ref || 'Not attached' }
      ],
      secondaryFieldsTitle: 'Buyer Matching & Payment (Read-Only)',
      secondaryFields: [
        { label: 'Applied Policy', value: `${inv.match_type} Match` },
        { label: 'AP Handover Ref', value: inv.ap_handover_ref || 'Not handed over' },
        { label: 'Payment Status', value: invoicePaymentLabel(inv.payment_status) }
      ],
      tables: [],
      noteLabel: 'Matching Note',
      note: inv.exception_note || undefined,
      actions: []
    };
  }
  if (kind === 'contract') {
    const con = supplierContracts.value.find((x) => x.id === id);
    if (!con) return null;
    const contractTables: { title: string; columns: string[]; rows: string[][] }[] = [
      {
        title: 'Contract Lines',
        columns: ['Line', 'Description', 'Qty', 'Unit Price', 'Line Value', 'Consumed', 'Lead Days'],
        rows: con.lines.map((l) => [
          String(l.line_number),
          l.description,
          l.contracted_quantity !== null ? `${l.contracted_quantity} ${l.measurement_id}` : 'Rate only',
          l.unit_price !== null ? formatCurrency(l.unit_price, con.currency_id) : '—',
          formatCurrency(l.line_value, con.currency_id),
          formatCurrency(l.consumed_value, con.currency_id),
          l.lead_time_days !== null ? `${l.lead_time_days}d` : '—'
        ])
      },
      {
        title: 'Payment Milestones',
        columns: ['#', 'Milestone', 'Deliverable', 'Planned Date', 'Amount', 'Accepted', 'Payment Trigger', 'Status'],
        rows: con.milestones.map((m, idx) => [
          String(m.milestone_number ?? idx + 1),
          m.title,
          m.deliverable || '—',
          formatDisplayDate(m.due_date),
          formatCurrency(m.amount, con.currency_id),
          formatCurrency(m.accepted_value ?? 0, con.currency_id),
          m.is_payment_trigger !== false ? 'Yes' : 'No',
          milestoneStatusMeta(m.status).label
        ])
      }
    ];
    const secondaryContractTables: { title: string; columns: string[]; rows: string[][] }[] = [];
    if (con.amendments.length > 0) {
      secondaryContractTables.push({
        title: `Signed Amendments (${con.amendments.length})`,
        columns: ['#', 'Type', 'Reason', 'Value Before', 'Value After', 'Effective', 'Status'],
        rows: con.amendments.map((a) => [
          String(a.amendment_number),
          amendmentTypeLabel(a.amendment_type),
          a.reason,
          formatCurrency(a.value_before, con.currency_id),
          formatCurrency(a.value_after, con.currency_id),
          formatDisplayDate(a.effective_from),
          a.status === 'signed' ? 'Signed' : 'Pending Signature'
        ])
      });
    }
    if (con.signatories.length > 0) {
      secondaryContractTables.push({
        title: `Signatories (${con.signatories.length})`,
        columns: ['Side', 'Name', 'Title', 'Method', 'Signed Date', 'Reference'],
        rows: con.signatories.map((s) => [
          s.side === 'supplier' ? 'Supplier' : 'Witness',
          s.signer_name,
          s.signer_title,
          signatureMethodLabel(s.signature_method),
          s.signed_at ? formatDisplayDate(s.signed_at) : 'Pending',
          s.signature_reference
        ])
      });
    }
    return {
      surface: 'drawer',
      modalWidth: 'lg',
      drawerWidth: '780px',
      infoTitle: 'Contract Information',
      title: con.title,
      subtitle: `${con.contract_number} · ${contractTypeLabel(con.contract_type)} Contract · ${formatCurrency(con.total_value, con.currency_id)}`,
      badge: {
        label: con.status === 'active' ? 'Active' : con.status === 'expiring_soon' ? 'Expiring Soon' : 'Pending Signature',
        color: con.status === 'active' ? 'success' : 'warning'
      },
      fields: [
        { label: 'Contract Type', value: contractTypeLabel(con.contract_type) },
        { label: 'Effective Period', value: rangeText(con.start_date, con.end_date) },
        { label: 'Signed Date', value: con.signed_at ? formatDisplayDate(con.signed_at) : 'Awaiting signature' },
        { label: 'Contract Value', value: formatCurrency(con.total_value, con.currency_id) },
        { label: 'Payment Term', value: con.payment_term },
        { label: 'Advance', value: con.advance_percent ? `${con.advance_percent}% (${formatCurrency(con.advance_amount, con.currency_id)})` : 'None' },
        { label: 'Retention', value: con.retention_percent ? `${con.retention_percent}%` : 'None' },
        { label: 'Defect Liability', value: con.defect_liability_days ? `${con.defect_liability_days} days` : 'None' },
        { label: 'Auto Renew', value: con.auto_renew ? `Yes (${con.renewal_notice_days ?? 30}d notice)` : 'No' },
        { label: 'Termination Notice', value: con.termination_notice_days ? `${con.termination_notice_days} days` : 'Standard' },
        { label: 'Buying Unit', value: con.procurement_unit },
        { label: 'Category', value: con.procurement_category },
        { label: 'Contract Owner', value: con.contract_owner },
        { label: 'Supplier Contact', value: con.supplier_contact },
        { label: 'Source Award', value: con.award_recommendation_ref || 'Direct' }
      ],
      tables: contractTables,
      collapsibleTables: secondaryContractTables,
      clauses: con.clauses,
      actions: con.milestones
        .filter((m) => m.status === 'upcoming')
        .slice(0, 3)
        .map((m) => ({ label: `Mark Ready: ${m.title}`, variant: 'secondary-gray' as const, run: () => markMilestoneReady(m) }))
    };
  }
  if (kind === 'framework') {
    const fw = supplierFrameworks.value.find((x) => x.id === id);
    if (!fw) return null;
    const pct = frameworkPct(fw.utilized_amount, fw.ceiling_amount);
    const callOffRange =
      fw.minimum_call_off_amount !== null || fw.maximum_call_off_amount !== null
        ? `${fw.minimum_call_off_amount !== null ? formatCurrency(fw.minimum_call_off_amount, fw.currency_id) : 'No min'} to ${fw.maximum_call_off_amount !== null ? formatCurrency(fw.maximum_call_off_amount, fw.currency_id) : 'No max'}`
        : 'No cap';
    return {
      surface: 'modal',
      modalWidth: 'lg',
      title: fw.title,
      subtitle: `${fw.agreement_number} · ${frameworkTypeLabel(fw.agreement_type)}`,
      badge: fw.status === 'active' ? { label: 'Active', color: 'success' } : { label: fw.status === 'expiring_soon' ? 'Expiring Soon' : 'Exhausted', color: fw.status === 'expiring_soon' ? 'warning' : 'error' },
      fields: [
        { label: 'Agreement Type', value: frameworkTypeLabel(fw.agreement_type) },
        { label: 'Validity Period', value: rangeText(fw.valid_from, fw.valid_to) },
        { label: 'Ceiling Value', value: formatCurrency(fw.ceiling_amount, fw.currency_id) },
        { label: 'Utilized', value: `${formatCurrency(fw.utilized_amount, fw.currency_id)} (${pct}%)` },
        { label: 'Remaining', value: formatCurrency(Math.max(0, fw.ceiling_amount - fw.utilized_amount), fw.currency_id) },
        { label: 'Ceiling Quantity', value: fw.ceiling_quantity !== null ? String(fw.ceiling_quantity) : 'Value capped' },
        { label: 'Call-Off Limits', value: callOffRange },
        { label: 'Payment Term', value: fw.payment_term },
        { label: 'Category', value: fw.procurement_category },
        { label: 'Buying Unit', value: fw.procurement_unit },
        { label: 'Price Revision', value: fw.price_revision_allowed ? `Allowed (${fw.price_revision_note})` : 'Fixed for term' },
        { label: 'Auto Renew', value: fw.auto_renew ? `Yes (${fw.renewal_notice_days ?? 30}d notice)` : `No (${fw.renewal_notice_days ?? 30}d review)` },
        { label: 'Source Award', value: fw.award_recommendation_ref || 'Direct' },
        { label: 'Linked Contract', value: fw.contract_ref || 'Standalone' }
      ],
      tables: fw.lines.length > 0
        ? [
            {
              title: 'Agreed Price Book',
              columns: ['#', 'Item', 'Agreed Price', 'Qty Band', 'Committed', 'Consumed', 'Lead'],
              rows: fw.lines.map((l) => [
                String(l.line_number),
                l.description,
                `${formatCurrency(l.agreed_unit_price, fw.currency_id)} / ${l.measurement_id}`,
                `${l.minimum_quantity ?? 1}–${l.maximum_quantity ?? '∞'}`,
                l.committed_quantity !== null ? `${l.committed_quantity} ${l.measurement_id}` : '—',
                `${l.consumed_quantity} ${l.measurement_id}`,
                l.lead_time_days !== null ? `${l.lead_time_days}d` : '—'
              ])
            }
          ]
        : [],
      noteLabel: 'Agreed Terms',
      note: fw.terms || undefined,
      actions: []
    };
  }
  if (kind === 'guarantee') {
    const g = supplierGuarantees.value.find((x) => x.id === id);
    if (!g) return null;
    const request = supplierDocRequests.value.find((r) => r.related_ref === g.guarantee_number && (r.status === 'requested' || r.status === 'returned'));
    return {
      surface: 'modal',
      modalWidth: 'md',
      title: `${g.guarantee_type} Guarantee`,
      subtitle: g.guarantee_number,
      badge: { label: g.status === 'active' ? 'Active' : g.status === 'expiring_soon' ? 'Expiring Soon' : 'Released', color: g.status === 'active' ? 'success' : g.status === 'expiring_soon' ? 'warning' : 'blue' },
      fields: [
        { label: 'Issuing Bank', value: g.issuing_bank },
        { label: 'Linked Contract / Ref', value: g.reference_doc },
        { label: 'Amount', value: formatCurrency(g.amount, g.currency_id) },
        { label: 'Valid Until', value: formatDisplayDate(g.valid_to) }
      ],
      tables: [],
      noteLabel: 'Open Request',
      note: request ? `Procurement asked for: ${request.title}` : undefined,
      actions: request ? [{ label: 'Reply to Request', variant: 'primary', run: () => openReplyDrawer(request) }] : []
    };
  }
  if (kind === 'claim') {
    const cl = supplierClaims.value.find((x) => x.id === id);
    if (!cl) return null;
    return {
      surface: 'modal',
      modalWidth: 'md',
      title: cl.claim_number,
      subtitle: `Source ${cl.source_ref}`,
      badge: { label: claimStatusLabel(cl.status), color: claimStatusColor(cl.status) },
      fields: [
        { label: 'Raised', value: formatDisplayDate(cl.raised_at) },
        { label: 'Claimed', value: formatCurrency(cl.claimed_amount, cl.currency_id) },
        { label: 'Agreed', value: cl.agreed_amount !== null ? formatCurrency(cl.agreed_amount, cl.currency_id) : 'Not agreed yet' },
        { label: 'Recovered', value: formatCurrency(cl.recovered_amount, cl.currency_id) }
      ],
      tables: [],
      noteLabel: 'Claim Basis',
      note: cl.supplier_response ? `${cl.reason} Supplier response: ${cl.supplier_response}` : cl.reason,
      actions: cl.status !== 'settled' ? [{ label: 'Respond to Claim', variant: 'primary', run: () => openClaimDrawer(cl) }] : []
    };
  }
  if (kind === 'request') {
    const req = supplierDocRequests.value.find((x) => x.id === id);
    if (!req) return null;
    return {
      surface: 'modal',
      modalWidth: 'md',
      title: req.title,
      subtitle: `Related to ${req.related_ref}`,
      badge: docRequestMeta(req.status),
      fields: [
        { label: 'Requested By', value: req.requested_by },
        { label: 'Requested On', value: formatDisplayDate(req.requested_at) },
        { label: 'Due', value: formatDisplayDate(req.due_date) },
        { label: 'Attachment', value: req.attachment_ref || 'Nothing sent yet' }
      ],
      tables: [],
      noteLabel: req.status === 'returned' ? 'Officer Feedback' : 'Reason',
      note: req.status === 'returned' ? `${req.reason} Returned: ${req.officer_remark}` : req.reason,
      actions: req.status !== 'accepted' ? [{ label: req.status === 'submitted' ? 'Send Again' : 'Reply', variant: 'primary', run: () => openReplyDrawer(req) }] : []
    };
  }
  if (kind === 'action') {
    const act = supplierImprovementActions.value.find((x) => x.id === id);
    if (!act) return null;
    const started = act.improvement_action_status_lookup_value_id === 'in_progress';
    const done = ['completed', 'verified', 'cancelled'].includes(act.improvement_action_status_lookup_value_id);
    const notes: string[] = [];
    if (act.finding) notes.push(`Finding: ${act.finding}`);
    if (act.required_action) notes.push(`Required action: ${act.required_action}`);
    if (act.verification_note) notes.push(`Buyer verification: ${act.verification_note}`);
    if (act.effectiveness_note) notes.push(`Effectiveness check: ${act.effectiveness_note}`);
    return {
      surface: 'modal',
      modalWidth: 'md',
      title: act.title,
      subtitle: act.code,
      badge: { label: getImprovementStatusLabel(act.improvement_action_status_lookup_value_id), color: getImprovementStatusColor(act.improvement_action_status_lookup_value_id) },
      fields: [
        { label: 'Type', value: getImprovementTypeLabel(act.action_type_lookup_value_id) },
        { label: 'Target Date', value: formatDisplayDate(act.target_date) },
        ...(act.completed_at ? [{ label: 'Completed On', value: formatDisplayDate(act.completed_at) }] : []),
        ...(act.verified_at ? [{ label: 'Verified On', value: formatDisplayDate(act.verified_at) }] : []),
        ...(act.effectiveness_verified_at ? [{ label: 'Effectiveness Confirmed', value: formatDisplayDate(act.effectiveness_verified_at) }] : [])
      ],
      tables: [],
      noteLabel: 'Remediation Details & Review',
      note: notes.join(' · ') || undefined,
      actions: done ? [] : [{ label: started ? 'Submit Completion' : 'Start Remediation', variant: 'primary', run: () => updateSupplierActionStatus(act, started ? 'completed' : 'in_progress') }]
    };
  }
  return null;
};

const detailView = computed(() => (detailTarget.value ? buildDetailView(detailTarget.value.kind, detailTarget.value.id) : null));
const shipmentDetail = computed(() =>
  detailTarget.value?.kind === 'shipment' ? supplierImportShipments.value.find((s) => s.id === detailTarget.value!.id) ?? null : null
);
const runDetailAction = (action: DetailAction) => {
  closeDetail();
  action.run();
};

const returnStatusMeta = (s: string): { label: string; color: BadgeColor } =>
  s === 'credited'
    ? { label: 'Credited', color: 'success' }
    : s === 'picked_up'
      ? { label: 'Picked Up', color: 'blue' }
      : s === 'disputed'
        ? { label: 'Disputed', color: 'error' }
        : { label: 'Awaiting Credit', color: 'warning' };

// ─── Needs Your Response ─────────────────────────────────────────────────────
interface ActionItem {
  key: string;
  title: string;
  sub: unknown[];
  cta: string;
  run: () => void;
  detail?: { kind: DetailKind; id: number };
}
const actionItems = computed<ActionItem[]>(() => {
  const items: ActionItem[] = [];
  for (const t of myTenders.value.filter((x) => x.needsAck)) {
    items.push({
      key: `bid-${t.rfq.id}`,
      title: `Acknowledge invitation to ${t.rfq.title}`,
      sub: [t.rfq.rfq_number, `Closes ${formatDisplayDate(t.rfq.closing_at)}`],
      cta: 'Open Bid',
      run: () => openTenderDetail(t.rfq.id)
    });
  }
  for (const t of myTenders.value.filter((x) => x.bucket === 'to_submit')) {
    items.push({
      key: `submit-${t.rfq.id}`,
      title: `Submit bid for ${t.rfq.title}`,
      sub: [t.rfq.rfq_number, `Closes ${formatDisplayDate(t.rfq.closing_at)}`, t.openItemsText],
      cta: 'Open Bid',
      run: () => openTenderDetail(t.rfq.id)
    });
  }
  for (const po of supplierPos.value.filter((p) => p.status === 'issued')) {
    items.push({
      key: `po-${po.id}`,
      title: `Acknowledge order ${po.title}`,
      sub: [po.po_number, formatCurrency(po.total_amount, po.currency_id)],
      cta: 'Acknowledge',
      run: () => acknowledgePo(po),
      detail: { kind: 'po', id: po.id }
    });
  }
  for (const req of openDocRequests.value) {
    items.push({
      key: `doc-${req.id}`,
      title: req.title,
      sub: [req.status === 'returned' ? 'Returned for correction' : `Due ${formatDisplayDate(req.due_date)}`, req.related_ref],
      cta: 'Reply',
      run: () => openReplyDrawer(req),
      detail: { kind: 'request', id: req.id }
    });
  }
  for (const ret of supplierReturns.value.filter((r) => r.status === 'issued' && !r.credit_note_ref)) {
    items.push({
      key: `ret-${ret.id}`,
      title: `Attach credit note for return ${ret.return_number}`,
      sub: [formatCurrency(ret.return_value, ret.currency_id), ret.purchase_order_number],
      cta: 'Attach',
      run: () => openCreditNoteModal(ret),
      detail: { kind: 'return', id: ret.id }
    });
  }
  for (const cl of supplierClaims.value.filter((c) => c.status === 'open' || c.status === 'under_review')) {
    items.push({
      key: `claim-${cl.id}`,
      title: `Respond to claim ${cl.claim_number}`,
      sub: [formatCurrency(cl.claimed_amount, cl.currency_id), cl.source_ref],
      cta: 'Respond',
      run: () => openClaimDrawer(cl),
      detail: { kind: 'claim', id: cl.id }
    });
  }
  for (const inv of supplierInvoices.value.filter((i) => i.match_verdict === 'exception_hold')) {
    items.push({
      key: `inv-${inv.id}`,
      title: `Invoice ${inv.invoice_number} is on hold`,
      sub: [inv.exception_note],
      cta: 'Open Invoices',
      run: () => goToTab('invoices', 'invoices'),
      detail: { kind: 'invoice', id: inv.id }
    });
  }
  for (const act of openImprovementActions.value) {
    const started = act.improvement_action_status_lookup_value_id === 'in_progress';
    items.push({
      key: `sia-${act.id}`,
      title: `${started ? 'Submit completion of' : 'Start'} improvement action ${act.title}`,
      sub: [act.code, `Due ${formatDisplayDate(act.target_date)}`],
      cta: started ? 'Submit' : 'Start',
      run: () => updateSupplierActionStatus(act, started ? 'completed' : 'in_progress'),
      detail: { kind: 'action', id: act.id }
    });
  }
  if (pendingImportOriginalsCount.value > 0) {
    const firstPendingShipment = supplierImportShipments.value.find((sh) => sh.documents.some((d) => !d.original_received));
    items.push({
      key: 'imports',
      title: 'Send original customs documents',
      sub: [firstPendingShipment?.shipment_number, `${plural(pendingImportOriginalsCount.value, 'original')} still pending`],
      cta: 'Open Imports',
      run: () => goToTab('deliveries', 'imports'),
      detail: firstPendingShipment ? { kind: 'shipment', id: firstPendingShipment.id } : undefined
    });
  }
  return items;
});

// ═════════════════════════════════════════════════════════════════════════════
// ALERTS — grouped collapsible cards, source record shown in a modal
// ═════════════════════════════════════════════════════════════════════════════
const alertSearch = ref('');
const alertCategoryFilter = ref('');
const alertStatusFilter = ref('');
const showAlertFilters = ref(false);

const supplierNotifications = computed(() => portalNotificationsStore.value.filter((n) => n.supplier_id === currentSupplierId.value));
const unreadAlertsCount = computed(() => getUnreadCountForSupplier(currentSupplierId.value));

const notifGroupLabel = (cat: PortalNotifCategory): string => {
  if (cat === 'invitation' || cat === 'addendum' || cat === 'clarification') return 'Bidding';
  if (cat === 'po' || cat === 'delivery' || cat === 'return') return 'Deliveries';
  if (cat === 'invoice' || cat === 'claim' || cat === 'guarantee') return 'Billing';
  return 'Updates';
};

const alertCategoryOptions = [
  { value: '', label: 'All Categories' },
  { value: 'Bidding', label: 'Bidding' },
  { value: 'Deliveries', label: 'Deliveries' },
  { value: 'Billing', label: 'Billing' },
  { value: 'Updates', label: 'Updates' }
];
const alertStatusOptions = [
  { value: '', label: 'All Alerts' },
  { value: 'unread', label: 'Unread' },
  { value: 'read', label: 'Read' }
];
const alertFilterCount = computed(() => [alertCategoryFilter.value, alertStatusFilter.value].filter(Boolean).length);
const resetAlertFilters = () => {
  alertCategoryFilter.value = '';
  alertStatusFilter.value = '';
};

const filteredNotifications = computed(() => {
  const q = alertSearch.value.trim().toLowerCase();
  return supplierNotifications.value.filter((n) => {
    if (q && !`${n.title} ${n.message}`.toLowerCase().includes(q)) return false;
    if (alertCategoryFilter.value && notifGroupLabel(n.category) !== alertCategoryFilter.value) return false;
    if (alertStatusFilter.value === 'unread' && !n.unread) return false;
    if (alertStatusFilter.value === 'read' && n.unread) return false;
    return true;
  });
});

const alertGroups = computed(() =>
  ['Bidding', 'Deliveries', 'Billing', 'Updates']
    .map((label) => {
      const items = filteredNotifications.value.filter((n) => notifGroupLabel(n.category) === label);
      return { label, items, unread: items.filter((n) => n.unread).length };
    })
    .filter((g) => g.items.length > 0)
);

const markAllAlertsRead = () => {
  for (const n of supplierNotifications.value) n.unread = false;
  toast.info('All alerts marked read.');
};

// Resolve the record an alert was raised from (prefers explicit openKind/openId, falls back to text ref)
const resolveAlertRef = (n: PortalNotification): { kind: DetailKind; id: number } | null => {
  if (n.openKind && n.openId) return { kind: n.openKind, id: n.openId };
  const text = `${n.title} ${n.message}`;
  const inv = supplierInvoices.value.find((x) => text.includes(x.invoice_number));
  if (inv) return { kind: 'invoice', id: inv.id };
  const ret = supplierReturns.value.find((x) => text.includes(x.return_number));
  if (ret) return { kind: 'return', id: ret.id };
  const claim = supplierClaims.value.find((x) => text.includes(x.claim_number));
  if (claim) return { kind: 'claim', id: claim.id };
  const fw = supplierFrameworks.value.find((x) => text.includes(x.agreement_number));
  if (fw) return { kind: 'framework', id: fw.id };
  const g = supplierGuarantees.value.find((x) => text.includes(x.guarantee_number));
  if (g) return { kind: 'guarantee', id: g.id };
  const con = supplierContracts.value.find((x) => text.includes(x.contract_number));
  if (con) return { kind: 'contract', id: con.id };
  const dn = supplierDeliveryNotices.value.find((x) => text.includes(x.notice_number));
  if (dn) return { kind: 'notice', id: dn.id };
  const req = supplierDocRequests.value.find((x) => text.includes(x.title));
  if (req) return { kind: 'request', id: req.id };
  const act = supplierImprovementActions.value.find((x) => text.includes(x.code));
  if (act) return { kind: 'action', id: act.id };
  const po = supplierPos.value.find((x) => text.includes(x.po_number));
  if (po) return { kind: 'po', id: po.id };
  return null;
};

const showAlertModal = ref(false);
const activeAlert = ref<PortalNotification | null>(null);
const alertRelatedView = computed(() => {
  if (!activeAlert.value) return null;
  const source = resolveAlertRef(activeAlert.value);
  return source ? buildDetailView(source.kind, source.id) : null;
});
const openAlert = (n: PortalNotification) => {
  n.unread = false;
  activeAlert.value = n;
  showAlertModal.value = true;
};
const goToAlertSource = () => {
  const n = activeAlert.value;
  if (!n) return;
  showAlertModal.value = false;

  // Dedicated full page (e.g. Tender workspace for invitations/addenda/clarifications)
  if (n.targetRoute.includes('/tenders/')) {
    router.push(n.targetRoute);
    return;
  }

  const refTarget = resolveAlertRef(n);
  const [pathPart, queryPart = ''] = n.targetRoute.split('?');
  const params = new URLSearchParams(queryPart);
  const queryObj: Record<string, string> = {};
  params.forEach((v, k) => {
    queryObj[k] = v;
  });

  if (refTarget) {
    // Switch tab + automatically open the exact record's Modal or Bottom Drawer
    if (!queryObj.tab) {
      if (['po', 'notice', 'return', 'receipt', 'shipment'].includes(refTarget.kind)) queryObj.tab = 'deliveries';
      else if (['invoice', 'contract', 'guarantee', 'claim'].includes(refTarget.kind)) queryObj.tab = 'invoices';
      else if (refTarget.kind === 'request') queryObj.tab = 'details';
      else queryObj.tab = 'overview';
    }
    queryObj.openKind = refTarget.kind;
    queryObj.openId = String(refTarget.id);
  }

  router.push({ path: pathPart || `/procurement/supplier-portal/${currentSupplierId.value}`, query: queryObj });
};

// ═════════════════════════════════════════════════════════════════════════════
// DETAILS (read-only company, portal users; verification & documents)
// ═════════════════════════════════════════════════════════════════════════════
const otpCodeInput = ref('');
const verificationSteps = computed<BaseStepperItem<string>[]>(() => {
  const v = currentVerification.value;
  const stage = v.stage;
  return [
    { id: 'application', label: 'Application', subtitle: formatDisplayDate(v.submitted_at), state: stage === 'application' ? 'active' : 'done' },
    {
      id: 'contact_otp',
      label: 'Contact OTP',
      subtitle: v.email_verified_at && v.phone_verified_at ? 'Confirmed' : v.email_verified_at ? 'Phone pending' : 'Email pending',
      state: stage === 'application' ? 'queued' : stage === 'contact_otp' ? 'active' : 'done'
    },
    {
      id: 'compliance_review',
      label: 'Review',
      subtitle: v.reviewed_by || 'Queued',
      state: stage === 'application' || stage === 'contact_otp' ? 'queued' : stage === 'returned' ? 'error' : stage === 'compliance_review' || stage === 'renewal_due' ? 'active' : 'done'
    },
    { id: 'verified', label: 'Verified', subtitle: v.renewal_due_date ? formatDisplayDate(v.renewal_due_date) : 'Pending', state: stage === 'verified' ? 'done' : 'queued' }
  ];
});

const confirmContactOtp = (channel: 'email' | 'phone') => {
  const v = currentVerification.value;
  if (channel === 'phone' && otpCodeInput.value.trim().length > 0 && otpCodeInput.value.trim().length < 4) {
    toast.error('Enter the 6 digit SMS code.');
    return;
  }
  if (channel === 'email') v.email_verified_at = todayIso();
  else v.phone_verified_at = todayIso();
  otpCodeInput.value = '';
  if (v.email_verified_at && v.phone_verified_at && v.stage === 'contact_otp') {
    v.stage = 'compliance_review';
    v.officer_note = 'Both contacts verified via OTP. Queued for compliance review.';
    toast.success('Contact OTP verified. Moved to compliance review.');
  } else {
    toast.success(`${channel === 'email' ? 'Email' : 'Phone'} verified.`);
  }
};
const resendOtp = (channel: 'email' | 'phone') => {
  toast.info(`Verification code resent to ${channel === 'email' ? activePortalSupplier.value?.email : activePortalSupplier.value?.phone}.`);
};

const showRenewDocModal = ref(false);
const renewingDocId = ref<number | null>(null);
const renewDocForm = reactive({ document_type: '', reference_number: '', issued_at: todayIso(), expires_at: '' });
const openRenewDocModal = (doc: { id: number; document_type: string; reference_number: string; expires_at: string | null }) => {
  renewingDocId.value = doc.id;
  renewDocForm.document_type = doc.document_type;
  renewDocForm.reference_number = doc.reference_number;
  renewDocForm.issued_at = todayIso();
  renewDocForm.expires_at = doc.expires_at || '';
  showRenewDocModal.value = true;
};
const submitRenewDoc = () => {
  const sup = activePortalSupplier.value;
  if (!sup || renewingDocId.value === null || !renewDocForm.reference_number.trim()) {
    toast.error('Certificate reference is required.');
    return;
  }
  const existing = sup.documents.find((d) => d.id === renewingDocId.value);
  if (existing) {
    existing.reference_number = renewDocForm.reference_number.trim();
    existing.issued_at = renewDocForm.issued_at;
    existing.expires_at = renewDocForm.expires_at || null;
    existing.review_result = 'pending';
    existing.verified_by = null;
    toast.success(`${existing.document_type} renewal submitted for verification.`);
  }
  if (currentVerification.value.stage === 'returned') {
    currentVerification.value.stage = 'compliance_review';
    currentVerification.value.officer_note = 'Renewed document uploaded. Awaiting officer review.';
  }
  showRenewDocModal.value = false;
};

const showChangeReqDrawer = ref(false);
const changeReqForm = reactive({ scope: 'bank' as SupplierChangeRequestItem['scope'], proposed: {} as Record<string, string>, effective_from: todayIso(), reason: '' });
const changeScopeOptions = [
  { value: 'bank', label: 'Bank Account' },
  { value: 'identity', label: 'Legal Name' },
  { value: 'tax', label: 'TIN and VAT' },
  { value: 'address', label: 'Business Address' },
  { value: 'contact', label: 'Primary Contact' }
];
// One input per supplier field, so an approved request has an exact field to update
const changeFieldsForScope = (scope: SupplierChangeRequestItem['scope']): { key: string; current: string }[] => {
  const sup = activePortalSupplier.value;
  if (!sup) return [];
  if (scope === 'bank') return [{ key: 'Bank Account', current: sup.bank_summary }];
  if (scope === 'identity') return [{ key: 'Legal Name', current: sup.legal_name }];
  if (scope === 'tax') {
    return [
      { key: 'TIN', current: sup.tin },
      { key: 'VAT Registration', current: sup.vat_registration_number }
    ];
  }
  if (scope === 'address') return [{ key: 'Address', current: sup.address }];
  return [
    { key: 'Contact Person', current: sup.contact_person },
    { key: 'Email', current: sup.email },
    { key: 'Phone', current: sup.phone }
  ];
};
const changeFields = computed(() => changeFieldsForScope(changeReqForm.scope));
const onChangeScope = (scope: string | number) => {
  changeReqForm.scope = scope as SupplierChangeRequestItem['scope'];
  changeReqForm.proposed = {};
};
const openChangeReqDrawer = () => {
  changeReqForm.scope = 'bank';
  changeReqForm.proposed = {};
  changeReqForm.effective_from = todayIso();
  changeReqForm.reason = '';
  showChangeReqDrawer.value = true;
};
const submitChangeRequest = () => {
  const sup = activePortalSupplier.value;
  const changed = changeFields.value.filter((f) => {
    const next = (changeReqForm.proposed[f.key] ?? '').trim();
    return next !== '' && next !== f.current;
  });
  if (!sup || changed.length === 0 || !changeReqForm.reason.trim()) {
    toast.error('Enter at least one new value and the reason.');
    return;
  }
  const open = getOpenChangeRequest(sup, changeReqForm.scope);
  if (open) {
    toast.error(`${open.request_number} is still open for this scope. Wait for it to be decided.`);
    return;
  }
  const reqNo = `SCR-${new Date().getFullYear()}-${String(sup.change_requests.length + 12).padStart(4, '0')}`;
  sup.change_requests.unshift({
    id: Date.now(),
    request_number: reqNo,
    scope: changeReqForm.scope,
    channel: 'supplier_portal',
    channel_lookup_value_id: 'supplier_portal',
    reason: changeReqForm.reason.trim(),
    effective_from: changeReqForm.effective_from || null,
    status: 'submitted',
    supplier_change_status_lookup_value_id: 'submitted',
    current_values: Object.fromEntries(changed.map((f) => [f.key, f.current || '—'])),
    proposed_values: Object.fromEntries(changed.map((f) => [f.key, changeReqForm.proposed[f.key].trim()]))
  });
  showChangeReqDrawer.value = false;
  toast.success(`${reqNo} submitted. The existing record stays active until approved.`);
};
const formatChangePairs = (map: Record<string, string>) => Object.entries(map).map(([k, v]) => `${k} ${v}`).join(', ');

const pendingDocsCount = computed(
  () => activePortalSupplier.value?.documents.filter((d) => d.review_result === 'pending' || d.review_result === 'non_compliant').length ?? 0
);
const detailsAttentionCount = computed(() => (currentVerification.value.stage !== 'verified' ? 1 : 0) + pendingDocsCount.value + openDocRequests.value.length);
const docReviewLabel = (result: string) => {
  if (result === 'compliant') return 'Verified';
  if (result === 'non_compliant') return 'Renewal Needed';
  if (result === 'waived') return 'Waived';
  return 'Under Review';
};

// ─── Primary tabs (warning counts only when greater than zero) ───────────────
const deliveriesAttentionCount = computed(() => unackPoCount.value + openReturnsCount.value);
const invoicesAttentionCount = computed(() => invoiceExceptionCount.value + openClaimsCount.value);

const portalTabs = computed<BaseTabItem<PortalTab>[]>(() => {
  const attention = (n: number) => (n > 0 ? { count: n, countColor: 'warning' as const } : {});
  return [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, ...attention(actionItems.value.length) },
    { id: 'bidding', label: 'Bidding', icon: FileText, ...attention(pendingAckCount.value + toSubmitCount.value) },
    { id: 'deliveries', label: 'Deliveries', icon: Truck, ...attention(deliveriesAttentionCount.value) },
    { id: 'invoices', label: 'Invoices', icon: Receipt, ...attention(invoicesAttentionCount.value) },
    { id: 'price_lists', label: 'Price Lists', icon: FileSpreadsheet },
    { id: 'alerts', label: 'Alerts', icon: Bell, ...attention(unreadAlertsCount.value) },
    { id: 'details', label: 'Details', icon: Building2, ...attention(detailsAttentionCount.value) }
  ];
});

// ─── Display helpers ─────────────────────────────────────────────────────────
const noticeStatusMeta = (s: string): { label: string; color: BadgeColor } =>
  s === 'received' ? { label: 'Received', color: 'success' } : s === 'in_transit' ? { label: 'In Transit', color: 'primary' } : s === 'dispatched' ? { label: 'Announced', color: 'blue' } : { label: 'Draft', color: 'warning' };
const invoiceMatchMeta = (v: string): { label: string; color: BadgeColor } =>
  v === 'matched' ? { label: 'Matched', color: 'success' } : v === 'exception_hold' ? { label: 'Exception Hold', color: 'error' } : { label: 'Pending Match', color: 'warning' };
const invoicePaymentLabel = (v: string) => (v === 'paid' ? 'Paid' : v === 'handed_over' ? 'AP Handover' : v === 'on_hold' ? 'On Hold' : 'Under Review');
const claimStatusColor = (s: string): BadgeColor => (s === 'settled' ? 'success' : s === 'agreed' ? 'blue' : s === 'disputed' ? 'error' : 'warning');
const claimStatusLabel = (s: string) => (s === 'under_review' ? 'Under Review' : s.charAt(0).toUpperCase() + s.slice(1));
</script>

<template>
  <div v-if="activePortalSupplier" class="portal-workspace-page">
    <!-- Breadcrumb only. This page is a tabbed hub, so primary actions live inside each tab. -->
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
      <template #badge>
        <BaseBadge size="sm" :color="verificationMeta.color">{{ verificationMeta.label }}</BaseBadge>
      </template>
    </AppBreadcrumb>

    <!-- Compact hero and the 7 tabs -->
    <div class="portal-hero-card">
      <div class="hero-top-row">
        <div class="hero-identity">
          <BaseAvatar
            :src="activePortalSupplier.logo_url"
            :name="activePortalSupplier.legal_name"
            size="xl"
            status="company"
            :placeholder="!activePortalSupplier.logo_url"
            :bordered="true"
          />
          <div class="hero-text-stack">
            <h1 class="hero-name">{{ activePortalSupplier.legal_name }}</h1>
            <p class="hero-meta-line">
              <MetaLine :parts="[activePortalSupplier.code, activePortalSupplier.origin === 'local' ? 'Local' : 'Foreign', activePortalSupplier.business_type]" />
              <button v-if="heroVerificationHint" type="button" class="hero-inline-link" @click="goToTab('details')">{{ heroVerificationHint }}</button>
            </p>
          </div>
        </div>
      </div>
      <div class="hero-tabs-row">
        <BaseTabs :modelValue="activeTab" :tabs="portalTabs" type="rounded" size="sm" @update:modelValue="goToTab" />
      </div>
    </div>

    <!-- ═══════════════════ OVERVIEW ═══════════════════ -->
    <template v-if="activeTab === 'overview'">
      <div class="surface-card">
        <div class="section-header-row">
          <h2 class="section-title">Needs Your Response</h2>
          <span v-if="actionItems.length > 0" class="header-stat-note">{{ plural(actionItems.length, 'item') }}</span>
        </div>
        <div v-if="actionItems.length === 0" class="caught-up">
          <CheckCircle2 :size="20" class="caught-up-icon" />
          <span class="ov-title">You are all caught up</span>
          <span class="ov-sub">Nothing is waiting for a reply.</span>
        </div>
        <div v-else class="action-list">
          <div v-for="item in actionItems" :key="item.key" class="action-row">
            <div class="lead-stack">
              <span class="ov-title">{{ item.title }}</span>
              <MetaLine class="ov-sub" :parts="item.sub" />
            </div>
            <div class="action-buttons">
              <AppButton v-if="item.detail" variant="tertiary-gray" size="md" @click="openDetail(item.detail.kind, item.detail.id, 'modal')">View Details</AppButton>
              <AppButton variant="secondary-gray" size="md" @click="item.run">{{ item.cta }}</AppButton>
            </div>
          </div>
        </div>
      </div>

      <div class="overview-grid">
        <!-- Agreements -->
        <div class="surface-card">
          <h2 class="section-title">Agreements</h2>
          <div v-if="supplierFrameworks.length === 0 && supplierContracts.length === 0 && supplierGuarantees.length === 0" class="empty-inline">
            No framework agreements, contracts, or guarantees on file.
          </div>

          <div v-if="supplierFrameworks.length > 0" class="agreement-group">
            <span class="group-label">Framework Agreements</span>
            <div v-for="fw in supplierFrameworks" :key="fw.id" class="agreement-row">
              <div class="agreement-top">
                <div class="lead-stack">
                  <span class="ov-title">{{ fw.title }}</span>
                  <MetaLine class="ov-sub" :parts="[fw.agreement_number, rangeText(fw.valid_from, fw.valid_to)]" />
                </div>
                <div class="agreement-side">
                  <BaseBadge v-if="fw.status !== 'active'" size="sm" :color="fw.status === 'expiring_soon' ? 'warning' : 'error'">
                    {{ fw.status === 'expiring_soon' ? 'Expiring Soon' : 'Exhausted' }}
                  </BaseBadge>
                  <BaseTooltip text="View details">
                    <button type="button" class="btn-eye" aria-label="View framework agreement details" @click="openDetail('framework', fw.id)"><Eye :size="16" /></button>
                  </BaseTooltip>
                </div>
              </div>
              <div class="progress-track"><div class="progress-fill" :style="{ width: `${frameworkPct(fw.utilized_amount, fw.ceiling_amount)}%` }" /></div>
              <span class="ov-sub">{{ frameworkPct(fw.utilized_amount, fw.ceiling_amount) }}% used, <MoneyValue :value="formatCurrency(fw.utilized_amount, fw.currency_id)" /> of <MoneyValue :value="formatCurrency(fw.ceiling_amount, fw.currency_id)" /></span>
            </div>
          </div>

          <div v-if="supplierContracts.length > 0" class="agreement-group">
            <span class="group-label">Contracts</span>
            <div v-for="con in supplierContracts" :key="con.id" class="agreement-row">
              <div class="agreement-top">
                <div class="lead-stack">
                  <span class="ov-title">{{ con.title }}</span>
                  <MetaLine class="ov-sub" :parts="[con.contract_number, formatCurrency(con.total_value, con.currency_id), milestoneProgress(con.milestones)]" />
                </div>
                <div class="agreement-side">
                  <BaseBadge v-if="con.status !== 'active'" size="sm" color="warning">{{ con.status === 'expiring_soon' ? 'Expiring Soon' : 'Pending Signature' }}</BaseBadge>
                  <BaseTooltip text="View details">
                    <button type="button" class="btn-eye" aria-label="View contract details" @click="openDetail('contract', con.id)"><Eye :size="16" /></button>
                  </BaseTooltip>
                </div>
              </div>
            </div>
          </div>

          <div v-if="supplierGuarantees.length > 0" class="agreement-group">
            <span class="group-label">Bank Guarantees</span>
            <div v-for="g in supplierGuarantees" :key="g.id" class="agreement-row">
              <div class="agreement-top">
                <div class="lead-stack">
                  <span class="ov-title">{{ g.guarantee_type }} Guarantee</span>
                  <MetaLine class="ov-sub" :parts="[g.guarantee_number, g.issuing_bank, `Until ${formatDisplayDate(g.valid_to)}`]" />
                </div>
                <div class="agreement-side">
                  <BaseBadge v-if="g.status === 'expiring_soon'" size="sm" color="warning">Expiring Soon</BaseBadge>
                  <BaseTooltip text="View details">
                    <button type="button" class="btn-eye" aria-label="View guarantee details" @click="openDetail('guarantee', g.id)"><Eye :size="16" /></button>
                  </BaseTooltip>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Performance -->
        <div class="surface-card">
          <h2 class="section-title">Performance</h2>
          <div v-if="!latestScorecard" class="empty-inline">No scorecard has been published to this supplier yet.</div>
          <template v-else>
            <div class="score-head">
              <div class="score-figure">
                <span class="score-value">{{ latestScorecard.score.toFixed(1) }}</span>
                <span class="score-denom">out of 100</span>
              </div>
              <div class="lead-stack">
                <div class="title-with-badge">
                  <span class="ov-title">{{ latestScorecard.number }}</span>
                  <BaseBadge size="sm" :color="latestScorecard.gradeColor">{{ latestScorecard.gradeLabel }}</BaseBadge>
                </div>
                <MetaLine class="ov-sub" :parts="[latestScorecard.periodType, latestScorecard.period]" />
              </div>
            </div>
            <div v-if="kpiChartSeries.length > 0" class="perf-chart-wrap">
              <BarChart
                title="KPI Scores"
                :bare="true"
                :categories="kpiChartCategories"
                :category-subtitles="kpiChartSubtitles"
                :series="kpiChartSeries"
                orientation="horizontal"
                layout="single"
                palette="brand"
                :max-value="100"
                :show-values="true"
                :value-formatter="formatScoreTick"
                :height="176"
                empty-text="No KPI scores available."
              />
            </div>
            <p v-if="latestScorecard.reviewNote" class="ov-note">{{ latestScorecard.reviewNote }}</p>
          </template>

          <div v-if="supplierImprovementActions.length > 0" class="agreement-group">
            <span class="group-label">Improvement Actions</span>
            <div v-for="act in supplierImprovementActions" :key="act.id" class="agreement-row">
              <div class="agreement-top">
                <div class="lead-stack">
                  <span class="ov-title">{{ act.title }}</span>
                  <MetaLine class="ov-sub" :parts="[act.code, getImprovementTypeLabel(act.action_type_lookup_value_id), `Due ${formatDisplayDate(act.target_date)}`]" />
                </div>
                <div class="agreement-side">
                  <BaseBadge size="sm" :color="getImprovementStatusColor(act.improvement_action_status_lookup_value_id)">
                    {{ getImprovementStatusLabel(act.improvement_action_status_lookup_value_id) }}
                  </BaseBadge>
                  <BaseTooltip text="View details">
                    <button type="button" class="btn-eye" aria-label="View improvement action details" @click="openDetail('action', act.id)"><Eye :size="16" /></button>
                  </BaseTooltip>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- ═══════════════════ BIDDING ═══════════════════ -->
    <AppDataTable
      v-else-if="activeTab === 'bidding'"
      v-model:searchQuery="bidSearch"
      searchPlaceholder="Search tender..."
      :showFilter="true"
      :filterCount="bidFilterCount"
      :showColumns="false"
      :showFullscreen="false"
      :totalEntries="filteredTenders.length"
      v-model:currentPage="bidPage"
      v-model:perPage="bidPerPage"
      @resetFilter="resetBidFilters"
    >
      <template #header>
        <div class="bid-head">
          <div class="lead-stack">
            <h2 class="section-title">Bids</h2>
            <p class="section-subtitle">Every tender this supplier is part of. Open a bid for its clarification chat, addenda, documents, and submission.</p>
          </div>
          <UnderlineTabs v-model="bidTab" :tabs="bidTabs" size="sm" color="brand" :show-bottom-border="false" />
        </div>
      </template>
      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect v-model="bidCategoryFilter" label="Category" :options="bidCategoryOptions" placeholder="Select Category" clearable />
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-row-num">#</th>
            <th class="th-lead">Tender</th>
            <th>Closing Date</th>
            <th>Bid Progress</th>
            <th>Still To Do</th>
            <th>Updates</th>
            <th>Status</th>
            <th class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="pagedTenders.length === 0"><td colspan="8" class="td-empty">No bids in this view.</td></tr>
          <tr v-for="(item, rowIdx) in pagedTenders" :key="item.rfq.id" class="erp-row" @click="openTenderDetail(item.rfq.id)">
            <td class="td-row-num tabular-nums">{{ ((bidPage - 1) * bidPerPage) + rowIdx + 1 }}</td>
            <td class="td-lead">
              <div class="lead-stack">
                <span class="cell-title">{{ item.rfq.title }}</span>
                <MetaLine class="cell-sub" :parts="[item.rfq.rfq_number, getCategoryLabel(item.rfq.procurement_category_id)]" />
              </div>
            </td>
            <td class="td-single">{{ formatDisplayDate(item.rfq.closing_at) }}</td>
            <td>
              <div class="progress-cell">
                <span class="progress-label">{{ item.stepShort }}</span>
                <div class="progress-track"><div class="progress-fill" :style="{ width: `${item.progressPct}%` }" /></div>
              </div>
            </td>
            <td class="td-single">{{ item.openItemsText }}</td>
            <td class="td-single">{{ item.updatesText }}</td>
            <td><BaseBadge size="sm" :color="item.statusColor">{{ item.statusLabel }}</BaseBadge></td>
            <td class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getTenderRowActions(item)" minWidth="210px">
                <template #trigger="{ toggle }">
                  <button type="button" class="btn-dots" aria-label="Bid Actions" @click.stop="toggle"><MoreVertical :size="17" /></button>
                </template>
              </BaseDropdownMenu>
            </td>
          </tr>
        </tbody>
      </table>
    </AppDataTable>

    <!-- ═══════════════════ DELIVERIES ═══════════════════ -->
    <div v-else-if="activeTab === 'deliveries'" class="surface-card surface-card--flush">
      <div class="card-subtabs-bar">
        <UnderlineTabs :modelValue="deliveriesSubTab" :tabs="deliveriesSubTabs" size="sm" color="brand" :show-bottom-border="false" @update:modelValue="setDeliveriesSub" />
      </div>
      <div class="table-card-head">
        <div class="lead-stack">
          <h2 class="section-title">{{ deliveriesHead.title }}</h2>
          <p class="section-subtitle">{{ deliveriesHead.subtitle }}</p>
        </div>
        <div v-if="deliveriesSubTab === 'notices'" class="head-action-group">
          <AppButton
            variant="secondary-gray"
            size="md"
            :disabled="openOrderOptions.length === 0"
            @click="openRaiseFromOrderModal"
          >
            <template #icon-left><FileText :size="15" /></template>
            Create from Order
          </AppButton>
          <AppButton variant="primary" size="md" @click="openCreateDeliveryPage()">
            <template #icon-left><Plus :size="15" /></template>
            Create Delivery Notice
          </AppButton>
        </div>
      </div>

      <!-- Orders -->
      <div v-if="deliveriesSubTab === 'orders'" class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Order</th>
              <th>Issued</th>
              <th>Delivery Date</th>
              <th>Location</th>
              <th>Total</th>
              <th>Received</th>
              <th>Status</th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="supplierPos.length === 0"><td colspan="8" class="td-empty">No purchase orders issued yet.</td></tr>
            <tr v-for="po in supplierPos" :key="po.id" class="erp-row" @click="openDetail('po', po.id)">
              <td class="td-lead">
                <div class="lead-stack">
                  <span class="cell-title">{{ po.title }}</span>
                  <MetaLine class="cell-sub" :parts="[po.po_number, plural(po.lines_count, 'line')]" />
                </div>
              </td>
              <td class="td-single">{{ formatDisplayDate(po.issued_at) }}</td>
              <td class="td-single">{{ formatDisplayDate(po.supplier_promised_date || po.expected_delivery_date) }}</td>
              <td class="td-single">{{ po.delivery_location }}</td>
              <td class="td-single td-num"><MoneyValue :value="formatCurrency(po.total_amount, po.currency_id)" /></td>
              <td class="td-single td-num">{{ po.received_pct }}%</td>
              <td><BaseBadge size="sm" :color="poStatusMeta(po.status).color">{{ poStatusMeta(po.status).label }}</BaseBadge></td>
              <td class="td-actions" @click.stop>
                <BaseDropdownMenu
                  :items="[
                    ...(po.status === 'issued' ? [{ key: 'ack', label: 'Acknowledge Order', icon: Check, onClick: () => acknowledgePo(po) }] : []),
                    { key: 'date', label: 'Confirm Promised Date', icon: Calendar, onClick: () => openPoDateModal(po) },
                    { key: 'change', label: 'Request Change', icon: MessageSquare, disabled: po.status === 'completed', onClick: () => openPoChangeDrawer(po) },
                    { key: 'asn', label: 'Create Delivery Notice', icon: Truck, disabled: po.status === 'completed', onClick: () => openCreateDeliveryPage(po.po_number) }
                  ]"
                  minWidth="215px"
                >
                  <template #trigger="{ toggle }">
                    <button type="button" class="btn-dots" aria-label="Order Actions" @click.stop="toggle"><MoreVertical :size="17" /></button>
                  </template>
                </BaseDropdownMenu>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Delivery notices -->
      <div v-else-if="deliveriesSubTab === 'notices'" class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Delivery Notice</th>
              <th>Purchase Order</th>
              <th>Dispatch Date</th>
              <th>Expected Arrival</th>
              <th>Vehicle</th>
              <th>Announced</th>
              <th>Status</th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="supplierDeliveryNotices.length === 0"><td colspan="8" class="td-empty">No delivery notices yet. Use Create Delivery Notice to announce an incoming delivery.</td></tr>
            <tr v-for="dn in supplierDeliveryNotices" :key="dn.id" class="erp-row" @click="openDetail('notice', dn.id)">
              <td class="td-lead">
                <div class="lead-stack">
                  <span class="cell-title">{{ dn.notice_number }}</span>
                  <span class="cell-sub">{{ dn.items_summary }}</span>
                </div>
              </td>
              <td class="td-single">{{ dn.purchase_order_number }}</td>
              <td class="td-single">{{ formatDisplayDate(dn.dispatch_date) }}</td>
              <td class="td-single">{{ formatDisplayDate(dn.expected_arrival_date) }}</td>
              <td class="td-single">{{ dn.carrier_vehicle }}</td>
              <td class="td-single td-num">{{ dn.dispatched_qty }} {{ dn.uom }}</td>
              <td><BaseBadge size="sm" :color="noticeStatusMeta(dn.status).color">{{ noticeStatusMeta(dn.status).label }}</BaseBadge></td>
              <td class="td-actions" @click.stop>
                <BaseDropdownMenu :items="getDeliveryActions(dn)" minWidth="190px">
                  <template #trigger="{ toggle }">
                    <button type="button" class="btn-dots" aria-label="Delivery Notice Actions" @click.stop="toggle"><MoreVertical :size="17" /></button>
                  </template>
                </BaseDropdownMenu>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Returns -->
      <div v-else-if="deliveriesSubTab === 'returns'" class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Return Note</th>
              <th>Purchase Order</th>
              <th>Date</th>
              <th>Quantity</th>
              <th>Value</th>
              <th>Credit Note</th>
              <th>Status</th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="supplierReturns.length === 0"><td colspan="8" class="td-empty">No return deliveries recorded.</td></tr>
            <tr v-for="ret in supplierReturns" :key="ret.id" class="erp-row" @click="openDetail('return', ret.id)">
              <td class="td-lead">
                <div class="lead-stack">
                  <span class="cell-title">{{ ret.return_number }}</span>
                  <span class="cell-sub">{{ ret.grn_number }}</span>
                </div>
              </td>
              <td class="td-single">{{ ret.purchase_order_number }}</td>
              <td class="td-single">{{ formatDisplayDate(ret.return_date) }}</td>
              <td class="td-single td-num">{{ ret.returned_qty }} {{ ret.uom }}</td>
              <td class="td-single td-num"><MoneyValue :value="formatCurrency(ret.return_value, ret.currency_id)" /></td>
              <td class="td-single">{{ ret.credit_note_ref || 'Pending' }}</td>
              <td><BaseBadge size="sm" :color="returnStatusMeta(ret.status).color">{{ returnStatusMeta(ret.status).label }}</BaseBadge></td>
              <td class="td-actions" @click.stop>
                <BaseDropdownMenu :items="getReturnActions(ret)" minWidth="200px">
                  <template #trigger="{ toggle }">
                    <button type="button" class="btn-dots" aria-label="Return Actions" @click.stop="toggle"><MoreVertical :size="17" /></button>
                  </template>
                </BaseDropdownMenu>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Receipts -->
      <div v-else-if="deliveriesSubTab === 'receipts'" class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Receipt</th>
              <th>Type</th>
              <th>Purchase Order</th>
              <th>Received</th>
              <th>Delivered</th>
              <th>Accepted</th>
              <th>Verdict</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="supplierReceipts.length === 0"><td colspan="7" class="td-empty">No goods receipts or service acceptances yet.</td></tr>
            <tr v-for="rec in supplierReceipts" :key="rec.id" class="erp-row" @click="openDetail('receipt', rec.id)">
              <td class="td-lead">
                <div class="lead-stack">
                  <span class="cell-title">{{ rec.ref_number }}</span>
                  <span class="cell-sub">{{ rec.summary }}</span>
                </div>
              </td>
              <td class="td-single">{{ rec.kind }}</td>
              <td class="td-single">{{ rec.purchase_order_number }}</td>
              <td class="td-single">{{ formatDisplayDate(rec.received_at) }}</td>
              <td class="td-single td-num">{{ rec.delivered_qty }} {{ rec.uom }}</td>
              <td class="td-single td-num">{{ rec.accepted_qty }} {{ rec.uom }}</td>
              <td><BaseBadge size="sm" :color="receiptVerdictMeta(rec.verdict).color">{{ receiptVerdictMeta(rec.verdict).label }}</BaseBadge></td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Imports -->
      <div v-else class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Shipment</th>
              <th>Orders</th>
              <th>Incoterm</th>
              <th>Expected Arrival</th>
              <th>Originals</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="supplierImportShipments.length === 0"><td colspan="6" class="td-empty">No active import shipments.</td></tr>
            <tr v-for="sh in supplierImportShipments" :key="sh.id" class="erp-row" @click="openDetail('shipment', sh.id)">
              <td class="td-lead">
                <div class="lead-stack">
                  <span class="cell-title">{{ sh.shipment_number }}</span>
                  <span class="cell-sub">{{ sh.lc_reference }}</span>
                </div>
              </td>
              <td class="td-single">{{ sh.po_numbers }}</td>
              <td class="td-single">{{ sh.incoterm }}</td>
              <td class="td-single">{{ formatDisplayDate(sh.eta_date) }}</td>
              <td class="td-single">
                {{ sh.documents.filter((d) => !d.original_received).length > 0 ? `${sh.documents.filter((d) => !d.original_received).length} pending` : 'Complete' }}
              </td>
              <td><BaseBadge size="sm" :color="shipmentStatusMeta(sh.status).color">{{ shipmentStatusMeta(sh.status).label }}</BaseBadge></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ═══════════════════ INVOICES ═══════════════════ -->
    <template v-else-if="activeTab === 'invoices'">
      <div class="surface-card surface-card--flush">
        <div class="card-subtabs-bar">
          <UnderlineTabs :modelValue="invoicesSubTab" :tabs="invoicesSubTabs" size="sm" color="brand" :show-bottom-border="false" @update:modelValue="setInvoicesSub" />
        </div>
        <div class="table-card-head">
          <div class="lead-stack">
            <h2 class="section-title">{{ invoicesHead.title }}</h2>
            <p class="section-subtitle">{{ invoicesHead.subtitle }}</p>
          </div>
          <AppButton v-if="invoicesSubTab === 'invoices'" variant="primary" size="md" @click="openInvoiceModal">
            <template #icon-left><Plus :size="15" /></template>
            Create Invoice
          </AppButton>
        </div>

        <div v-if="invoicesSubTab === 'invoices'" class="table-scroll">
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Invoice</th>
                <th>Purchase Order</th>
                <th>Fiscal Receipt</th>
                <th>Due Date</th>
                <th>Amount</th>
                <th>Verdict</th>
                <th>Payment</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="supplierInvoices.length === 0"><td colspan="7" class="td-empty">No invoices submitted yet.</td></tr>
              <tr v-for="inv in supplierInvoices" :key="inv.id" class="erp-row" @click="openDetail('invoice', inv.id)">
                <td class="td-lead">
                  <div class="lead-stack">
                    <span class="cell-title">{{ inv.invoice_number }}</span>
                    <span class="cell-sub">Issued {{ formatDisplayDate(inv.invoice_date) }}</span>
                  </div>
                </td>
                <td class="td-single">{{ inv.purchase_order_number }}</td>
                <td class="td-single">{{ inv.fiscal_invoice_number || '—' }}</td>
                <td class="td-single">{{ formatDisplayDate(inv.due_date) }}</td>
                <td class="td-single td-num"><MoneyValue :value="formatCurrency(inv.amount, inv.currency_id)" /></td>
                <td><BaseBadge size="sm" :color="invoiceMatchMeta(inv.match_verdict).color">{{ invoiceMatchMeta(inv.match_verdict).label }}</BaseBadge></td>
                <td class="td-single">{{ invoicePaymentLabel(inv.payment_status) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-else-if="invoicesSubTab === 'contracts'" class="table-scroll">
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Contract</th>
                <th>Type</th>
                <th>Period</th>
                <th>Value</th>
                <th>Progress</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="supplierContracts.length === 0"><td colspan="6" class="td-empty">No procurement contracts linked to this supplier.</td></tr>
              <tr v-for="con in supplierContracts" :key="con.id" class="erp-row" @click="openDetail('contract', con.id)">
                <td class="td-lead">
                  <div class="lead-stack">
                    <span class="cell-title">{{ con.title }}</span>
                    <span class="cell-sub">{{ con.contract_number }}</span>
                  </div>
                </td>
                <td class="td-single">{{ contractTypeLabel(con.contract_type) }}</td>
                <td class="td-single">{{ rangeText(con.start_date, con.end_date) }}</td>
                <td class="td-single td-num"><MoneyValue :value="formatCurrency(con.total_value, con.currency_id)" /></td>
                <td class="td-single">{{ milestoneProgress(con.milestones) }}</td>
                <td><BaseBadge size="sm" :color="con.status === 'active' ? 'success' : 'warning'">{{ con.status === 'active' ? 'Active' : con.status === 'expiring_soon' ? 'Expiring Soon' : 'Pending Signature' }}</BaseBadge></td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-else class="table-scroll">
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Claim</th>
                <th>Source</th>
                <th>Claimed</th>
                <th>Agreed</th>
                <th>Recovered</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="supplierClaims.length === 0"><td colspan="6" class="td-empty">No claims raised against this supplier.</td></tr>
              <tr v-for="cl in supplierClaims" :key="cl.id" class="erp-row" @click="openDetail('claim', cl.id)">
                <td class="td-lead">
                  <div class="lead-stack">
                    <span class="cell-title">{{ cl.claim_number }}</span>
                    <span class="cell-sub">Raised {{ formatDisplayDate(cl.raised_at) }}</span>
                  </div>
                </td>
                <td class="td-single">{{ cl.source_ref }}</td>
                <td class="td-single td-num"><MoneyValue :value="formatCurrency(cl.claimed_amount, cl.currency_id)" /></td>
                <td class="td-single td-num"><MoneyValue :value="cl.agreed_amount !== null ? formatCurrency(cl.agreed_amount, cl.currency_id) : 'Not agreed'" /></td>
                <td class="td-single td-num"><MoneyValue :value="formatCurrency(cl.recovered_amount, cl.currency_id)" /></td>
                <td><BaseBadge size="sm" :color="claimStatusColor(cl.status)">{{ claimStatusLabel(cl.status) }}</BaseBadge></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Edge-to-edge Bank Guarantees collapsible card below Contracts (zero left/right/bottom padding, inline chevron) -->
      <BaseCollapsible
        v-if="invoicesSubTab === 'contracts'"
        :title="`Bank Guarantees (${supplierGuarantees.length})`"
        :default-open="false"
        flush
        radius="lg"
      >
        <template #header-right>
          <BaseBadge
            v-if="supplierGuarantees.some((g) => g.status === 'expiring_soon')"
            size="sm"
            color="warning"
          >
            Expiring Soon
          </BaseBadge>
        </template>
        <div class="table-scroll">
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Guarantee</th>
                <th>Issuing Bank</th>
                <th>Linked Ref</th>
                <th>Amount</th>
                <th>Valid Until</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="supplierGuarantees.length === 0"><td colspan="6" class="td-empty">No bank guarantees on file.</td></tr>
              <tr v-for="g in supplierGuarantees" :key="g.id" class="erp-row" @click="openDetail('guarantee', g.id)">
                <td class="td-lead">
                  <div class="lead-stack">
                    <span class="cell-title">{{ g.guarantee_type }} Guarantee</span>
                    <span class="cell-sub">{{ g.guarantee_number }}</span>
                  </div>
                </td>
                <td class="td-single">{{ g.issuing_bank }}</td>
                <td class="td-single">{{ g.reference_doc }}</td>
                <td class="td-single td-num"><MoneyValue :value="formatCurrency(g.amount, g.currency_id)" /></td>
                <td class="td-single">{{ formatDisplayDate(g.valid_to) }}</td>
                <td><BaseBadge size="sm" :color="g.status === 'active' ? 'success' : g.status === 'expiring_soon' ? 'warning' : 'blue'">{{ g.status === 'active' ? 'Active' : g.status === 'expiring_soon' ? 'Expiring Soon' : 'Released' }}</BaseBadge></td>
              </tr>
            </tbody>
          </table>
        </div>
      </BaseCollapsible>
    </template>

    <!-- ═══════════════════ PRICE LISTS ═══════════════════ -->
    <div v-else-if="activeTab === 'price_lists'" class="surface-card">
      <div class="section-header-row">
        <div class="lead-stack">
          <h2 class="section-title">Price Lists ({{ activePortalSupplier.price_lists.length }})</h2>
          <p class="section-subtitle">Catalogues created here sync automatically with Supplier Hub.</p>
        </div>
        <AppButton variant="primary" size="md" @click="openCreatePriceListPage">
          <template #icon-left><Plus :size="15" /></template>
          Create Price List
        </AppButton>
      </div>

      <div v-if="activePortalSupplier.price_lists.length === 0" class="empty-panel empty-panel--box">No price lists created yet.</div>

      <div v-else class="collapsible-stack">
        <BaseCollapsible
          v-for="pl in activePortalSupplier.price_lists"
          :key="pl.id"
          :title="`${pl.name} (${plural(pl.items.length, 'item')})`"
          :default-open="false"
          surface="subtle"
          flush
        >
          <template #header-right>
            <BaseBadge size="sm" :color="pl.status === 'active' ? 'success' : 'warning'">
              {{ pl.status === 'active' ? 'Active' : 'Draft' }}
            </BaseBadge>
          </template>
          <div class="pl-meta-bar">
            <MetaLine class="pl-meta-text" :parts="[pl.code, pl.currency_id, rangeText(pl.valid_from, pl.valid_to), pl.includes_tax ? 'Tax inclusive' : 'Excludes tax', pl.includes_delivery ? 'Delivery included' : 'Ex works']" />
          </div>
          <div class="pl-table-pad">
            <DynamicSubTable
              v-model="pl.items"
              entity-name="Price List Line"
              :columns="priceListColumns"
              :new-row-factory="() => createPriceItemRow(pl.items.length)"
            >
              <template #expand-modal="{ row }">
                <div class="modal-stack">
                  <div class="form-grid-2">
                    <FormInput v-model="row.product_name" label="Item or Service Name" required />
                    <FormInput v-model="row.supplier_item_code" label="Supplier Item Code" />
                    <FormInput v-model="row.supplier_item_name" label="Catalogue Name" />
                    <FormInput v-model="row.measurement_id" label="Unit" required />
                    <FormInput v-model.number="row.unit_price" label="Unit Price" type="number" :min="0" required />
                    <FormInput v-model.number="row.lead_time_days" label="Lead Days" type="number" :min="0" />
                    <FormInput v-model.number="row.minimum_quantity" label="Minimum Quantity" type="number" :min="0" />
                    <FormInput v-model.number="row.maximum_quantity" label="Maximum Quantity" type="number" :min="0" />
                  </div>
                  <FormTextarea v-model="row.description" label="Line Description" :rows="2" />
                  <div class="expand-checkbox-row">
                    <FormCheckbox
                      v-model="row.is_available"
                      label="Available"
                      description="Include this line as currently supplyable on the price list. Uncheck when out of stock or paused."
                    />
                  </div>
                </div>
              </template>
            </DynamicSubTable>
          </div>
        </BaseCollapsible>
      </div>
    </div>

    <!-- ═══════════════════ ALERTS ═══════════════════ -->
    <div v-else-if="activeTab === 'alerts'" class="surface-card">
      <div class="section-header-row">
        <div class="lead-stack">
          <h2 class="section-title">Alerts</h2>
          <p class="section-subtitle">Select an alert to inspect or jump directly to the source record.</p>
        </div>
        <div class="alert-toolbar">
          <div class="alert-search"><FormInput v-model="alertSearch" placeholder="Search alert..." /></div>
          <AppButton variant="secondary-gray" size="md" @click="showAlertFilters = !showAlertFilters">
            <template #icon-left><Filter :size="15" /></template>
            Filter<template v-if="alertFilterCount > 0"> ({{ alertFilterCount }})</template>
          </AppButton>
          <AppButton variant="secondary-gray" size="md" :disabled="unreadAlertsCount === 0" @click="markAllAlertsRead">
            <template #icon-left><Check :size="15" /></template>
            Mark All as Read
          </AppButton>
        </div>
      </div>

      <div v-if="showAlertFilters" class="alert-filter-panel">
        <div class="filter-panel-grid">
          <FormSelect v-model="alertCategoryFilter" label="Category" :options="alertCategoryOptions" placeholder="Select Category" clearable />
          <FormSelect v-model="alertStatusFilter" label="Status" :options="alertStatusOptions" placeholder="Select Status" clearable />
        </div>
        <AppButton variant="tertiary-gray" size="md" @click="resetAlertFilters">Reset</AppButton>
      </div>

      <div v-if="alertGroups.length === 0" class="empty-panel empty-panel--box">No alerts match your search.</div>
      <div v-else class="collapsible-stack">
        <BaseCollapsible v-for="g in alertGroups" :key="g.label" :title="g.label" :default-open="false" surface="subtle" flush>
          <template #header-right>
            <BaseBadge v-if="g.unread > 0" size="sm" color="warning">{{ g.unread }} unread</BaseBadge>
            <span class="header-stat-note">{{ plural(g.items.length, 'alert') }}</span>
          </template>
          <div class="alert-card-list">
            <button v-for="n in g.items" :key="n.id" type="button" class="alert-card" @click="openAlert(n)">
              <span class="alert-dot" :class="{ 'is-active': n.unread }" aria-hidden="true" />
              <span class="alert-card-text">
                <span class="alert-card-title" :class="{ 'is-read': !n.unread }">{{ n.title }}</span>
                <span class="alert-card-message">{{ n.message }}</span>
              </span>
              <span class="alert-card-date">{{ n.timestamp }}</span>
            </button>
          </div>
        </BaseCollapsible>
      </div>
    </div>

    <!-- ═══════════════════ DETAILS ═══════════════════ -->
    <template v-else>
      <!-- Section 1: Registration Progress (first thing on the Details tab) -->
      <div class="surface-card">
        <div class="section-header-row">
          <h2 class="section-title">Registration Progress</h2>
          <span class="header-stat-note">{{ currentVerification.registration_number }}</span>
        </div>
        <BaseStepper :steps="verificationSteps" variant="inline" />
        <p v-if="currentVerification.officer_note" class="ov-note"><strong>Latest update</strong> {{ currentVerification.officer_note }}</p>

        <template v-if="!currentVerification.email_verified_at || !currentVerification.phone_verified_at">
          <BaseAlert
            type="subtle"
            status="warning"
            title="Contact verification pending"
            :description="`Confirm email ${activePortalSupplier.email} and phone ${activePortalSupplier.phone} to unlock officer approval.`"
          />
          <div class="otp-controls-card">
            <AppButton v-if="!currentVerification.email_verified_at" variant="primary" size="md" @click="confirmContactOtp('email')">Verify Email OTP</AppButton>
            <template v-if="!currentVerification.phone_verified_at">
              <div class="otp-field-wrap"><FormInput v-model="otpCodeInput" label="6 Digit SMS Code" /></div>
              <div class="otp-btn-group">
                <AppButton variant="secondary-gray" size="md" @click="resendOtp('phone')">
                  <template #icon-left><RefreshCw :size="14" /></template>
                  Resend
                </AppButton>
                <AppButton variant="primary" size="md" @click="confirmContactOtp('phone')">Verify Phone OTP</AppButton>
              </div>
            </template>
          </div>
        </template>
      </div>

      <!-- Section 2: Collapsible Profile, Document Requests, Compliance Docs, Portal Users & Change Requests -->
      <div class="collapsible-stack collapsible-stack--page">
        <BaseCollapsible
          title="Company Profile"
          :default-open="false"
          radius="lg"
        >
          <div class="kv-grid-3">
            <div class="kv-item"><span class="kv-label">Legal Name</span><span class="kv-val">{{ activePortalSupplier.legal_name }}</span></div>
            <div class="kv-item"><span class="kv-label">Business Type</span><span class="kv-val">{{ activePortalSupplier.business_type }}</span></div>
            <div class="kv-item"><span class="kv-label">TIN</span><span class="kv-val">{{ activePortalSupplier.tin }}</span></div>
            <div class="kv-item"><span class="kv-label">VAT Number</span><span class="kv-val">{{ activePortalSupplier.vat_registration_number || 'Not registered' }}</span></div>
            <div class="kv-item"><span class="kv-label">Primary Contact</span><span class="kv-val">{{ activePortalSupplier.contact_person }}</span></div>
            <div class="kv-item"><span class="kv-label">Phone</span><span class="kv-val">{{ activePortalSupplier.phone }}</span></div>
            <div class="kv-item"><span class="kv-label">Email</span><span class="kv-val">{{ activePortalSupplier.email }}</span></div>
            <div class="kv-item"><span class="kv-label">Bank</span><span class="kv-val">{{ activePortalSupplier.bank_summary }}</span></div>
            <div class="kv-item"><span class="kv-label">Address</span><span class="kv-val">{{ activePortalSupplier.address }}</span></div>
          </div>
        </BaseCollapsible>

        <BaseCollapsible
          :title="`Document Requests (${supplierDocRequests.length})`"
          :default-open="false"
          flush
          radius="lg"
        >
          <template #header-right>
            <BaseBadge v-if="openDocRequests.length > 0" size="sm" color="warning">{{ openDocRequests.length }} open</BaseBadge>
          </template>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Request</th>
                  <th>Related To</th>
                  <th>Requested By</th>
                  <th>Due</th>
                  <th>Status</th>
                  <th class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="supplierDocRequests.length === 0"><td colspan="6" class="td-empty">No document requests for this supplier.</td></tr>
                <tr v-for="req in supplierDocRequests" :key="req.id" class="erp-row" @click="openDetail('request', req.id)">
                  <td class="td-lead">
                    <div class="lead-stack">
                      <span class="cell-title">{{ req.title }}</span>
                      <span class="cell-sub">{{ req.status === 'returned' ? req.officer_remark : req.attachment_ref || req.reason }}</span>
                    </div>
                  </td>
                  <td class="td-single">{{ req.related_ref }}</td>
                  <td class="td-single">{{ req.requested_by }}</td>
                  <td class="td-single">{{ formatDisplayDate(req.due_date) }}</td>
                  <td><BaseBadge size="sm" :color="docRequestMeta(req.status).color">{{ docRequestMeta(req.status).label }}</BaseBadge></td>
                  <td class="td-actions" @click.stop>
                    <BaseDropdownMenu
                      :items="[{ key: 'reply', label: req.status === 'submitted' ? 'Send Again' : 'Reply', icon: Upload, disabled: req.status === 'accepted', onClick: () => openReplyDrawer(req) }]"
                      minWidth="170px"
                    >
                      <template #trigger="{ toggle }">
                        <button type="button" class="btn-dots" aria-label="Request Actions" @click.stop="toggle"><MoreVertical :size="17" /></button>
                      </template>
                    </BaseDropdownMenu>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <BaseCollapsible
          :title="`Compliance Documents (${activePortalSupplier.documents.length})`"
          :default-open="false"
          flush
          radius="lg"
        >
          <template #header-right>
            <BaseBadge v-if="pendingDocsCount > 0" size="sm" color="warning">{{ pendingDocsCount }} attention</BaseBadge>
          </template>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Document</th>
                  <th>Reference</th>
                  <th>Issued</th>
                  <th>Expires</th>
                  <th>Review</th>
                  <th class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="activePortalSupplier.documents.length === 0"><td colspan="6" class="td-empty">No compliance documents on file.</td></tr>
                <tr v-for="doc in activePortalSupplier.documents" :key="doc.id" class="erp-row erp-row--static">
                  <td class="td-lead">
                    <div class="lead-stack">
                      <span class="cell-title">{{ doc.document_type }}</span>
                      <span class="cell-sub">{{ doc.is_mandatory ? 'Mandatory' : 'Optional' }}</span>
                    </div>
                  </td>
                  <td class="td-single">{{ doc.reference_number }}</td>
                  <td class="td-single">{{ formatDisplayDate(doc.issued_at) }}</td>
                  <td class="td-single">{{ doc.expires_at ? formatDisplayDate(doc.expires_at) : 'No expiry' }}</td>
                  <td><BaseBadge size="sm" :color="getDocReviewBadgeColor(doc.review_result)">{{ docReviewLabel(doc.review_result) }}</BaseBadge></td>
                  <td class="td-actions">
                    <BaseDropdownMenu :items="[{ key: 'renew', label: 'Upload Renewal', icon: Edit2, onClick: () => openRenewDocModal(doc) }]" minWidth="170px">
                      <template #trigger="{ toggle }">
                        <button type="button" class="btn-dots" aria-label="Document Actions" @click.stop="toggle"><MoreVertical :size="17" /></button>
                      </template>
                    </BaseDropdownMenu>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <BaseCollapsible
          :title="`Registered Portal Users (${activePortalSupplier.portal_users.length})`"
          :default-open="false"
          flush
          radius="lg"
        >
          <template #header-right>
            <span class="header-stat-note">Managed in Supplier Registration</span>
          </template>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">User</th>
                  <th>Designation</th>
                  <th>Role</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="activePortalSupplier.portal_users.length === 0"><td colspan="4" class="td-empty">No portal users registered.</td></tr>
                <tr v-for="u in activePortalSupplier.portal_users" :key="u.id" class="erp-row erp-row--static">
                  <td class="td-lead">
                    <div class="lead-stack">
                      <span class="cell-title">{{ u.full_name }}</span>
                      <span class="cell-sub">{{ u.email }}</span>
                    </div>
                  </td>
                  <td class="td-single">{{ u.designation }}</td>
                  <td class="td-single">{{ u.is_primary_contact ? 'Primary Contact' : 'Member' }}</td>
                  <td><BaseBadge size="sm" :color="getPortalStatusBadgeColor(u.status)">{{ u.status.charAt(0).toUpperCase() + u.status.slice(1) }}</BaseBadge></td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <BaseCollapsible
          :title="`Master Data Change Requests (${activePortalSupplier.change_requests.length})`"
          :default-open="false"
          flush
          radius="lg"
        >
          <div class="coll-action-bar">
            <span class="ov-sub">Existing records remain active until a change request is approved.</span>
            <AppButton variant="secondary-gray" size="md" @click="openChangeReqDrawer">
              <template #icon-left><Plus :size="14" /></template>
              Request Change
            </AppButton>
          </div>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Request</th>
                  <th>Proposed Values</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="activePortalSupplier.change_requests.length === 0"><td colspan="3" class="td-empty">No change requests submitted.</td></tr>
                <tr v-for="cr in activePortalSupplier.change_requests" :key="cr.id" class="erp-row erp-row--static">
                  <td class="td-lead"><span class="cell-title">{{ cr.request_number }}</span></td>
                  <td class="td-single">{{ formatChangePairs(cr.proposed_values) }}</td>
                  <td><BaseBadge size="sm" :color="getChangeStatusBadgeColor(cr.status)">{{ cr.status.charAt(0).toUpperCase() + cr.status.slice(1) }}</BaseBadge></td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>
      </div>
    </template>

    <!-- ═══════════════ CONCISE RECORD DETAIL MODAL (Surface Escalation Law) ═══════════════ -->
    <BaseModal
      :show="!!(showDetailModal && detailView)"
      :title="detailView?.title || ''"
      :subtitle="detailView?.subtitle || ''"
      :size="detailView?.modalWidth === 'lg' ? 'lg' : 'md'"
      @close="closeDetail"
    >
      <template #badge>
        <BaseBadge v-if="detailView?.badge" size="sm" :color="detailView.badge.color">{{ detailView.badge.label }}</BaseBadge>
      </template>

      <template v-if="detailView">
        <div class="detail-fields">
              <div v-for="f in detailView.fields" :key="f.label" class="kv-item">
                <span class="kv-label">{{ f.label }}</span>
                <span class="kv-val">{{ f.value }}</span>
              </div>
            </div>

            <div v-if="detailView.secondaryFields && detailView.secondaryFields.length > 0" class="detail-secondary-block">
              <span class="group-label">{{ detailView.secondaryFieldsTitle }}</span>
              <div class="detail-fields">
                <div v-for="sf in detailView.secondaryFields" :key="sf.label" class="kv-item">
                  <span class="kv-label">{{ sf.label }}</span>
                  <span class="kv-val">{{ sf.value }}</span>
                </div>
              </div>
            </div>

            <div v-if="detailView.note" class="detail-note-block">
              <span v-if="detailView.noteLabel" class="group-label">{{ detailView.noteLabel }}</span>
              <p class="ov-note">{{ detailView.note }}</p>
            </div>

            <div v-for="t in detailView.tables" :key="t.title" class="detail-table-block">
              <span class="group-label">{{ t.title }}</span>
              <div class="table-scroll detail-table-wrap">
                <table class="erp-table">
                  <thead>
                    <tr><th v-for="c in t.columns" :key="c">{{ c }}</th></tr>
                  </thead>
                  <tbody>
                    <tr v-if="t.rows.length === 0"><td :colspan="t.columns.length" class="td-empty">Nothing recorded.</td></tr>
                    <tr v-for="(row, ri) in t.rows" :key="ri" class="erp-row--static">
                      <td v-for="(cell, ci) in row" :key="ci" class="td-single">{{ cell }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Compact read-only customs docs summary when Shipment is previewed in Modal (e.g. from Needs Your Response) -->
            <div v-if="shipmentDetail" class="detail-table-block">
              <span class="group-label">Customs Documents</span>
              <div class="table-scroll detail-table-wrap">
                <table class="erp-table">
                  <thead>
                    <tr>
                      <th>Document</th>
                      <th>Reference</th>
                      <th>Scan</th>
                      <th>Original</th>
                      <th>Courier</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="doc in shipmentDetail.documents" :key="doc.id" class="erp-row--static">
                      <td class="td-single">{{ doc.doc_type }}</td>
                      <td class="td-single">{{ doc.reference }}</td>
                      <td class="td-single">{{ doc.scan_uploaded ? 'Uploaded' : 'Pending' }}</td>
                      <td class="td-single">{{ doc.original_received ? 'Received' : 'Pending' }}</td>
                      <td class="td-single">{{ doc.courier_tracking || 'Not dispatched' }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
      </template>

      <template #footer>
        <AppButton variant="secondary-gray" size="md" @click="closeDetail">Close</AppButton>
        <div class="detail-modal-footer-right">
          <AppButton
            v-if="shipmentDetail"
            variant="primary"
            size="md"
            @click="openDetail('shipment', shipmentDetail.id, 'drawer')"
          >
            Manage Documents
          </AppButton>
          <AppButton
            v-for="a in detailView?.actions || []"
            :key="a.label"
            :variant="a.variant"
            size="md"
            @click="runDetailAction(a)"
          >
            {{ a.label }}
          </AppButton>
        </div>
      </template>
    </BaseModal>

    <!-- ═══════════════ RICH RECORD INSPECTION RIGHT DRAWER (Badge beside title, primary tables first, 3-col metadata collapsed) ═══════════════ -->
    <BaseDrawer
      v-model:show="showDetailDrawer"
      position="right"
      :width="detailView?.drawerWidth ?? '740px'"
      :title="detailView?.title ?? ''"
      :subtitle="detailView?.subtitle ?? ''"
    >
      <template #badge>
        <BaseBadge v-if="detailView?.badge" size="sm" :color="detailView.badge.color">{{ detailView.badge.label }}</BaseBadge>
      </template>

      <div v-if="detailView && activeDetailSurface === 'drawer'" class="detail-stack detail-stack--right">
        <!-- Primary actionable tables immediately visible at the top -->
        <div v-for="t in detailView.tables" :key="t.title" class="detail-table-block">
          <span class="group-label">{{ t.title }}</span>
          <div class="table-scroll detail-table-wrap">
            <table class="erp-table">
              <thead>
                <tr><th v-for="c in t.columns" :key="c">{{ c }}</th></tr>
              </thead>
              <tbody>
                <tr v-if="t.rows.length === 0"><td :colspan="t.columns.length" class="td-empty">Nothing recorded.</td></tr>
                <tr v-for="(row, ri) in t.rows" :key="ri" class="erp-row--static">
                  <td v-for="(cell, ci) in row" :key="ci" class="td-single">{{ cell }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Import shipment customs documents (interactive — immediately visible at the top) -->
        <div v-if="shipmentDetail" class="detail-table-block">
          <span class="group-label">Customs Documents</span>
          <div class="table-scroll detail-table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Reference</th>
                  <th>Scan Uploaded</th>
                  <th>Original Received</th>
                  <th>Courier</th>
                  <th class="th-actions">Edit</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="doc in shipmentDetail.documents" :key="doc.id" class="erp-row--static">
                  <td class="td-single">{{ doc.doc_type }}</td>
                  <td class="td-single">{{ doc.reference }}</td>
                  <td><FormToggle size="sm" :model-value="doc.scan_uploaded" :label="doc.scan_uploaded ? 'Yes' : 'No'" @update:model-value="() => toggleImportDocFlag(doc, 'scan_uploaded')" /></td>
                  <td><FormToggle size="sm" :model-value="doc.original_received" :label="doc.original_received ? 'Yes' : 'No'" @update:model-value="() => toggleImportDocFlag(doc, 'original_received')" /></td>
                  <td class="td-single">{{ doc.courier_tracking || 'Not dispatched' }}</td>
                  <td class="td-actions">
                    <button type="button" class="btn-dots" aria-label="Edit courier reference" @click="openCourierModal(doc)"><Edit2 :size="15" /></button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <p v-if="detailView.note" class="ov-note">{{ detailView.note }}</p>

        <!-- Record Information tucked in a collapsed-by-default 3-column section (inline chevron) -->
        <div class="collapsible-stack">
          <BaseCollapsible
            v-if="detailView.fields.length > 0"
            :title="detailView.infoTitle || 'Information'"
            :default-open="false"
            surface="subtle"
          >
            <div class="detail-fields detail-fields--drawer">
              <div v-for="f in detailView.fields" :key="f.label" class="kv-item">
                <span class="kv-label">{{ f.label }}</span>
                <span class="kv-val">{{ f.value }}</span>
              </div>
            </div>
          </BaseCollapsible>

          <!-- Secondary rich tables tucked collapsed-by-default (inline chevron, flush edge-to-edge) -->
          <BaseCollapsible
            v-for="ct in detailView.collapsibleTables ?? []"
            :key="ct.title"
            :title="ct.title"
            :default-open="false"
            surface="subtle"
            flush
          >
            <div class="table-scroll">
              <table class="erp-table">
                <thead>
                  <tr><th v-for="c in ct.columns" :key="c">{{ c }}</th></tr>
                </thead>
                <tbody>
                  <tr v-for="(row, ri) in ct.rows" :key="ri" class="erp-row--static">
                    <td v-for="(cell, ci) in row" :key="ci" class="td-single">{{ cell }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </BaseCollapsible>

          <!-- Contract Clauses (collapsed-by-default inline-chevron section) -->
          <BaseCollapsible
            v-if="detailView.clauses && detailView.clauses.length > 0"
            :title="`Agreed Clauses (${detailView.clauses.length})`"
            :default-open="false"
            surface="subtle"
          >
            <div class="clause-list">
              <div v-for="cl in detailView.clauses" :key="cl.clause_number" class="clause-item">
                <div class="title-with-badge">
                  <span class="ov-title">Clause {{ cl.clause_number }} {{ cl.title }}</span>
                  <BaseBadge v-if="cl.is_modified" size="sm" color="indigo">Negotiated</BaseBadge>
                </div>
                <p class="ov-note">{{ cl.body }}</p>
              </div>
            </div>
          </BaseCollapsible>
        </div>
      </div>
      <template #footer>
        <AppButton variant="secondary-gray" size="md" @click="closeDetail">Close</AppButton>
        <AppButton v-for="a in detailView?.actions ?? []" :key="a.label" :variant="a.variant" size="md" @click="runDetailAction(a)">{{ a.label }}</AppButton>
      </template>
    </BaseDrawer>

    <!-- ═══════════════ ALERT SOURCE MODAL ═══════════════ -->
    <QuickCreateModal
      v-model:show="showAlertModal"
      :title="activeAlert?.title ?? 'Alert'"
      width="lg"
      :showExpandButton="false"
      saveLabel="Go to Record"
      cancelLabel="Close"
      @save="goToAlertSource"
    >
      <div v-if="activeAlert" class="alert-modal-stack">
        <MetaLine class="ov-sub" :parts="[notifGroupLabel(activeAlert.category), activeAlert.timestamp]" />
        <p class="alert-modal-message">{{ activeAlert.message }}</p>

        <template v-if="alertRelatedView">
          <div class="alert-source-card">
            <div class="alert-source-head">
              <div class="lead-stack">
                <span class="ov-title">{{ alertRelatedView.title }}</span>
                <span class="ov-sub">{{ alertRelatedView.subtitle }}</span>
              </div>
              <BaseBadge v-if="alertRelatedView.badge" size="sm" :color="alertRelatedView.badge.color">{{ alertRelatedView.badge.label }}</BaseBadge>
            </div>
            <div class="detail-fields">
              <div v-for="f in alertRelatedView.fields.slice(0, 6)" :key="f.label" class="kv-item">
                <span class="kv-label">{{ f.label }}</span>
                <span class="kv-val">{{ f.value }}</span>
              </div>
            </div>
            <p v-if="alertRelatedView.note" class="ov-note">{{ alertRelatedView.note }}</p>
          </div>
        </template>
      </div>
    </QuickCreateModal>

    <!-- ═══════════════ CREATE DELIVERY NOTICE FROM ORDER PICKER MODAL ═══════════════ -->
    <QuickCreateModal
      v-model:show="showRaiseFromOrderModal"
      title="Create Delivery Notice from Order"
      width="md"
      :showExpandButton="false"
      saveLabel="Continue"
      @save="confirmRaiseFromOrder"
    >
      <div class="modal-stack">
        <FormSelect
          v-model="raiseOrderSelection"
          label="Purchase Order"
          :options="openOrderOptions"
          placeholder="Select Order"
          required
        />
        <div v-if="selectedRaiseOrder" class="alert-source-card">
          <div class="lead-stack">
            <span class="ov-title">{{ selectedRaiseOrder.title }}</span>
            <MetaLine class="ov-sub" :parts="[selectedRaiseOrder.delivery_location, `Expected ${formatDisplayDate(selectedRaiseOrder.supplier_promised_date || selectedRaiseOrder.expected_delivery_date)}`]" />
          </div>
          <div v-if="selectedRaiseOrderLines.length > 0" class="table-scroll detail-table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Ordered</th>
                  <th>Delivered</th>
                  <th>Remaining</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="l in selectedRaiseOrderLines" :key="l.id" class="erp-row--static">
                  <td class="td-single">{{ l.description }}</td>
                  <td class="td-single td-num">{{ l.ordered_qty }} {{ l.uom }}</td>
                  <td class="td-single td-num">{{ l.delivered_qty }} {{ l.uom }}</td>
                  <td class="td-single td-num">{{ Math.max(0, l.ordered_qty - l.delivered_qty) }} {{ l.uom }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <p v-if="raiseOrderError" class="form-error-text">{{ raiseOrderError }}</p>
      </div>
    </QuickCreateModal>

    <!-- ═══════════════ SMALL ACTION MODALS (Surface Escalation Law — no drawers for small forms) ═══════════════ -->
    <QuickCreateModal
      v-model:show="showReplyDrawer"
      :title="`Reply to ${activeDocRequest?.title ?? 'Request'}`"
      width="md"
      :showExpandButton="false"
      saveLabel="Submit"
      @save="submitDocReply"
    >
      <div class="modal-stack">
        <p v-if="activeDocRequest" class="ov-note"><strong>Requested because</strong> {{ activeDocRequest.reason }}</p>
        <BaseAlert v-if="activeDocRequest?.status === 'returned'" type="subtle" status="error" title="Previous reply returned" :description="activeDocRequest.officer_remark" />
        <FormFileUpload
          v-model:file-ref="replyForm.attachment_ref"
          label="Document Attachment"
          required
          :error="replyError"
          size="sm"
          single
          formats="PDF, DOC, DOCX, PNG, JPG up to 10 MB"
          @update:file-ref="replyError = ''"
        />
        <FormTextarea v-model="replyForm.note" label="Note to Procurement" :rows="3" />
      </div>
    </QuickCreateModal>

    <QuickCreateModal
      v-model:show="showPoChangeDrawer"
      :title="`Request Change for ${activePoRecord?.po_number ?? ''}`"
      width="md"
      :showExpandButton="false"
      saveLabel="Request"
      @save="submitPoChangeRequest"
    >
      <div class="modal-stack">
        <FormInput v-model="poChangeDate" label="Proposed Delivery Date" type="date" />
        <FormTextarea v-model="poChangeNote" label="Requested Change" :rows="3" required />
      </div>
    </QuickCreateModal>

    <QuickCreateModal
      v-model:show="showClaimDrawer"
      :title="`Respond to Claim ${activeClaimRecord?.claim_number ?? ''}`"
      width="md"
      :showExpandButton="false"
      saveLabel="Submit"
      @save="saveClaimResponse"
    >
      <div class="modal-stack">
        <p v-if="activeClaimRecord" class="ov-sub">Claimed amount: <MoneyValue :value="formatCurrency(activeClaimRecord.claimed_amount, activeClaimRecord.currency_id)" /></p>
        <FormSelect
          v-model="claimForm.decision"
          label="Decision"
          :options="[
            { value: 'agreed', label: 'Accept Amount' },
            { value: 'under_review', label: 'Request Joint Review' },
            { value: 'disputed', label: 'Dispute Claim' }
          ]"
          placeholder="Select Decision"
        />
        <FormInput v-if="claimForm.decision === 'agreed'" v-model.number="claimForm.agreed_amount" label="Agreed Amount" type="number" />
        <FormTextarea v-model="claimForm.response" label="Response Notes" :rows="3" required />
      </div>
    </QuickCreateModal>

    <QuickCreateModal
      v-model:show="showChangeReqDrawer"
      title="Request Master Data Change"
      width="md"
      :showExpandButton="false"
      saveLabel="Request"
      @save="submitChangeRequest"
    >
      <div class="modal-stack">
        <FormSelect :model-value="changeReqForm.scope" label="Change Scope" :options="changeScopeOptions" placeholder="Select Scope" required @update:model-value="onChangeScope" />
        <FormInput
          v-for="field in changeFields"
          :key="field.key"
          v-model="changeReqForm.proposed[field.key]"
          :label="`New ${field.key}`"
          :hint="`Current: ${field.current || '—'}`"
        />
        <FormInput v-model="changeReqForm.effective_from" label="Effective Date" type="date" />
        <FormTextarea v-model="changeReqForm.reason" label="Reason" :rows="3" required />
      </div>
    </QuickCreateModal>

    <QuickCreateModal v-model:show="showPoDateModal" :title="`Promised Date for ${activePoRecord?.po_number ?? ''}`" :showExpandButton="false" saveLabel="Save" @save="savePoPromisedDate">
      <FormInput v-model="poPromisedDateInput" label="Promised Delivery Date" type="date" required />
    </QuickCreateModal>

    <QuickCreateModal v-model:show="showCreditNoteModal" :title="`Credit Note for ${activeReturnRecord?.return_number ?? ''}`" :showExpandButton="false" saveLabel="Submit" @save="saveCreditNote">
      <FormInput v-model="creditNoteInput" label="Credit Note Reference" required />
    </QuickCreateModal>

    <QuickCreateModal
      v-model:show="showActionCompletionModal"
      :title="`Submit Completion — ${activeActionRecord?.code ?? ''}`"
      width="md"
      :showExpandButton="false"
      saveLabel="Submit"
      @save="submitSupplierActionCompletion"
    >
      <div class="modal-stack">
        <p v-if="activeActionRecord" class="ov-sub">
          {{ activeActionRecord.required_action }}
        </p>
        <FormTextarea
          v-model="actionCompletionNote"
          label="Remediation Summary / Evidence Note"
          :rows="3"
          required
          :error="actionCompletionError"
        />
      </div>
    </QuickCreateModal>

    <QuickCreateModal v-model:show="showCourierModal" :title="activeImportDoc?.doc_type ?? 'Courier Tracking'" :showExpandButton="false" saveLabel="Save" @save="saveCourierTracking">
      <FormInput v-model="courierInput" label="Courier Tracking Reference" />
    </QuickCreateModal>

    <!-- Supplier-scoped Invoice Submission (SupplierInvoiceReference only — buyer runs InvoiceMatch) -->
    <QuickCreateModal v-model:show="showInvoiceModal" title="Create Invoice" width="md" :showExpandButton="false" saveLabel="Submit" @save="submitSupplierInvoice">
      <div class="modal-stack">
        <div class="form-grid-2">
          <FormInput v-model="invoiceForm.invoice_number" label="Invoice Number" required />
          <FormSelect v-model="invoiceForm.invoice_type" label="Invoice Type" :options="invoiceTypeOptions" placeholder="Select Type" />
        </div>
        <FormSelect :modelValue="invoiceForm.purchase_order_number" label="Purchase Order" :options="invoicePoOptions" placeholder="Select Order" required @update:modelValue="onInvoicePoChange" />
        <div class="form-grid-2">
          <FormInput v-model.number="invoiceForm.amount" label="Invoice Total" type="number" :min="0" required />
          <FormSelect v-model="invoiceForm.currency_id" label="Currency" :options="currencyOptions" placeholder="Select Currency" />
          <FormInput v-model="invoiceForm.invoice_date" label="Invoice Date" type="date" />
          <FormInput v-model="invoiceForm.due_date" label="Due Date" type="date" />
        </div>
        <FormInput v-model="invoiceForm.fiscal_invoice_number" label="Fiscal Receipt Number" />
        <FormFileUpload
          v-model:file-ref="invoiceForm.attachment_ref"
          label="Invoice Attachment"
          optional
          size="sm"
          single
          formats="PDF, PNG, JPG up to 10 MB"
        />
        <p class="ov-sub">Matching against the order and goods receipt is handled by procurement after submission.</p>
        <p v-if="invoiceError" class="form-error-text">{{ invoiceError }}</p>
      </div>
    </QuickCreateModal>

    <QuickCreateModal v-model:show="showRenewDocModal" :title="`Renew ${renewDocForm.document_type}`" :showExpandButton="false" saveLabel="Submit" @save="submitRenewDoc">
      <div class="modal-stack">
        <FormInput v-model="renewDocForm.reference_number" label="Certificate Reference" required />
        <div class="form-grid-2">
          <FormInput v-model="renewDocForm.issued_at" label="Issued Date" type="date" />
          <FormInput v-model="renewDocForm.expires_at" label="Expiry Date" type="date" />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.portal-workspace-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

/* Plain text meta line: spacing instead of symbols */
.meta-row {
  display: inline-flex;
  flex-wrap: wrap;
  column-gap: 14px;
  row-gap: 2px;
}

/* Hero */
.portal-hero-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 24px 24px 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.hero-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.hero-identity {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
  flex: 1;
}

.hero-text-stack {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.hero-name {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta-line {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  column-gap: 14px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-inline-link {
  border: none;
  background: transparent;
  padding: 0;
  font: inherit;
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
  cursor: pointer;
}

.hero-inline-link:hover {
  text-decoration: underline;
}

.hero-tabs-row {
  display: flex;
  align-items: center;
  overflow-x: auto;
}

.head-action-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.perf-chart-wrap {
  width: 100%;
  overflow: hidden;
  padding: 4px 0;
}

/* Cards */
.surface-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.surface-card--flush {
  padding: 0;
  gap: 0;
  overflow: hidden;
}

.card-subtabs-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 18px 24px 4px;
}

.table-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 16px 24px 18px;
}

.bid-head {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
}

.section-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.section-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.sub-block-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.header-stat-note {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Compact type used across overview, drawers and modals — Medium (500) weight keeps #404040 balanced */
.ov-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.ov-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.ov-note {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 1.5;
  color: var(--alias-color-text-tertiary, #737373);
}

.ov-note strong {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 600;
}

/* Overview */
.overview-grid,
.details-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  align-items: start;
}

.action-list {
  display: flex;
  flex-direction: column;
}

.action-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 14px 0;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.action-row:first-child {
  border-top: none;
  padding-top: 2px;
}

.action-row:last-child {
  padding-bottom: 2px;
}

.action-buttons {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.caught-up {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 20px 0;
  text-align: center;
}

.caught-up-icon {
  color: var(--alias-color-icon-secondary, #404040);
  margin-bottom: 4px;
}

.agreement-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.group-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  letter-spacing: 0;
  text-transform: uppercase;
  color: var(--alias-color-text-tertiary, #737373);
}

.agreement-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
}

.agreement-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.agreement-side {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.btn-eye {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
}

.btn-eye:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.score-head {
  display: flex;
  align-items: center;
  gap: 16px;
}

.score-figure {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.score-value {
  font-size: var(--qmt-font-size-3xl, 26px);
  font-weight: 600;
  line-height: 1;
  color: var(--alias-color-text-secondary, #404040);
}

.score-denom {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Tables */
.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

.erp-table thead th {
  height: 36px;
  padding: 0 16px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.erp-table thead th.th-lead,
.erp-table td.td-lead {
  padding-left: 24px;
}

.erp-table thead th:last-child,
.erp-table td:last-child {
  padding-right: 24px;
}

.erp-table td {
  padding: 13px 16px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.erp-row {
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.erp-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-row--static {
  cursor: default;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.lead-stack {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.title-with-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.cell-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.td-single {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.td-num {
  font-variant-numeric: tabular-nums;
  color: var(--alias-color-text-secondary, #404040);
}

.th-actions,
.td-actions {
  width: 68px;
  text-align: center;
  padding-right: 20px;
}

.td-empty {
  padding: 32px 24px;
  text-align: center;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.btn-dots {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
}

.btn-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.progress-cell {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 170px;
}

.progress-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}

.progress-track {
  width: 100%;
  height: 6px;
  border-radius: 9999px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 9999px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  transition: width 0.2s ease;
}

.filter-panel-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

/* Flush tables inside BaseCollapsible: no double top border & align outer edge with collapsible header */
:deep(.qmt-collapsible__body--flush) > .table-scroll > .erp-table thead th {
  border-top: none;
}

:deep(.qmt-collapsible--subtle .qmt-collapsible__body--flush) > .table-scroll > .erp-table th:first-child,
:deep(.qmt-collapsible--subtle .qmt-collapsible__body--flush) > .table-scroll > .erp-table td:first-child {
  padding-left: 20px;
}

:deep(.qmt-collapsible--subtle .qmt-collapsible__body--flush) > .table-scroll > .erp-table th:last-child,
:deep(.qmt-collapsible--subtle .qmt-collapsible__body--flush) > .table-scroll > .erp-table td:last-child {
  padding-right: 20px;
}

/* Price lists & stacked collapsibles */
.collapsible-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.collapsible-stack--page {
  gap: 16px;
}

.pl-meta-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 20px 10px;
  flex-wrap: wrap;
}

.pl-meta-text {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.pl-table-pad {
  padding: 0 20px 16px;
}

.expand-checkbox-row {
  padding-top: 4px;
}

/* Alerts */
.alert-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.alert-search {
  width: 240px;
  max-width: 100%;
}

.alert-filter-panel {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 20px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
}

.alert-filter-panel .filter-panel-grid {
  flex: 1;
}

.alert-card-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
}

.alert-card {
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  text-align: left;
  cursor: pointer;
  transition: background-color 0.14s ease, border-color 0.14s ease;
}

.alert-card:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.alert-dot {
  width: 6px;
  height: 6px;
  margin-top: 6px;
  border-radius: 999px;
  flex-shrink: 0;
  background-color: var(--alias-color-border-primary, #d4d4d4);
}

.alert-dot.is-active {
  background-color: var(--alias-color-text-brand-primary, #0b529c);
}

.alert-card-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  flex: 1;
}

.alert-card-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.alert-card-title.is-read {
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
}

.alert-card-message {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.alert-card-date {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  flex-shrink: 0;
}

.alert-modal-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.alert-modal-message {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.5;
  color: var(--alias-color-text-secondary, #404040);
}

.alert-source-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px 18px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
}

.alert-source-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

/* Detail Modal (Surface Escalation Law — concise records, Common Top Anchor) */
.detail-modal-backdrop {
  position: fixed;
  inset: 0;
  background-color: rgba(10, 13, 18, 0.45);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: var(--qmt-modal-top-offset, clamp(48px, 7vh, 72px)) 24px var(--qmt-modal-bottom-offset, 40px);
  z-index: 9999;
}

.detail-modal-card {
  width: 100%;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 20px 44px rgba(0, 0, 0, 0.14);
}

.detail-modal-card--md {
  max-width: 620px;
}

.detail-modal-card--lg {
  max-width: 820px;
}

.detail-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 20px 24px 16px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.detail-modal-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.detail-modal-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.detail-modal-body {
  padding: 22px 24px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-modal-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.detail-modal-footer-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.detail-secondary-block,
.detail-note-block {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.clause-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.clause-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  background-color: var(--alias-color-background-primary, #fafafa);
}

/* Detail drawer (Right slide-over for inspecting more information) */
.detail-stack {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-fields {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
}

.detail-fields--drawer {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
}

.detail-table-block {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.detail-table-wrap {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  overflow: hidden;
}

.detail-table-wrap .erp-table thead th {
  border-top: none;
}

.detail-table-wrap .erp-table td,
.detail-table-wrap .erp-table th {
  padding-left: 16px;
  padding-right: 16px;
}

/* Details tab */
.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px 24px;
}

.coll-action-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 14px 24px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kv-item--full {
  grid-column: 1 / -1;
}

.kv-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-val {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.simple-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.simple-list-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
}

.coll-body {
  padding: 12px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.otp-controls-card {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 14px 16px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
}

.otp-field-wrap {
  flex: 1;
  min-width: 170px;
}

.otp-btn-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.empty-panel {
  padding: 32px 24px;
  text-align: center;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.empty-panel--box {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
}

.empty-inline {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Create drawers & modals */
.drawer-form-stack {
  max-width: 720px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.drawer-form-stack--wide {
  max-width: 920px;
  gap: 22px;
}

.drawer-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.modal-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.modal-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px 16px;
  padding-top: 8px;
}

.form-error-text {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-error-primary, #e7000b);
}

@media (max-width: 960px) {
  .overview-grid {
    grid-template-columns: 1fr;
  }

  .detail-fields,
  .kv-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .kv-grid-3,
  .form-grid-2,
  .filter-panel-grid,
  .detail-fields,
  .modal-checkbox-grid {
    grid-template-columns: 1fr;
  }

  .detail-modal-backdrop {
    align-items: flex-end;
    padding: 44px 0 0 0;
  }

  .detail-modal-card,
  .detail-modal-card--md,
  .detail-modal-card--lg {
    max-width: 100%;
    width: 100%;
    height: calc(100dvh - 44px);
    max-height: calc(100dvh - 44px);
    border-radius: 16px 16px 0 0;
  }

  .detail-modal-header,
  .detail-modal-body {
    padding: 16px;
  }

  .detail-modal-footer {
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px));
    flex-wrap: wrap;
  }
}
</style>
