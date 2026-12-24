<!--
  HALETA ERP — SUPPLIER PORTAL DIRECTORY (/procurement/supplier-portal)
  =====================================================================
  Multi-supplier portal landing page inside the Procurement module.
  Mirrors Supplier Hub (Figma 10734:32445) Card View (default) + Table View
  so every managed supplier account is visible up front with live signals across
  procurement-v4.sql (#3 Verification, #5 Sourcing, #6 POs, #7 Delivery/Returns,
  #8 Invoices, #9 Contracts/Claims, #10 Imports, #11 Published Performance).
  Internal buyer estimates and unpublished drafts are strictly hidden.
-->
<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  LayoutGrid,
  List,
  MoreVertical,
  Search,
  AlertCircle,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  FileText,
  Truck,
  Receipt,
  FileSpreadsheet,
  Award,
  ShieldCheck,
  Bell
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import ParkedDraftBanner from '../../components/common/ui/ParkedDraftBanner.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import {
  suppliersStore,
  type SupplierRecord,
  getEligibilityBadgeColor,
  getEligibilityLabel
} from './supplierData';
import {
  setActivePortalSupplierById,
  getVerificationRecord,
  getVerificationBadgeMeta,
  getUnreadCountForSupplier,
  portalPurchaseOrdersStore,
  deliveryNoticesStore,
  supplierReturnsStore,
  portalInvoicesStore,
  portalGuaranteesStore,
  portalClaimsStore,
  portalImportShipmentsStore
} from './supplierPortalData';
import { rfqsStore, rfqSuppliersStore } from './sourcingData';
import { supplierScorecardsStore, supplierImprovementActionsStore } from './supplierPerformanceData';

const router = useRouter();
const { toast } = useToast();
const { confirmDeactivate } = useConfirmDelete();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Supplier Portal' }];

type ViewMode = 'cards' | 'table';
const viewMode = ref<ViewMode>('cards');
const viewTabs: BaseTabItem<ViewMode>[] = [
  { id: 'cards', label: 'Card View', icon: LayoutGrid },
  { id: 'table', label: 'Table View', icon: List }
];

type AttentionFilter = 'all' | 'attention' | 'verified' | 'in_verification';
const searchQuery = ref('');
const attentionFilter = ref<AttentionFilter>('all');
const filterOrigin = ref('');
const currentSort = ref<'legal_name' | 'alerts' | 'open_rfqs' | 'active_pos' | 'score'>('alerts');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);

const attentionFilterOptions = [
  { value: 'all', label: 'All Suppliers' },
  { value: 'attention', label: 'Needs Attention' },
  { value: 'verified', label: 'Verified Accounts' },
  { value: 'in_verification', label: 'In Verification / Renewal' }
];

const originFilterOptions = [
  { value: '', label: 'All Origins' },
  { value: 'local', label: 'Local' },
  { value: 'foreign', label: 'Foreign' }
];

const sortOptions: SortOption[] = [
  { key: 'alerts', label: 'Unread Alerts' },
  { key: 'legal_name', label: 'Supplier Name' },
  { key: 'open_rfqs', label: 'Open RFQs' },
  { key: 'active_pos', label: 'Active POs' },
  { key: 'score', label: 'Published Score' }
];

// Explicit Verification status column is shown; raw Eligibility state is hidden in column picker
const tableColumns = ref<ColumnDef[]>([
  { key: 'supplier', label: 'Supplier', visible: true, sortable: true, hideable: false },
  { key: 'verification', label: 'Verification', visible: true, sortable: false },
  { key: 'open_rfqs', label: 'Open RFQs', visible: true, sortable: true },
  { key: 'active_pos', label: 'Active POs', visible: true, sortable: true },
  { key: 'returns_claims', label: 'Returns / Claims', visible: true, sortable: false },
  { key: 'score', label: 'Published Score', visible: true, sortable: true },
  { key: 'alerts', label: 'Alerts', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false },
  { key: 'origin', label: 'Origin', visible: false, sortable: false },
  { key: 'price_lists', label: 'Price Lists', visible: false, sortable: false },
  { key: 'eligibility_state', label: 'Eligibility State', visible: false, sortable: false }
]);

const isColVisible = (key: string) =>
  tableColumns.value.find((c) => c.key === key)?.visible !== false;

const handleToggleColumn = (key: string) => {
  const col = tableColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
};

const activeFilterCount = computed(() => {
  let count = 0;
  if (attentionFilter.value !== 'all') count += 1;
  if (filterOrigin.value) count += 1;
  return count;
});

const resetFilters = () => {
  attentionFilter.value = 'all';
  filterOrigin.value = '';
  currentPage.value = 1;
};

interface SupplierPortalSummary {
  supplier: SupplierRecord;
  verification: ReturnType<typeof getVerificationRecord>;
  verificationBadge: ReturnType<typeof getVerificationBadgeMeta>;
  unreadAlerts: number;
  openRfqs: number;
  pendingAckRfqs: number;
  activePos: number;
  unackPos: number;
  inTransitDeliveries: number;
  openReturns: number;
  invoiceExceptions: number;
  openClaims: number;
  expiringGuarantees: number;
  pendingImportOriginals: number;
  publishedScore: number | null;
  openActions: number;
  needsAttention: boolean;
  summaryText: string;
}

const buildSupplierSummary = (supplier: SupplierRecord): SupplierPortalSummary => {
  const verification = getVerificationRecord(supplier.id);
  const verificationBadge = getVerificationBadgeMeta(verification.stage);
  const unreadAlerts = getUnreadCountForSupplier(supplier.id);

  // #5 Open RFQs visible to this supplier (never internal draft/approved)
  const visibleOpenRfqs = rfqsStore.value.filter((rfq) => {
    if (!['issued', 'open'].includes(rfq.rfq_status_lookup_value_id)) return false;
    const invited = rfqSuppliersStore.value.some(
      (rs) => rs.rfq_id === rfq.id && rs.supplier_id === supplier.code
    );
    return invited || rfq.is_public;
  });
  const openRfqs = visibleOpenRfqs.length;
  const pendingAckRfqs = visibleOpenRfqs.filter((rfq) => {
    const rs = rfqSuppliersStore.value.find(
      (r) => r.rfq_id === rfq.id && r.supplier_id === supplier.code
    );
    return rs && !rs.acknowledged_at && rs.rfq_supplier_status_lookup_value_id === 'invited';
  }).length;

  // #6 Active POs
  const pos = portalPurchaseOrdersStore.value.filter(
    (p) => p.supplier_id === supplier.id && p.status !== 'completed'
  );
  const activePos = pos.length;
  const unackPos = pos.filter((p) => p.status === 'issued').length;

  // #7 Deliveries & Open Returns
  const inTransitDeliveries = deliveryNoticesStore.value.filter(
    (d) => d.supplier_id === supplier.id && (d.status === 'dispatched' || d.status === 'in_transit')
  ).length;
  const openReturns = supplierReturnsStore.value.filter(
    (r) => r.supplier_id === supplier.id && (r.status === 'issued' || r.status === 'disputed')
  ).length;

  // #8 Invoice Exceptions
  const invoiceExceptions = portalInvoicesStore.value.filter(
    (i) => i.supplier_id === supplier.id && i.match_verdict === 'exception_hold'
  ).length;

  // #9 Claims & Expiring Guarantees
  const openClaims = portalClaimsStore.value.filter(
    (c) => c.supplier_id === supplier.id && (c.status === 'open' || c.status === 'disputed')
  ).length;
  const expiringGuarantees = portalGuaranteesStore.value.filter(
    (g) => g.supplier_id === supplier.id && g.status === 'expiring_soon'
  ).length;

  // #10 Import Shipment Original Docs Pending
  const pendingImportOriginals = portalImportShipmentsStore.value
    .filter((s) => s.supplier_id === supplier.id && s.status !== 'customs_cleared')
    .reduce((acc, s) => acc + s.documents.filter((d) => !d.original_received).length, 0);

  // #11 Strictly published scorecards only
  const publishedCards = supplierScorecardsStore.value.filter(
    (sc) => sc.supplier_id === supplier.code && sc.scorecard_status_lookup_value_id === 'published'
  );
  const latestPublished = publishedCards.length > 0 ? publishedCards[0] : null;
  const publishedScore = latestPublished
    ? latestPublished.overall_score
    : supplier.scorecard?.status === 'published'
      ? supplier.scorecard.overall_score
      : null;

  const openActions = supplierImprovementActionsStore.value.filter(
    (a) =>
      a.supplier_id === supplier.code &&
      a.state === 'active' &&
      !['verified', 'cancelled', 'completed'].includes(a.improvement_action_status_lookup_value_id)
  ).length;

  const needsAttention =
    unreadAlerts > 0 ||
    verification.stage !== 'verified' ||
    unackPos > 0 ||
    openReturns > 0 ||
    invoiceExceptions > 0 ||
    openClaims > 0 ||
    expiringGuarantees > 0 ||
    openActions > 0;

  // Compose crisp, human 2-sentence portal status summary (Supplier Hub Figma 10734:32445 style)
  const parts: string[] = [];
  if (verification.stage === 'contact_otp') {
    parts.push(`Onboarding (${verification.registration_number}) is awaiting phone OTP verification before compliance review.`);
  } else if (verification.stage === 'returned') {
    parts.push('Compliance renewal needed — expired tax clearance certificate flagged for re-upload.');
  } else if (verification.stage === 'renewal_due') {
    parts.push('Annual qualification renewal is approaching within 30 days.');
  }

  const activeOps: string[] = [];
  if (openRfqs > 0) {
    activeOps.push(
      pendingAckRfqs > 0
        ? `${openRfqs} open ${openRfqs === 1 ? 'RFQ' : 'RFQs'} (${pendingAckRfqs} awaiting reply)`
        : `${openRfqs} open ${openRfqs === 1 ? 'RFQ' : 'RFQs'}`
    );
  }
  if (activePos > 0) {
    activeOps.push(
      unackPos > 0
        ? `${activePos} active ${activePos === 1 ? 'PO' : 'POs'} (${unackPos} to acknowledge)`
        : `${activePos} active ${activePos === 1 ? 'PO' : 'POs'}`
    );
  }
  if (inTransitDeliveries > 0) {
    activeOps.push(`${inTransitDeliveries} ${inTransitDeliveries === 1 ? 'delivery' : 'deliveries'} in transit`);
  }
  if (activeOps.length > 0) {
    parts.push(`Currently tracking ${activeOps.join(', ')}.`);
  }

  const alerts: string[] = [];
  if (openReturns > 0) alerts.push(`${openReturns} open ${openReturns === 1 ? 'return' : 'returns'} awaiting credit note`);
  if (invoiceExceptions > 0) alerts.push(`${invoiceExceptions} invoice match ${invoiceExceptions === 1 ? 'hold' : 'holds'}`);
  if (openClaims > 0) alerts.push(`${openClaims} open ${openClaims === 1 ? 'claim' : 'claims'}`);
  if (expiringGuarantees > 0) alerts.push(`${expiringGuarantees} expiring guarantee`);
  if (pendingImportOriginals > 0) alerts.push(`${pendingImportOriginals} pending original import ${pendingImportOriginals === 1 ? 'doc' : 'docs'}`);
  if (openActions > 0) alerts.push(`${openActions} assigned remediation ${openActions === 1 ? 'action' : 'actions'}`);

  if (alerts.length > 0) {
    parts.push(`Requires follow-up: ${alerts.join(', ')}.`);
  } else if (publishedScore !== null) {
    parts.push(`Published scorecard stands at ${publishedScore.toFixed(1)} / 100 with no open exceptions.`);
  } else if (parts.length === 0) {
    parts.push('Account active with no pending operational exceptions.');
  }

  return {
    supplier,
    verification,
    verificationBadge,
    unreadAlerts,
    openRfqs,
    pendingAckRfqs,
    activePos,
    unackPos,
    inTransitDeliveries,
    openReturns,
    invoiceExceptions,
    openClaims,
    expiringGuarantees,
    pendingImportOriginals,
    publishedScore,
    openActions,
    needsAttention,
    summaryText: parts.join(' ')
  };
};

const allSummaries = computed<SupplierPortalSummary[]>(() =>
  suppliersStore.value.map(buildSupplierSummary)
);

const filteredSummaries = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const rows = allSummaries.value.filter((item) => {
    const s = item.supplier;
    if (viewMode.value === 'table') {
      if (filterOrigin.value && s.origin !== filterOrigin.value) return false;
      if (attentionFilter.value === 'attention' && !item.needsAttention) return false;
      if (attentionFilter.value === 'verified' && item.verification.stage !== 'verified') return false;
      if (attentionFilter.value === 'in_verification' && item.verification.stage === 'verified') return false;
    }
    if (!q) return true;
    return (
      s.legal_name.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      s.business_type.toLowerCase().includes(q) ||
      s.contact_person.toLowerCase().includes(q) ||
      item.verification.registration_number.toLowerCase().includes(q)
    );
  });

  return rows.slice().sort((a, b) => {
    let cmp = 0;
    if (currentSort.value === 'alerts') {
      cmp = a.unreadAlerts - b.unreadAlerts;
      if (cmp === 0) cmp = b.supplier.legal_name.localeCompare(a.supplier.legal_name);
    } else if (currentSort.value === 'open_rfqs') {
      cmp = a.openRfqs - b.openRfqs;
    } else if (currentSort.value === 'active_pos') {
      cmp = a.activePos - b.activePos;
    } else if (currentSort.value === 'score') {
      cmp = (a.publishedScore ?? -1) - (b.publishedScore ?? -1);
    } else {
      cmp = a.supplier.legal_name.localeCompare(b.supplier.legal_name);
    }
    return sortOrder.value === 'asc' ? cmp : -cmp;
  });
});

const paginatedSummaries = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredSummaries.value.slice(start, start + perPage.value);
});

// ─── Table Row Selection & Bulk Actions ─────────────────────────────────────
const selectedIds = ref<number[]>([]);

const isAllPageSelected = computed(
  () =>
    paginatedSummaries.value.length > 0 &&
    paginatedSummaries.value.every((item) => selectedIds.value.includes(item.supplier.id))
);

const isPartiallySelected = computed(() => {
  const count = paginatedSummaries.value.filter((item) =>
    selectedIds.value.includes(item.supplier.id)
  ).length;
  return count > 0 && count < paginatedSummaries.value.length;
});

const toggleSelectAll = (checked: boolean) => {
  const pageIds = paginatedSummaries.value.map((item) => item.supplier.id);
  if (checked) {
    selectedIds.value = Array.from(new Set([...selectedIds.value, ...pageIds]));
  } else {
    selectedIds.value = selectedIds.value.filter((id) => !pageIds.includes(id));
  }
};

const toggleSelectRow = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedIds.value.includes(id)) selectedIds.value.push(id);
  } else {
    selectedIds.value = selectedIds.value.filter((x) => x !== id);
  }
};

const selectAllFiltered = () => {
  selectedIds.value = filteredSummaries.value.map((item) => item.supplier.id);
};

const handleBulkExport = () => {
  const count = selectedIds.value.length;
  toast.success(`Exported ${count} supplier portal account${count === 1 ? '' : 's'} to CSV.`);
  selectedIds.value = [];
};

const handleBulkSuspend = async () => {
  const count = selectedIds.value.length;
  if (count === 0) return;
  const single = count === 1 ? suppliersStore.value.find((s) => s.id === selectedIds.value[0]) : undefined;
  const ok = await confirmDeactivate({
    title: 'Confirm suspension?',
    entityType: count === 1 ? 'Supplier Account' : 'Supplier Accounts',
    entityName: single ? `${single.legal_name} (${single.code})` : `${count} selected supplier accounts`,
    count,
    confirmLabel: 'Suspend',
    statusTransition: { fromLabel: 'Eligible', fromColor: 'success', toLabel: 'Suspended', toColor: 'error' }
  });
  if (!ok) return;
  suppliersStore.value.forEach((s) => {
    if (selectedIds.value.includes(s.id)) s.eligibility_status = 'suspended';
  });
  toast.info(`Suspended ${count} supplier portal account${count === 1 ? '' : 's'}.`);
  selectedIds.value = [];
};

const toggleColumnSort = (key: 'legal_name' | 'alerts' | 'open_rfqs' | 'active_pos' | 'score') => {
  if (currentSort.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    currentSort.value = key;
    sortOrder.value = key === 'legal_name' ? 'asc' : 'desc';
  }
};

const openSupplierPortal = (item: SupplierPortalSummary, tab?: string) => {
  setActivePortalSupplierById(item.supplier.id);
  const onboarding = item.verification.stage === 'contact_otp' || item.verification.stage === 'application';
  const resolvedTab = tab ?? (onboarding ? 'details' : undefined);
  router.push({
    path: `/procurement/supplier-portal/${item.supplier.id}`,
    query: resolvedTab ? { tab: resolvedTab } : undefined
  });
};

const getCardActionItems = (item: SupplierPortalSummary): DropdownMenuItem[] => [
  {
    key: 'open',
    label: 'Open Portal',
    icon: ExternalLink,
    onClick: () => openSupplierPortal(item)
  },
  {
    key: 'overview',
    label: 'Overview',
    icon: Award,
    onClick: () => openSupplierPortal(item, 'overview')
  },
  {
    key: 'bidding',
    label: 'Bidding',
    icon: FileText,
    onClick: () => openSupplierPortal(item, 'bidding')
  },
  {
    key: 'deliveries',
    label: 'Deliveries',
    icon: Truck,
    onClick: () => openSupplierPortal(item, 'deliveries')
  },
  {
    key: 'invoices',
    label: 'Invoices',
    icon: Receipt,
    onClick: () => openSupplierPortal(item, 'invoices')
  },
  {
    key: 'price_lists',
    label: 'Price Lists',
    icon: FileSpreadsheet,
    onClick: () => openSupplierPortal(item, 'price_lists')
  },
  {
    key: 'alerts',
    label: item.unreadAlerts > 0 ? `Alerts (${item.unreadAlerts} unread)` : 'Alerts',
    icon: Bell,
    onClick: () => openSupplierPortal(item, 'alerts')
  },
  {
    key: 'details',
    label: 'Details',
    icon: ShieldCheck,
    onClick: () => openSupplierPortal(item, 'details')
  }
];
</script>

<template>
  <div class="portal-directory-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Top Header Card (Mirrors Supplier Hub — Figma 10734:32445) -->
    <div class="portal-top-card">
      <div class="header-main-row">
        <div class="header-text-block">
          <h1 class="page-title">Supplier Portal</h1>
          <p class="page-subtitle">
            Select a managed supplier account to track quotation progress, orders, deliveries, returns, invoices, price lists, verification, and published performance.
          </p>
        </div>
      </div>

      <div class="header-tabs-row">
        <BaseTabs v-model="viewMode" :tabs="viewTabs" type="rounded" size="sm" />

        <div v-if="viewMode === 'cards'" class="cards-controls-row">
          <div class="cards-search-box">
            <FormInput
              v-model="searchQuery"
              type="text"
              :icon="Search"
              placeholder="Search supplier..."
            />
          </div>
        </div>
      </div>
    </div>

    <!-- VIEW 1: SUPPLIER PORTAL CARDS VIEW (DEFAULT — Figma 10734:32445 2-Column Grid) -->
    <div v-if="viewMode === 'cards'" class="cards-view-wrapper">
      <ParkedDraftBanner />
      <div v-if="filteredSummaries.length > 0" class="supplier-cards-grid">
        <div
          v-for="item in filteredSummaries"
          :key="item.supplier.id"
          class="supplier-card"
          @click="openSupplierPortal(item)"
        >
          <!-- Top Section (16px bottom padding + 1px subtle border divider) -->
          <div class="card-top-section">
            <div class="card-identity">
              <BaseAvatar
                :src="item.supplier.logo_url"
                :name="item.supplier.legal_name"
                size="md"
                status="company"
                :placeholder="!item.supplier.logo_url"
                :bordered="true"
              />
              <div class="card-identity-text">
                <div class="card-name-row">
                  <h3 class="card-supplier-name">{{ item.supplier.legal_name }}</h3>
                  <BaseBadge
                    :color="item.verificationBadge.color"
                    size="sm"
                    type="pill-color"
                  >
                    {{ item.verificationBadge.label }}
                  </BaseBadge>
                </div>
                <span class="card-supplier-sub">
                  {{ item.supplier.code }} · {{ item.supplier.origin === 'local' ? 'Local' : 'Foreign' }} · {{ item.supplier.business_type }}
                </span>
              </div>
            </div>

            <div class="card-top-right">
              <div class="card-actions-wrap" @click.stop>
                <BaseDropdownMenu :items="getCardActionItems(item)" minWidth="220px">
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-card-dots"
                      title="Portal Actions"
                      aria-label="Portal Actions"
                      @click.stop="toggle"
                    >
                      <MoreVertical :size="18" />
                    </button>
                  </template>
                </BaseDropdownMenu>
              </div>
            </div>
          </div>

          <!-- Middle Prose Summary + Sliding Arrow -->
          <p class="card-summary-desc">
            {{ item.summaryText }}<ArrowRight :size="14" class="desc-inline-arrow" aria-hidden="true" />
          </p>

          <!-- Slim Footer Row (Unread alert status on left; compact counts on right) -->
          <div class="card-footer-row">
            <span
              :class="[
                'signal-primary',
                item.unreadAlerts > 0 ? 'signal-primary--alert' : 'signal-primary--calm'
              ]"
            >
              <Bell v-if="item.unreadAlerts > 0" :size="12" class="signal-bell-icon" aria-hidden="true" />
              {{
                item.unreadAlerts > 0
                  ? `${item.unreadAlerts} unread ${item.unreadAlerts === 1 ? 'alert' : 'alerts'}`
                  : 'Up to date'
              }}
            </span>

            <span class="card-footer-meta">
              {{ item.openRfqs }} {{ item.openRfqs === 1 ? 'RFQ' : 'RFQs' }} ·
              {{ item.activePos }} {{ item.activePos === 1 ? 'PO' : 'POs' }} ·
              {{ item.supplier.price_lists.length }} {{ item.supplier.price_lists.length === 1 ? 'price list' : 'price lists' }}
            </span>
          </div>
        </div>
      </div>

      <div v-else class="cards-empty-state">
        <AlertCircle :size="32" class="empty-icon" />
        <p class="empty-title">No supplier portal accounts match</p>
        <p class="empty-desc">Try clearing your search to see all suppliers.</p>
      </div>
    </div>

    <!-- VIEW 2: TABLE VIEW -->
    <AppDataTable
      v-else
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search supplier..."
      :showSearch="true"
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      v-model:currentSort="currentSort"
      v-model:sortOrder="sortOrder"
      :showColumns="true"
      :columns="tableColumns"
      :showFullscreen="true"
      :totalEntries="filteredSummaries.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="attentionFilter"
            label="Portal Status"
            :options="attentionFilterOptions"
            placeholder="All Suppliers"
            clearable
            clear-value="all"
          />
          <FormSelect
            v-model="filterOrigin"
            label="Supplier Origin"
            :options="originFilterOptions"
            placeholder="All Origins"
            clearable
          />
        </div>
        <div class="filter-panel-footer">
          <AppButton variant="secondary-gray" size="md" @click="resetFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox size="sm"
                  :modelValue="isAllPageSelected"
                  :indeterminate="isPartiallySelected"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('supplier')" class="th-lead th-sortable" @click="toggleColumnSort('legal_name')">
              <div class="th-lead-content">

                <span class="th-sort-btn">
                  Supplier
                  <ArrowUp
                    v-if="currentSort === 'legal_name' && sortOrder === 'asc'"
                    :size="16"
                    class="sort-arrow-icon"
                  />
                  <ArrowDown
                    v-else-if="currentSort === 'legal_name' && sortOrder === 'desc'"
                    :size="16"
                    class="sort-arrow-icon"
                  />
                </span>
              </div>
            </th>
            <th v-if="isColVisible('verification')">Verification</th>
            <th v-if="isColVisible('open_rfqs')" class="th-sortable" @click="toggleColumnSort('open_rfqs')">
              <span class="th-sort-btn">
                Open RFQs
                <ArrowUp
                  v-if="currentSort === 'open_rfqs' && sortOrder === 'asc'"
                  :size="16"
                  class="sort-arrow-icon"
                />
                <ArrowDown
                  v-else-if="currentSort === 'open_rfqs' && sortOrder === 'desc'"
                  :size="16"
                  class="sort-arrow-icon"
                />
              </span>
            </th>
            <th v-if="isColVisible('active_pos')" class="th-sortable" @click="toggleColumnSort('active_pos')">
              <span class="th-sort-btn">
                Active POs
                <ArrowUp
                  v-if="currentSort === 'active_pos' && sortOrder === 'asc'"
                  :size="16"
                  class="sort-arrow-icon"
                />
                <ArrowDown
                  v-else-if="currentSort === 'active_pos' && sortOrder === 'desc'"
                  :size="16"
                  class="sort-arrow-icon"
                />
              </span>
            </th>
            <th v-if="isColVisible('returns_claims')">Returns / Claims</th>
            <th v-if="isColVisible('score')" class="th-sortable" @click="toggleColumnSort('score')">
              <span class="th-sort-btn">
                Published Score
                <ArrowUp
                  v-if="currentSort === 'score' && sortOrder === 'asc'"
                  :size="16"
                  class="sort-arrow-icon"
                />
                <ArrowDown
                  v-else-if="currentSort === 'score' && sortOrder === 'desc'"
                  :size="16"
                  class="sort-arrow-icon"
                />
              </span>
            </th>
            <th v-if="isColVisible('alerts')" class="th-sortable" @click="toggleColumnSort('alerts')">
              <span class="th-sort-btn">
                Alerts
                <ArrowUp
                  v-if="currentSort === 'alerts' && sortOrder === 'asc'"
                  :size="16"
                  class="sort-arrow-icon"
                />
                <ArrowDown
                  v-else-if="currentSort === 'alerts' && sortOrder === 'desc'"
                  :size="16"
                  class="sort-arrow-icon"
                />
              </span>
            </th>
            <th v-if="isColVisible('origin')">Origin</th>
            <th v-if="isColVisible('price_lists')">Price Lists</th>
            <th v-if="isColVisible('eligibility_state')">Eligibility State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(item, _rowIdx) in paginatedSummaries"
            :key="item.supplier.id"
            class="erp-row"
            :class="{ 'row-selected': selectedIds.includes(item.supplier.id) }"
            @click="openSupplierPortal(item)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox size="sm"
                  :modelValue="selectedIds.includes(item.supplier.id)"
                  @update:modelValue="(v) => toggleSelectRow(item.supplier.id, Boolean(v))"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('supplier')" class="td-lead">
              <div class="table-supplier-cell">

                <BaseAvatar
                  :src="item.supplier.logo_url"
                  :name="item.supplier.legal_name"
                  size="sm"
                  status="company"
                  :placeholder="!item.supplier.logo_url"
                  :bordered="true"
                />
                <div class="table-supplier-text">
                  <span class="table-supplier-name">{{ item.supplier.legal_name }}</span>
                  <span class="table-supplier-sub">{{ item.supplier.code }} · {{ item.supplier.business_type }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('verification')">
              <BaseBadge :color="item.verificationBadge.color" size="sm" type="pill-color">
                {{ item.verificationBadge.label }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('open_rfqs')" class="td-single">
              {{ item.openRfqs }}
            </td>
            <td v-if="isColVisible('active_pos')" class="td-single">
              {{ item.activePos }}
            </td>
            <td v-if="isColVisible('returns_claims')" class="td-single">
              {{ item.openReturns + item.openClaims > 0 ? `${item.openReturns} RTV · ${item.openClaims} Clm` : 'None' }}
            </td>
            <td v-if="isColVisible('score')" class="td-single">
              {{ item.publishedScore !== null ? `${item.publishedScore.toFixed(1)} / 100` : 'Unpublished' }}
            </td>
            <td v-if="isColVisible('alerts')">
              <BaseBadge v-if="item.unreadAlerts > 0" color="warning" size="sm" type="pill-color">
                {{ item.unreadAlerts }} unread
              </BaseBadge>
              <span v-else class="td-muted">0</span>
            </td>
            <td v-if="isColVisible('origin')" class="td-single">
              {{ item.supplier.origin === 'local' ? 'Local' : 'Foreign' }}
            </td>
            <td v-if="isColVisible('price_lists')" class="td-single">
              {{ item.supplier.price_lists.length }}
            </td>
            <td v-if="isColVisible('eligibility_state')">
              <BaseBadge :color="getEligibilityBadgeColor(item.supplier.eligibility_status)" size="sm" type="pill-color">
                {{ getEligibilityLabel(item.supplier.eligibility_status) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getCardActionItems(item)" minWidth="220px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-card-dots"
                    title="Portal Actions"
                    aria-label="Portal Actions"
                    @click.stop="toggle"
                  >
                    <MoreVertical :size="18" />
                  </button>
                </template>
              </BaseDropdownMenu>
            </td>
          </tr>
          <tr v-if="paginatedSummaries.length === 0">
            <td :colspan="tableColumns.filter((c) => c.visible !== false).length + 2" class="td-empty">
              No supplier portal accounts match your current search or filter.
            </td>
          </tr>
        </tbody>
      </table>
    </AppDataTable>

    <TableFloatingBar
      :show="viewMode === 'table' && selectedIds.length > 0"
      :selectedCount="selectedIds.length"
      :totalCount="filteredSummaries.length"
      :showChangeStatus="false"
      :showDuplicate="false"
      :showEdit="false"
      :showDelete="false"
      :showMore="true"
      @selectAll="selectAllFiltered"
      @export="handleBulkExport"
      @deactivate="handleBulkSuspend"
      @clear="selectedIds = []"
    />
  </div>
</template>

<style scoped>
.portal-directory-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.th-lead-content {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.portal-top-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.header-main-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.header-text-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.page-title {
  margin: 0;
  font-size: var(--qmt-font-size-xl, 18px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.page-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.header-tabs-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.cards-controls-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.cards-search-box {
  position: relative;
  width: 280px;
  max-width: 100%;
}

.search-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--alias-color-text-tertiary, #737373);
  pointer-events: none;
}

.cards-search-input {
  width: 100%;
  height: 40px;
  padding: 0 14px 0 36px;
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-primary, #fafafa);
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.cards-search-input:focus {
  border-color: var(--qmt-input-border-focus, #83bff6);
  box-shadow: 0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-brand, #e1eefd),
    0 1px 2px 0 var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05));
}

/* Balanced 2-Column Supplier Portal Cards Grid (Figma 10734:32445) */
.supplier-cards-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.supplier-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 14px;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  cursor: pointer;
  transition: background-color 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}

.supplier-card:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
  box-shadow: 0 4px 12px rgba(10, 13, 18, 0.05);
}

.supplier-card:hover .desc-inline-arrow {
  transform: translateX(4px);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.card-top-section {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.card-identity {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  flex: 1;
}

.card-identity-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.card-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex-wrap: wrap;
}

.card-supplier-name {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-supplier-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-top-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.card-signal-stack {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.signal-primary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
}

.signal-primary--alert {
  color: var(--alias-color-text-warning, #e17100);
}

.signal-primary--calm {
  color: var(--alias-color-text-tertiary, #737373);
  font-weight: 500;
}

.signal-secondary {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 15px;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}

.card-actions-wrap {
  display: inline-flex;
  align-items: center;
}

.btn-card-dots {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.btn-card-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.card-summary-desc {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  line-height: 19px;
  color: var(--alias-color-text-tertiary, #737373);
  flex: 1;
}

.desc-inline-arrow {
  display: inline-block;
  vertical-align: -2.5px;
  margin-left: 6px;
  color: var(--alias-color-icon-tertiary, #737373);
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), color 0.2s ease;
}

.card-footer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 2px;
}

.card-footer-meta {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}

.cards-empty-state {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 48px 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.empty-icon {
  color: var(--alias-color-icon-tertiary, #737373);
}

.empty-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-desc {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Table View — QMT Compact 36px Headers + icon-secondary sort arrows (BaseTable.filter-panel owns outer 16px 24px padding) */
.filter-panel-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  padding: 0;
}

.filter-panel-footer {
  display: flex;
  justify-content: flex-end;
  padding: 12px 0 0;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table thead th {
  height: 36px;
  padding: 0 16px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  text-align: left;
  white-space: nowrap;
}

.erp-table thead th.th-lead {
  padding-left: 24px;
}

.erp-table thead th.th-actions {
  text-align: center;
  padding-right: 24px;
  width: 80px;
}

.th-sortable {
  cursor: pointer;
  user-select: none;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.sort-arrow-icon {
  color: var(--alias-color-icon-secondary, #404040);
  flex-shrink: 0;
}

.erp-row {
  height: 64px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.erp-row:last-child {
  border-bottom: none;
}

.erp-row:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.erp-row td {
  padding: 0 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  vertical-align: middle;
  white-space: nowrap;
}

.erp-row td.td-lead {
  padding-left: 24px;
}

.erp-row td.td-actions {
  text-align: center;
  padding-right: 24px;
}

.table-supplier-cell {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.table-supplier-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.table-supplier-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.table-supplier-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.td-single {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.td-muted {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.td-empty {
  padding: 36px 24px;
  text-align: center;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

@media (max-width: 960px) {
  .supplier-cards-grid {
    grid-template-columns: 1fr;
  }

  .filter-panel-grid {
    grid-template-columns: 1fr;
  }
}
</style>
