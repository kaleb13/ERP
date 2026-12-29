<!--
  ══════════════════════════════════════════════════════════════════════════════
  HALETA ERP — SUPPLIER HUB DETAIL PAGE (Operational Lifecycle Workspace)
  Focused on active operational domains procurement officers act on:
    1. Overview (minimal commercial + risk/performance standing)
    2. Risk (risk profile, dual approval toggle, + Add Risk Event, mitigate/close)
    3. Price Lists (agreed catalogues/contracts, + Add Price List, + Add Rate Item)
    4. Performance (KPI scorecard breakdown, Record Scorecard, + Add Improvement Action)
  Static onboarding data (KYC docs, portal users) stays in Supplier Registration.
  ══════════════════════════════════════════════════════════════════════════════
-->
<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Hash, FileText, MapPin, Edit2, Plus, Filter, Copy, RotateCcw, ExternalLink,
  AlertTriangle, FileSpreadsheet, Award, Info, ShieldCheck,
  Eye, EyeOff, ChevronDown, ChevronRight,
  MoreVertical, Check, CheckCircle2, X
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormFileUpload from '../../components/common/forms/FormFileUpload.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import StarRating from '../../components/common/ui/StarRating.vue';
import { BarChart, LineChart } from '../../components/common/charts';
import ImprovementActionCreateDrawer from './ImprovementActionCreateDrawer.vue';
import {
  getPendingChangeRequests,
  approveChangeRequest,
  applyDueChangeRequests,
  suppliersStore,
  supplierCatalogProductOptions,
  type SupplierRiskEventItem,
  type SupplierPriceListItemRow,
  type SupplierImprovementActionItem,
  formatCurrency,
  getEligibilityBadgeColor,
  getEligibilityLabel,
  getRiskBadgeColor,
  getRiskLabel
} from './supplierData';
import {
  supplierScorecardsStore,
  supplierImprovementActionsStore,
  supplierKpiGroupsStore,
  type ImprovementActionStatus,
  type SupplierImprovementActionRecord,
  getSupplierAssignedKpiGroup,
  getKpiGroupLines,
  setSupplierKpiGroup,
  getDerivedSupplierRating,
  getScorecardGradeColor,
  getImprovementStatusLabel,
  getImprovementStatusColor
} from './supplierPerformanceData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const supplierId = computed(() => Number(route.params.id));
const supplier = computed(() => suppliersStore.value.find((s) => s.id === supplierId.value));

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Hub', to: '/procurement/suppliers' },
  {
    label: supplier.value
      ? `${supplier.value.code} — ${supplier.value.legal_name}`
      : 'Supplier Profile'
  }
]);

// ─── Primary Operational Tabs (BaseTabs Rounded) ─────────────────────────────
type DetailTabId = 'performance' | 'price_lists' | 'risk' | 'governance' | 'info';
const validTabs: DetailTabId[] = ['performance', 'price_lists', 'risk', 'governance', 'info'];
const rawTabQuery = String(route.query.tab || '');
const normalizedTabQuery = rawTabQuery === 'overview' ? 'info' : rawTabQuery;
const initialTab: DetailTabId = validTabs.includes(normalizedTabQuery as DetailTabId)
  ? (normalizedTabQuery as DetailTabId)
  : 'performance';
const activeTab = ref<DetailTabId>(initialTab);

const tabs = computed<BaseTabItem<DetailTabId>[]>(() => {
  const s = supplier.value;
  const openImprovements = s?.improvement_actions.filter((a) => a.status !== 'verified').length ?? 0;
  const openRisks =
    s?.risk.events.filter((e) => e.status === 'open' || e.status === 'under_review').length ?? 0;
  const pendingChanges = getPendingChangeRequests(s).length;
  return [
    {
      id: 'performance',
      label: 'Performance',
      icon: Award,
      ...(openImprovements > 0
        ? { count: openImprovements, badgeVariant: 'warning' as const }
        : {})
    },
    { id: 'price_lists', label: 'Price Lists', icon: FileSpreadsheet, count: s?.price_lists.length ?? 0 },
    {
      id: 'risk',
      label: 'Risk',
      icon: AlertTriangle,
      count: openRisks,
      ...(openRisks > 0 ? { badgeVariant: 'warning' as const } : {})
    },
    {
      id: 'governance',
      label: 'Qualification & Lifecycle',
      icon: ShieldCheck,
      count: pendingChanges,
      ...(pendingChanges > 0 ? { badgeVariant: 'warning' as const } : {})
    },
    { id: 'info', label: 'Supplier Info', icon: Info }
  ];
});

const activeCategories = computed(
  () => supplier.value?.categories.filter((c) => c.status === 'active') ?? []
);

const activeCategoriesSummary = computed(() => {
  if (activeCategories.value.length === 0) return 'None';
  return activeCategories.value.map((c) => c.category_name).join(', ');
});

const derivedRating = computed(() =>
  supplier.value ? getDerivedSupplierRating(supplier.value.code) : null
);

const starRatingValue = computed(() => derivedRating.value?.stars ?? 0);

const stripHtml = (val: string | null | undefined) =>
  (val || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

const linkedScorecardActions = computed(() => {
  const scId = derivedRating.value?.scorecard.id;
  if (!scId) return [];
  return supplierImprovementActionsStore.value.filter(
    (a) => a.supplier_scorecard_id === scId && a.state === 'active'
  );
});

const showBankAccount = ref(false);
const fullBankAccounts: Record<number, string> = {
  501: '01320456789000',
  502: '5018229044412',
  503: 'DE89 3704 0044 0532 0130 7781',
  540: '01320456789000'
};

const parsedBank = computed(() => {
  const s = supplier.value;
  const raw = s?.bank_summary || '';
  const parts = raw.split('—').map((p) => p.trim());
  const bankName = parts.length >= 2 ? parts[0] : raw || 'Not configured';
  const maskedAccount = parts.length >= 2 ? parts.slice(1).join(' — ') : '';
  const fullAccount = s ? (fullBankAccounts[s.id] || maskedAccount) : '';
  return { bankName, maskedAccount, fullAccount };
});

const formatAppType = (val: string) =>
  val ? val.charAt(0).toUpperCase() + val.slice(1).replace(/_/g, ' ') : '—';

// ─── Collapsible Section State (Always collapsed by default) ─────────────────
const collapsedSections = reactive({
  riskProfile: true,
  riskEvents: true,
  scorecard: true,
  improvementActions: true
});

const collapsedPriceLists = reactive<Record<number, boolean>>({});
const isPriceListCollapsed = (id: number) => collapsedPriceLists[id] !== false;
const togglePriceListCollapse = (id: number) => {
  collapsedPriceLists[id] = !isPriceListCollapsed(id);
};

const getScoreBarColor = (score: number) => {
  if (score >= 85) return '#009966';
  if (score >= 70) return '#0B529C';
  if (score >= 50) return '#E17100';
  return '#E7000B';
};

const kpiShortLabelMap: Record<string, string> = {
  OTD: 'Delivery',
  QUALITY: 'Quality',
  PRICE: 'Pricing',
  COMMS: 'Response'
};

// ─── TAB 4: PERFORMANCE CHART SERIES (Derived from Scorecard & Rating Band) ──
const rankedScorecardLines = computed(() => {
  const lines = derivedRating.value?.lines ?? [];
  return [...lines].sort((a, b) => b.score - a.score);
});

const kpiChartCategories = computed(() =>
  rankedScorecardLines.value.map((l) => kpiShortLabelMap[l.code] || l.name)
);

const kpiChartWeights = computed(() =>
  rankedScorecardLines.value.map((l) => `${l.name} • ${l.weight}% weight`)
);

const kpiChartSeries = computed(() => {
  if (rankedScorecardLines.value.length === 0) return [];
  return [
    {
      name: 'Score',
      data: rankedScorecardLines.value.map((l) => l.score),
      barColors: rankedScorecardLines.value.map((l) => getScoreBarColor(l.score))
    }
  ];
});

// Derive trend progression chronologically from evaluated SupplierScorecard records
const evaluatedScorecardHistory = computed(() => {
  const s = supplier.value;
  if (!s) return [];
  return supplierScorecardsStore.value
    .filter(
      (sc) =>
        sc.supplier_id === s.code &&
        sc.state === 'active' &&
        sc.scorecard_status_lookup_value_id !== 'draft' &&
        sc.scorecard_status_lookup_value_id !== 'cancelled'
    )
    .slice()
    .sort((a, b) => {
      const cmp = a.evaluation_period_end.localeCompare(b.evaluation_period_end);
      return cmp !== 0 ? cmp : a.id - b.id;
    })
    .map((sc) => ({
      period: formatDisplayDate(sc.evaluation_period_end),
      overall_score: Number(sc.overall_score || 0),
      scorecard_number: sc.scorecard_number
    }));
});

const trendCategories = computed(
  () => evaluatedScorecardHistory.value.map((pt) => pt.period)
);

const trendSeries = computed(() => {
  const hist = evaluatedScorecardHistory.value;
  if (hist.length === 0) return [];
  return [{ name: 'Overall Score', data: hist.map((pt) => pt.overall_score) }];
});

const scoreTrendDelta = computed(() => {
  const hist = evaluatedScorecardHistory.value;
  if (hist.length < 2) return null;
  const diff = Number((hist[hist.length - 1].overall_score - hist[hist.length - 2].overall_score).toFixed(1));
  return {
    diff,
    label: `${diff > 0 ? '+' : ''}${diff.toFixed(1)} pts`,
    color: (diff > 0 ? 'success' : diff < 0 ? 'error' : 'blue') as 'success' | 'error' | 'blue'
  };
});

const formatScoreTick = (v: number) => `${v.toFixed(1)}`;

// ─── TAB 2: RISK — Read-Only Table + QuickCreateModal + 3-Dot Lifecycle Menu ─
const riskTypeOptions = [
  { value: 'financial', label: 'Financial' },
  { value: 'delivery', label: 'Delivery' },
  { value: 'compliance', label: 'Compliance' }
];

const riskLevelOptions = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' }
];

const sourcePoOptions = [
  { value: '', label: 'None (General / Non-PO Risk)' },
  { value: 'PO-2026-0412', label: 'PO-2026-0412 — Q4 Network Supply Order' },
  { value: 'PO-2026-0389', label: 'PO-2026-0389 — Branch Equipment Dispatch' },
  { value: 'PO-2026-0351', label: 'PO-2026-0351 — Annual Maintenance Services' }
];

const isRiskAssessed = computed(() => Boolean(supplier.value?.risk?.assessed_at));

const activeRiskEvents = computed(() =>
  supplier.value?.risk.events.filter((e) => e.status === 'open' || e.status === 'under_review') ?? []
);

const effectivePoCeiling = computed(() => {
  const s = supplier.value;
  if (!s) return { amount: null as number | null, isRiskOverride: false, qualCap: null as number | null };
  const qualCap = s.qualification.maximum_order_value;
  const riskCap = s.risk.restrictions.max_po_amount;
  if (riskCap !== null && riskCap > 0) {
    if (qualCap !== null && qualCap > 0) {
      const effective = Math.min(qualCap, riskCap);
      return { amount: effective, isRiskOverride: riskCap <= qualCap, qualCap };
    }
    return { amount: riskCap, isRiskOverride: true, qualCap };
  }
  return { amount: qualCap, isRiskOverride: false, qualCap };
});

const hasActiveTradingGuardrails = computed(() => {
  const r = supplier.value?.risk;
  if (!r) return false;
  return Boolean(
    r.requires_dual_approval ||
    (r.restrictions.max_po_amount !== null && r.restrictions.max_po_amount > 0) ||
    r.restrictions.note.trim().length > 0
  );
});

const tradingGuardrailBadge = computed(() => {
  const r = supplier.value?.risk;
  if (!r) return 'PO Restriction';
  const hasCap = r.restrictions.max_po_amount !== null && r.restrictions.max_po_amount > 0;
  if (r.requires_dual_approval && hasCap) return 'PO Cap · Dual Approval';
  if (hasCap) return 'Risk PO Cap Override';
  if (r.requires_dual_approval) return 'Dual PO Approval';
  return 'Restriction Note';
});

const tradingGuardrailDescription = computed(() => {
  const s = supplier.value;
  if (!s) return '';
  const parts: string[] = [];
  const cap = s.risk.restrictions.max_po_amount;
  const currency = s.qualification.currency_id || 'ETB';
  if (cap !== null && cap > 0) {
    const qualCap = s.qualification.maximum_order_value;
    if (qualCap !== null && cap < qualCap) {
      parts.push(
        `Single-PO cap lowered to ${formatCurrency(cap, currency)} (below ${formatCurrency(qualCap, currency)} qualification ceiling).`
      );
    } else {
      parts.push(`Risk PO cap set to ${formatCurrency(cap, currency)}.`);
    }
  }
  if (s.risk.restrictions.note.trim()) {
    parts.push(s.risk.restrictions.note.trim());
  } else if (s.risk.requires_dual_approval) {
    parts.push('Every purchase order issued to this supplier requires a second approver.');
  }
  return parts.join(' ');
});

const showRiskProfileModal = ref(false);
const riskProfileForm = reactive({
  risk_level: 'low',
  risk_score: '0',
  next_review_at: '',
  restriction_max_po_amount: '',
  restriction_note: '',
  notes: '',
  requires_dual_approval: false
});

const openRiskProfileModal = () => {
  const s = supplier.value;
  if (!s) return;
  riskProfileForm.risk_level = s.risk.risk_level;
  riskProfileForm.risk_score = String(s.risk.risk_score);
  riskProfileForm.next_review_at = s.risk.next_review_at;
  riskProfileForm.restriction_max_po_amount =
    s.risk.restrictions.max_po_amount !== null ? String(s.risk.restrictions.max_po_amount) : '';
  riskProfileForm.restriction_note = s.risk.restrictions.note || '';
  riskProfileForm.notes = s.risk.notes || '';
  riskProfileForm.requires_dual_approval = s.risk.requires_dual_approval;
  showRiskProfileModal.value = true;
};

const handleUpdateRiskProfile = () => {
  const s = supplier.value;
  if (!s) return;
  const rawCap = riskProfileForm.restriction_max_po_amount.trim();
  let parsedCap: number | null = null;
  if (rawCap !== '') {
    const num = Number(rawCap);
    if (!Number.isFinite(num) || num <= 0) {
      toast.error('Risk PO Cap Override must be a positive number (or left blank for no override).');
      return;
    }
    parsedCap = num;
  }

  const wasAssessed = Boolean(s.risk.assessed_at);
  s.risk.risk_level = riskProfileForm.risk_level as SupplierRiskEventItem['risk_level'];
  s.risk.risk_score = Math.max(0, Math.min(100, Number(riskProfileForm.risk_score) || 0));
  s.risk.next_review_at = riskProfileForm.next_review_at || s.risk.next_review_at;
  s.risk.restrictions = {
    max_po_amount: parsedCap,
    note: riskProfileForm.restriction_note.trim()
  };
  s.risk.notes = riskProfileForm.notes.trim() || undefined;
  s.risk.requires_dual_approval = riskProfileForm.requires_dual_approval;
  s.risk.assessed_by = 'Marta Tadesse';
  s.risk.assessed_at = new Date().toISOString().split('T')[0];
  showRiskProfileModal.value = false;
  toast.success(
    wasAssessed
      ? 'Supplier risk profile reassessed and PO guardrails updated.'
      : 'Initial supplier risk assessment recorded.'
  );
};

const showRiskModal = ref(false);
const editingRiskEventId = ref<number | null>(null);
const riskForm = reactive({
  risk_type: '',
  risk_level: '',
  description: '',
  evidence_note: '',
  mitigation: '',
  review_due_at: '',
  source_purchase_order_id: '',
  document_attachment_id: '',
  reviewed_by: ''
});

const openRiskModal = () => {
  editingRiskEventId.value = null;
  riskForm.risk_type = '';
  riskForm.risk_level = '';
  riskForm.description = '';
  riskForm.evidence_note = '';
  riskForm.mitigation = '';
  riskForm.review_due_at = '';
  riskForm.source_purchase_order_id = '';
  riskForm.document_attachment_id = '';
  riskForm.reviewed_by = '';
  showRiskModal.value = true;
};

const openEditRiskEventModal = (ev: SupplierRiskEventItem) => {
  editingRiskEventId.value = ev.id;
  riskForm.risk_type = ev.risk_type;
  riskForm.risk_level = ev.risk_level;
  riskForm.description = ev.description;
  riskForm.evidence_note = ev.evidence_note || '';
  riskForm.mitigation = ev.mitigation || '';
  riskForm.review_due_at = ev.review_due_at || '';
  riskForm.source_purchase_order_id = ev.source_purchase_order_id || '';
  riskForm.document_attachment_id = ev.document_attachment_id || '';
  riskForm.reviewed_by = ev.reviewed_by || 'Marta Tadesse';
  showRiskModal.value = true;
};

const handleAddRiskEvent = () => {
  const s = supplier.value;
  if (!s) return;
  if (!riskForm.risk_type || !riskForm.risk_level || !riskForm.description.trim()) {
    toast.error('Please fill Risk Type, Severity, and Incident Summary.');
    return;
  }
  const today = new Date().toISOString().split('T')[0];

  if (editingRiskEventId.value !== null) {
    const existing = s.risk.events.find((e) => e.id === editingRiskEventId.value);
    if (existing) {
      existing.risk_type = riskForm.risk_type as SupplierRiskEventItem['risk_type'];
      existing.risk_level = riskForm.risk_level as SupplierRiskEventItem['risk_level'];
      existing.description = riskForm.description.trim();
      existing.evidence_note = riskForm.evidence_note.trim() || existing.evidence_note;
      existing.mitigation = riskForm.mitigation.trim() || existing.mitigation;
      existing.review_due_at = riskForm.review_due_at || null;
      existing.source_purchase_order_id = riskForm.source_purchase_order_id.trim() || null;
      existing.document_attachment_id = riskForm.document_attachment_id.trim() || null;
      existing.reviewed_by = 'Marta Tadesse';
    }
    showRiskModal.value = false;
    editingRiskEventId.value = null;
    toast.success('Risk event mitigation and evidence updated.');
    return;
  }

  s.risk.events.unshift({
    id: Date.now(),
    supplier_risk_profile_id: s.id,
    risk_type: riskForm.risk_type as SupplierRiskEventItem['risk_type'],
    risk_level: riskForm.risk_level as SupplierRiskEventItem['risk_level'],
    description: riskForm.description.trim(),
    evidence_note: riskForm.evidence_note.trim(),
    mitigation: riskForm.mitigation.trim(),
    raised_at: today,
    review_due_at: riskForm.review_due_at || null,
    closed_at: null,
    source_purchase_order_id: riskForm.source_purchase_order_id.trim() || null,
    document_attachment_id: riskForm.document_attachment_id.trim() || null,
    reviewed_by: null,
    status: 'open',
    supplier_risk_event_status_lookup_value_id: 'open'
  });

  if (!s.risk.assessed_at) {
    s.risk.assessed_at = today;
    s.risk.assessed_by = 'System (Auto-initialized)';
  }

  showRiskModal.value = false;
  toast.success('Risk event logged (status: Open). Reassess the risk profile if PO controls should change.');
};

// ─── Risk Event Review & Decision Modal (#7) ─────────────────────────────────
const showRiskReviewModal = ref(false);
const reviewingRiskEvent = ref<SupplierRiskEventItem | null>(null);
const riskReviewForm = reactive({
  reviewed_by: '',
  status: 'under_review' as 'open' | 'under_review' | 'mitigated' | 'accepted' | 'closed',
  mitigation: '',
  update_profile: false,
  profile_risk_level: 'medium' as 'low' | 'medium' | 'high' | 'critical',
  profile_requires_dual_approval: false
});

const riskEventDecisionStatusOptions = [
  { value: 'under_review', label: 'Under Review' },
  { value: 'mitigated', label: 'Mitigated (Action Verified)' },
  { value: 'accepted', label: 'Accept Residual Risk' },
  { value: 'closed', label: 'Close' }
];

const riskLevelSelectOptions = [
  { value: 'low', label: 'Low Risk' },
  { value: 'medium', label: 'Medium Risk' },
  { value: 'high', label: 'High Risk' },
  { value: 'critical', label: 'Critical Risk' }
];

const openRiskReviewModal = (ev: SupplierRiskEventItem) => {
  reviewingRiskEvent.value = ev;
  riskReviewForm.reviewed_by = ev.reviewed_by || '';
  riskReviewForm.status = ev.status === 'open' ? 'under_review' : ev.status;
  riskReviewForm.mitigation = ev.mitigation || '';
  riskReviewForm.update_profile = false;
  riskReviewForm.profile_risk_level = supplier.value?.risk.risk_level ?? 'medium';
  riskReviewForm.profile_requires_dual_approval = supplier.value?.risk.requires_dual_approval ?? false;
  showRiskReviewModal.value = true;
};

const handleSaveRiskReview = () => {
  const ev = reviewingRiskEvent.value;
  const s = supplier.value;
  if (!ev || !s) return;
  if (!riskReviewForm.reviewed_by.trim()) {
    toast.error('Reviewed By is required.');
    return;
  }
  const today = new Date().toISOString().split('T')[0];
  ev.reviewed_by = riskReviewForm.reviewed_by.trim();
  ev.status = riskReviewForm.status;
  ev.supplier_risk_event_status_lookup_value_id = riskReviewForm.status;
  ev.mitigation = riskReviewForm.mitigation.trim() || ev.mitigation;
  if (riskReviewForm.status === 'closed') {
    ev.closed_at = today;
  }

  if (riskReviewForm.update_profile) {
    s.risk.risk_level = riskReviewForm.profile_risk_level;
    s.risk.requires_dual_approval = riskReviewForm.profile_requires_dual_approval;
    s.risk.assessed_by = ev.reviewed_by;
    s.risk.assessed_at = today;
  }

  showRiskReviewModal.value = false;
  toast.success(
    riskReviewForm.update_profile
      ? `Risk event marked ${formatAppType(ev.status)} and Supplier Risk Profile updated.`
      : `Risk event decision saved (${formatAppType(ev.status)}).`
  );
};

const getRiskEventActions = (ev: SupplierRiskEventItem): DropdownMenuItem[] => [
  {
    key: 'review_decide',
    label: 'Review & Decide',
    icon: ShieldCheck,
    onClick: () => openRiskReviewModal(ev)
  },
  {
    key: 'edit_mitigation',
    label: 'Update Mitigation',
    icon: Edit2,
    disabled: ev.status === 'closed',
    onClick: () => openEditRiskEventModal(ev)
  },
  {
    key: 'under_review',
    label: 'Under Review',
    icon: Eye,
    disabled: ev.status === 'under_review' || ev.status === 'closed',
    onClick: () => {
      ev.status = 'under_review';
      ev.supplier_risk_event_status_lookup_value_id = 'under_review';
      ev.reviewed_by = 'Marta Tadesse';
      toast.info('Risk event moved to Under Review.');
    }
  },
  {
    key: 'mitigated',
    label: 'Mitigated',
    icon: Check,
    disabled: ev.status === 'mitigated' || ev.status === 'closed',
    onClick: () => {
      ev.status = 'mitigated';
      ev.supplier_risk_event_status_lookup_value_id = 'mitigated';
      ev.reviewed_by = 'Marta Tadesse';
      toast.info('Risk event marked as mitigated.');
    }
  },
  {
    key: 'accepted',
    label: 'Accept Residual Risk',
    icon: ShieldCheck,
    disabled: ev.status === 'accepted' || ev.status === 'closed',
    onClick: () => {
      ev.status = 'accepted';
      ev.supplier_risk_event_status_lookup_value_id = 'accepted';
      ev.reviewed_by = 'Marta Tadesse';
      toast.info('Residual risk formally accepted.');
    }
  },
  {
    key: 'close',
    label: 'Close',
    icon: CheckCircle2,
    disabled: ev.status === 'closed',
    onClick: () => {
      ev.status = 'closed';
      ev.supplier_risk_event_status_lookup_value_id = 'closed';
      ev.closed_at = new Date().toISOString().split('T')[0];
      ev.reviewed_by = 'Marta Tadesse';
      toast.success('Risk event closed. Reassess risk profile if standing can be lowered.');
    }
  }
];

// ─── TAB 2: QUALIFICATION & LIFECYCLE (Update Supplier Route + Activity Log) ─
type SupplierDetailChangeReq = (typeof suppliersStore.value)[number]['change_requests'][number];

const openUpdateSupplier = () => {
  if (!supplier.value) return;
  router.push(`/procurement/suppliers/${supplier.value.id}/update`);
};

const pendingChangeRequests = computed(() => getPendingChangeRequests(supplier.value));

const previewChangeReq = ref<SupplierDetailChangeReq | null>(null);

const applyChangeRequest = (req: SupplierDetailChangeReq) => {
  const s = supplier.value;
  if (!s) return;
  const result = approveChangeRequest(s, req, 'Procurement Officer');
  if (result.error) toast.error(`${req.request_number} cannot be applied: ${result.error}.`);
  else if (result.scheduled) toast.success(`${req.request_number} approved. It takes effect on ${formatDisplayDate(req.effective_from!)}.`);
  else toast.success(`${req.request_number} approved and applied to supplier master.`);
};

const rejectTarget = ref<SupplierDetailChangeReq | null>(null);
const rejectReason = ref('');
const rejectReasonError = ref('');

const rejectChangeRequest = (req: SupplierDetailChangeReq) => {
  rejectTarget.value = req;
  rejectReason.value = '';
  rejectReasonError.value = '';
};

const confirmRejectChangeRequest = () => {
  const req = rejectTarget.value;
  if (!req || req.status !== 'submitted') return;
  if (!rejectReason.value.trim()) {
    rejectReasonError.value = 'A reason is required to reject a change request.';
    return;
  }
  req.status = 'rejected';
  req.supplier_change_status_lookup_value_id = 'rejected';
  req.decided_by = 'Procurement Officer';
  req.decided_at = new Date().toISOString().split('T')[0];
  req.decision_note = rejectReason.value.trim();
  rejectTarget.value = null;
  toast.warning(`${req.request_number} rejected — existing master values preserved.`);
};

watch(supplier, (s) => s && applyDueChangeRequests(s), { immediate: true });

const setPendingDocReview = (docId: number, result: 'compliant' | 'non_compliant' | 'waived') => {
  const pq = supplier.value?.pending_qualification;
  if (!pq) return;
  const doc = pq.documents.find((d) => d.id === docId);
  if (!doc) return;
  const today = new Date().toISOString().split('T')[0];
  doc.review_result = result;
  doc.verified_by = 'Marta Tadesse';
  doc.verified_at = today;
};

const pendingMandatoryBlocking = computed(() => {
  const pq = supplier.value?.pending_qualification;
  if (!pq) return false;
  return pq.documents.some((d) => d.is_mandatory && d.review_result !== 'compliant' && d.review_result !== 'waived');
});

const approvePendingQualification = () => {
  const s = supplier.value;
  const pq = s?.pending_qualification;
  if (!s || !pq) return;
  if (pendingMandatoryBlocking.value) {
    toast.error('Every mandatory compliance document must be marked Compliant or Waived before approving.');
    return;
  }
  const today = new Date().toISOString().split('T')[0];
  s.qualification = {
    qualification_number: pq.qualification_number,
    application_type: pq.application_type,
    application_type_lookup_value_id: pq.application_type,
    channel: 'internal',
    channel_lookup_value_id: 'internal',
    qualified_from: pq.qualified_from,
    qualified_to: pq.qualified_to,
    maximum_order_value: pq.maximum_order_value,
    currency_id: pq.currency_id,
    review_notes: 'Compliance checklist verified during renewal review.',
    decision_notes: `Qualification ${pq.qualification_number} approved and activated.`,
    status: 'approved',
    qualification_status_lookup_value_id: 'approved',
    decided_by: 'Marta Tadesse',
    decided_at: today
  };
  if (pq.documents.length > 0) {
    s.documents = pq.documents.map((d) => ({ ...d }));
  }
  if (pq.kpi_group_id) {
    setSupplierKpiGroup(s.code, pq.kpi_group_id);
  }
  s.status_logs.unshift({
    id: Date.now(),
    scope: 'Qualification Renewal',
    from_status: 'submitted',
    to_status: 'approved',
    effective_from: pq.qualified_from,
    effective_to: pq.qualified_to,
    changed_at: today,
    changed_by: 'Marta Tadesse',
    reason: `Approved renewal ${pq.qualification_number} (${pq.qualified_from} → ${pq.qualified_to}).`
  });
  s.pending_qualification = null;
  toast.success(`${pq.qualification_number} approved and active on supplier profile.`);
};

const rejectPendingQualification = () => {
  const s = supplier.value;
  const pq = s?.pending_qualification;
  if (!s || !pq) return;
  const today = new Date().toISOString().split('T')[0];
  s.status_logs.unshift({
    id: Date.now(),
    scope: 'Qualification Renewal',
    from_status: pq.status,
    to_status: 'rejected',
    effective_from: today,
    effective_to: null,
    changed_at: today,
    changed_by: 'Marta Tadesse',
    reason: `Rejected renewal ${pq.qualification_number}; existing approved qualification remains in force.`
  });
  s.pending_qualification = null;
  toast.warning(`Renewal ${pq.qualification_number} rejected — existing qualification preserved.`);
};

type LifecycleLogFilter = 'all' | 'status' | 'changes' | 'qualification';
const lifecycleLogFilter = ref<LifecycleLogFilter>('all');

interface LifecycleActivityEntry {
  id: string;
  category: 'status' | 'changes' | 'qualification';
  actor: string;
  action: string;
  timestamp: string;
  sortDate: string;
  changeReq?: SupplierDetailChangeReq;
}

const lifecycleActivityLogs = computed<LifecycleActivityEntry[]>(() => {
  const s = supplier.value;
  if (!s) return [];
  const entries: LifecycleActivityEntry[] = [];

  for (const lg of s.status_logs) {
    entries.push({
      id: `status-${lg.id}`,
      category: 'status',
      actor: lg.changed_by || 'Procurement Officer',
      action: `changed ${lg.scope} eligibility from ${formatAppType(lg.from_status)} to ${formatAppType(lg.to_status)} — ${lg.reason}`,
      timestamp: formatDisplayDate(lg.changed_at || lg.effective_from),
      sortDate: lg.changed_at || lg.effective_from
    });
  }

  for (const cr of s.change_requests) {
    const statusLabel = formatAppType(cr.supplier_change_status_lookup_value_id ?? cr.status).toLowerCase();
    const dateVal = cr.applied_at || cr.decided_at || cr.effective_from || s.qualification.decided_at;
    entries.push({
      id: `cr-${cr.id}`,
      category: 'changes',
      actor: cr.channel === 'supplier_portal' ? s.contact_person : 'Procurement Officer',
      action: `${statusLabel} ${cr.request_number} (${formatAppType(cr.scope)} update) — ${cr.reason}${cr.decision_note ? ` Rejection reason: ${cr.decision_note}` : ''}`,
      timestamp: formatDisplayDate(dateVal),
      sortDate: dateVal,
      changeReq: cr
    });
  }

  entries.push({
    id: `qual-${s.qualification.qualification_number}`,
    category: 'qualification',
    actor: s.qualification.decided_by || 'Procurement Officer',
    action: `${formatAppType(s.qualification.qualification_status_lookup_value_id ?? s.qualification.status).toLowerCase()} ${formatAppType(s.qualification.application_type)} qualification ${s.qualification.qualification_number} (${formatDisplayDate(s.qualification.qualified_from)} → ${formatDisplayDate(s.qualification.qualified_to)}).`,
    timestamp: formatDisplayDate(s.qualification.decided_at),
    sortDate: s.qualification.decided_at
  });

  return entries.sort((a, b) => (b.sortDate || '').localeCompare(a.sortDate || ''));
});

const visibleLifecycleLogs = computed(() => {
  if (lifecycleLogFilter.value === 'all') return lifecycleActivityLogs.value;
  return lifecycleActivityLogs.value.filter((e) => e.category === lifecycleLogFilter.value);
});

const lifecycleLogFilterMenu = computed<DropdownMenuItem[]>(() => [
  { key: 'all', label: 'All Activity', onClick: () => { lifecycleLogFilter.value = 'all'; } },
  { key: 'status', label: 'Eligibility & Status', onClick: () => { lifecycleLogFilter.value = 'status'; } },
  { key: 'changes', label: 'Change Requests', onClick: () => { lifecycleLogFilter.value = 'changes'; } },
  { key: 'qualification', label: 'Qualification Events', onClick: () => { lifecycleLogFilter.value = 'qualification'; } }
]);

const lifecycleLogMoreMenu = computed<DropdownMenuItem[]>(() => [
  {
    key: 'copy',
    label: 'Copy Activity Summary',
    icon: Copy,
    onClick: () => {
      const text = visibleLifecycleLogs.value.map((e) => `${e.timestamp} — ${e.actor} ${e.action}`).join('\n');
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
      toast.success('Activity log copied to clipboard.');
    }
  },
  {
    key: 'reset',
    label: 'Reset Filter',
    icon: RotateCcw,
    onClick: () => {
      lifecycleLogFilter.value = 'all';
    }
  }
]);

// ─── TAB 3: PRICE LISTS — QuickCreateModal [DIST] + DynamicSubTable [LINE] ──
const showPriceListModal = ref(false);
const priceListForm = reactive({
  name: '',
  source: 'catalogue',
  procurement_contract_id: '',
  currency_id: 'ETB',
  valid_from: '',
  valid_to: '',
  includes_tax: false,
  includes_delivery: true
});

const priceListSourceOptions = [
  { value: 'catalogue', label: 'Supplier Catalogue' },
  { value: 'contract', label: 'Contract Rate Sheet' },
  { value: 'quotation', label: 'Quotation Reference' },
  { value: 'negotiated', label: 'Negotiated Rate' }
];

const currencyOptions = [
  { value: 'ETB', label: 'ETB' },
  { value: 'USD', label: 'USD' },
  { value: 'EUR', label: 'EUR' }
];

const openPriceListModal = () => {
  priceListForm.name = '';
  priceListForm.source = 'catalogue';
  priceListForm.procurement_contract_id = '';
  priceListForm.currency_id = 'ETB';
  priceListForm.valid_from = new Date().toISOString().split('T')[0];
  priceListForm.valid_to = '';
  priceListForm.includes_tax = false;
  priceListForm.includes_delivery = true;
  showPriceListModal.value = true;
};

const handleAddPriceList = () => {
  const s = supplier.value;
  if (!s) return;
  if (!priceListForm.name.trim() || !priceListForm.valid_from) {
    toast.error('Please enter a Price List Name and Valid From date.');
    return;
  }
  const code = `SPL-${s.id}-${s.price_lists.length + 1}`;
  s.price_lists.unshift({
    id: Date.now(),
    code,
    name: priceListForm.name.trim(),
    source: priceListForm.source as 'catalogue' | 'contract' | 'quotation' | 'negotiated',
    procurement_contract_id: priceListForm.procurement_contract_id.trim() || null,
    valid_from: priceListForm.valid_from,
    valid_to: priceListForm.valid_to || null,
    currency_id: priceListForm.currency_id,
    includes_tax: priceListForm.includes_tax,
    includes_delivery: priceListForm.includes_delivery,
    status: 'active',
    price_list_status_lookup_value_id: 'active',
    items: []
  });

  showPriceListModal.value = false;
  toast.success(`Price list ${code} created. Add itemized rates directly in the table below.`);
};

const priceListItemColumns: DynamicTableColumn[] = [
  {
    key: 'product_name',
    label: 'Item / Service Name',
    type: 'text',
    subtitleKey: 'supplier_item_code',
    minWidth: '220px',
    placeholder: ''
  },
  {
    key: 'unit_price',
    label: 'Unit Price',
    type: 'number',
    width: '130px',
    placeholder: ''
  },
  {
    key: 'measurement_id',
    label: 'UOM',
    type: 'text',
    width: '100px',
    placeholder: ''
  },
  {
    key: 'lead_time_days',
    label: 'Lead Days',
    type: 'number',
    width: '110px',
    placeholder: ''
  },
  {
    key: 'is_available',
    label: 'Available',
    type: 'checkbox',
    width: '120px'
  }
];

const createPriceListItemRow = (existingCount: number): SupplierPriceListItemRow => ({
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
  supplier_price_list_id: supplier.value?.price_lists[0]?.id,
  is_available: true
});

const handleSelectPriceListProduct = (row: SupplierPriceListItemRow, productId: string) => {
  row.product_id = productId || null;
  if (!productId) return;
  const opt = supplierCatalogProductOptions.find((o) => o.value === productId);
  if (opt) {
    const labelName = opt.label.includes(' — ') ? opt.label.split(' — ')[1] : opt.label;
    row.product_name = labelName;
    if (!row.measurement_id || row.measurement_id === 'unit') {
      row.measurement_id = opt.defaultUom;
    }
  }
};

// ─── TAB 1: PERFORMANCE — Assigned KPI Group + Route to Scorecard & Improvement Action Create Pages ──
const assignedKpiGroup = computed(() =>
  supplier.value ? getSupplierAssignedKpiGroup(supplier.value.code) : undefined
);

const assignedKpiGroupLines = computed(() =>
  assignedKpiGroup.value ? getKpiGroupLines(assignedKpiGroup.value.id) : []
);

const kpiGroupOptions = computed(() =>
  supplierKpiGroupsStore.value
    .filter((g) => g.state === 'active')
    .map((g) => ({
      value: String(g.id),
      label: `${g.name} (${g.code})${g.is_default ? ' — Default' : ''}`
    }))
);

const handleChangeSupplierKpiGroup = (groupIdVal: string | number | null) => {
  if (!supplier.value || !groupIdVal) return;
  const groupId = Number(groupIdVal);
  setSupplierKpiGroup(supplier.value.code, groupId);
  const nextGroup = supplierKpiGroupsStore.value.find((g) => g.id === groupId);
  toast.success(
    `Assigned "${nextGroup?.name ?? 'KPI Group'}" to ${supplier.value.legal_name}. Future scorecards will load its 100% KPI set automatically.`
  );
};

const openCreateScorecard = () => {
  if (!supplier.value) return;
  router.push({
    path: '/procurement/scorecards/create',
    query: { supplierId: supplier.value.code }
  });
};

const showImprovementDrawer = ref(false);

const openCreateImprovementAction = () => {
  if (!supplier.value) return;
  showImprovementDrawer.value = true;
};

const displayedImprovementActions = computed(() => {
  const s = supplier.value;
  if (!s) return [];
  const storeRows = supplierImprovementActionsStore.value.filter(
    (a) => a.supplier_id === s.code && a.state === 'active'
  );
  const byCode = new Map<string, { id: number; code: string; title: string; action_type: string; target_date: string; status: ImprovementActionStatus }>();
  for (const r of storeRows) {
    byCode.set(r.code, {
      id: r.id,
      code: r.code,
      title: r.title,
      action_type: r.action_type_lookup_value_id,
      target_date: r.target_date,
      status: r.improvement_action_status_lookup_value_id
    });
  }
  for (const legacy of s.improvement_actions) {
    if (!byCode.has(legacy.code)) {
      byCode.set(legacy.code, {
        id: legacy.id,
        code: legacy.code,
        title: legacy.title,
        action_type: legacy.action_type,
        target_date: legacy.target_date,
        status: legacy.status as ImprovementActionStatus
      });
    }
  }
  return Array.from(byCode.values());
});

const handleImprovementActionCreated = (record: SupplierImprovementActionRecord) => {
  if (!supplier.value) return;
  const mappedType: SupplierImprovementActionItem['action_type'] =
    record.action_type_lookup_value_id === 'preventive' ||
    record.action_type_lookup_value_id === 'warning'
      ? record.action_type_lookup_value_id
      : 'corrective';
  if (!supplier.value.improvement_actions.some((a) => a.code === record.code)) {
    supplier.value.improvement_actions.unshift({
      id: record.id,
      code: record.code,
      title: record.title,
      action_type: mappedType,
      target_date: record.target_date,
      status: 'open'
    });
  }
};

const findStoredImprovementActionId = (act: { id: number; code: string }): number | null => {
  const match = supplierImprovementActionsStore.value.find(
    (r) => r.id === act.id || r.code === act.code
  );
  return match ? match.id : null;
};

const getImprovementActionsMenu = (act: { id: number; code: string; status: ImprovementActionStatus }): DropdownMenuItem[] => {
  const storedId = findStoredImprovementActionId(act);
  const storedRecord = supplierImprovementActionsStore.value.find((r) => r.code === act.code);
  return [
    ...(storedId !== null
      ? [
          {
            key: 'open',
            label: `Open ${act.code}`,
            icon: ExternalLink,
            onClick: () => router.push(`/procurement/improvement-actions/${storedId}`)
          }
        ]
      : []),
    {
      key: 'in_progress',
      label: 'Mark In Progress',
      icon: Check,
      disabled: act.status === 'in_progress' || act.status === 'verified' || act.status === 'cancelled',
      onClick: () => {
        if (storedRecord) storedRecord.improvement_action_status_lookup_value_id = 'in_progress';
        toast.info(`${act.code} marked in progress.`);
      }
    },
    {
      key: 'verified',
      label: 'Verify Completion',
      icon: CheckCircle2,
      disabled: act.status === 'verified' || act.status === 'cancelled',
      onClick: () => {
        if (storedRecord) {
          storedRecord.improvement_action_status_lookup_value_id = 'verified';
          storedRecord.verified_at = new Date().toISOString().split('T')[0];
        }
        toast.success(`${act.code} verified.`);
      }
    }
  ];
};
</script>

<template>
  <div class="supplier-detail-page">
    <!-- Transparent Canvas Breadcrumb (Zero Back Buttons, Zero Floating Header Buttons) -->
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
      <template v-if="supplier" #badge>
        <BaseBadge size="sm" :color="getEligibilityBadgeColor(supplier.eligibility_status)">
          {{ getEligibilityLabel(supplier.eligibility_status) }}
        </BaseBadge>
      </template>
    </AppBreadcrumb>

    <div v-if="!supplier" class="detail-card empty-card">
      <p class="empty-title">Supplier not found</p>
      <p class="empty-sub">The requested supplier does not exist in the current store.</p>
    </div>

    <template v-else>
      <!-- CARD 1: MINIMALIST HERO IDENTITY CARD (Inspired by Figma 10803:71313) -->
      <div class="detail-card hero-card-wrap">
        <div class="hero-card">
          <div class="hero-left">
            <BaseAvatar
              :src="supplier.logo_url"
              :name="supplier.legal_name"
              size="profile-md"
              status="company"
              :placeholder="!supplier.logo_url"
            />
            <div class="hero-identity">
              <div class="hero-title-row">
                <h1 class="hero-title">{{ supplier.legal_name }}</h1>
                <BaseBadge size="sm" :color="getRiskBadgeColor(supplier.risk.risk_level)">
                  {{ getRiskLabel(supplier.risk.risk_level) }}
                </BaseBadge>
              </div>
              <span class="hero-meta">
                {{ supplier.code }} • {{ supplier.origin === 'local' ? 'Local' : 'Foreign' }} • {{ supplier.business_type }}
              </span>
              <div class="hero-rating-inline">
                <div
                  :title="derivedRating ? `${derivedRating.overall_score.toFixed(1)} / 100 (${derivedRating.gradeLabel}) — derived from ${derivedRating.scorecard_number}` : 'Derived from evaluated Supplier Scorecards'"
                >
                  <StarRating
                    :model-value="starRatingValue"
                    :size="18"
                    :interactive="false"
                    :allow-half="true"
                    :aria-label="derivedRating ? `${supplier.legal_name} rating ${derivedRating.overall_score.toFixed(1)} out of 100` : `${supplier.legal_name} not rated yet`"
                  />
                </div>
                <template v-if="derivedRating">
                  <span class="hero-score-val">{{ Math.round(derivedRating.overall_score) }}</span>
                  <span class="hero-score-rest">/ 100</span>
                  <BaseBadge :color="getScorecardGradeColor(derivedRating.grade)" size="sm">
                    {{ derivedRating.gradeLabel }}
                  </BaseBadge>
                </template>
                <span v-else class="hero-score-rest">Not rated yet</span>
              </div>
            </div>
          </div>

          <!-- Right Company Credentials Stack (At-a-glance legal & headquarters info) -->
          <div class="hero-contacts">
            <span class="contact-item">
              <Hash :size="15" class="contact-icon" />
              <span>TIN {{ supplier.tin }}</span>
            </span>
            <span class="contact-item">
              <FileText :size="15" class="contact-icon" />
              <span>{{ supplier.vat_registration_number || 'Not VAT Registered' }}</span>
            </span>
            <span class="contact-item">
              <MapPin :size="15" class="contact-icon" />
              <span>{{ supplier.address }}</span>
            </span>
          </div>
        </div>
      </div>

      <!-- PRIMARY OPERATIONAL TABS (Directly on main #FAFAFA canvas — zero wrapper card) -->
      <div class="detail-tabs-row">
        <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" />
      </div>

      <!-- ═════════ TAB 5: SUPPLIER INFO (Static Commercial Standing, Bank & Contact Details) ═════════ -->
      <div v-if="activeTab === 'info'" class="overview-grid-2">
        <div class="detail-card section-card">
          <h3 class="section-title">Commercial Standing</h3>
          <div class="field-grid-3">
            <div class="field-cell">
              <span class="field-label">Approved Categories</span>
              <span class="field-value">{{ activeCategoriesSummary }}</span>
            </div>
            <div class="field-cell">
              <span class="field-label">Max Order Cap</span>
              <span class="field-value">
                <MoneyValue :value="supplier.qualification.maximum_order_value !== null ? formatCurrency(supplier.qualification.maximum_order_value, supplier.qualification.currency_id) : 'No Cap'" />
              </span>
            </div>
            <div class="field-cell">
              <span class="field-label">Qualified Until</span>
              <span class="field-value">{{ formatDisplayDate(supplier.qualification.qualified_to) }}</span>
            </div>
          </div>
          <div class="field-grid-3">
            <div class="field-cell">
              <span class="field-label">Qualification Ref</span>
              <span class="field-value">{{ supplier.qualification.qualification_number }}</span>
            </div>
            <div class="field-cell">
              <span class="field-label">Price Lists</span>
              <span class="field-value">{{ supplier.price_lists.length }} Active</span>
            </div>
            <div class="field-cell">
              <span class="field-label">Purchase Orders</span>
              <span class="field-value">{{ supplier.linked_counts.purchase_orders }} POs</span>
            </div>
          </div>
          <div class="bank-pill-block">
            <span class="field-label">Settlement Bank Account</span>
            <div class="bank-pill-box">
              <span class="bank-pill-name">{{ parsedBank.bankName }}</span>
              <div v-if="parsedBank.maskedAccount" class="bank-pill-account">
                <span class="bank-pill-mask">
                  {{ showBankAccount ? parsedBank.fullAccount : parsedBank.maskedAccount }}
                </span>
                <button
                  type="button"
                  class="btn-reveal-bank"
                  :title="showBankAccount ? 'Hide bank account number' : 'Show bank account number'"
                  :aria-label="showBankAccount ? 'Hide bank account number' : 'Show bank account number'"
                  @click="showBankAccount = !showBankAccount"
                >
                  <EyeOff v-if="showBankAccount" :size="16" />
                  <Eye v-else :size="16" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="detail-card section-card">
          <h3 class="section-title">Risk &amp; Performance Standing</h3>
          <div class="field-grid-3">
            <div class="field-cell">
              <span class="field-label">Risk Level</span>
              <div>
                <BaseBadge size="sm" :color="getRiskBadgeColor(supplier.risk.risk_level)">
                  {{ getRiskLabel(supplier.risk.risk_level) }} ({{ supplier.risk.risk_score }})
                </BaseBadge>
              </div>
            </div>
            <div class="field-cell">
              <span class="field-label">Spend Concentration</span>
              <span class="field-value">{{ supplier.risk.concentration_percent }}%</span>
            </div>
            <div class="field-cell">
              <span class="field-label">Dual PO Approval</span>
              <span class="field-value">{{ supplier.risk.requires_dual_approval ? 'Required' : 'Not Required' }}</span>
            </div>
          </div>
          <div class="field-grid-3">
            <div class="field-cell">
              <span class="field-label">Next Risk Review</span>
              <span class="field-value">{{ formatDisplayDate(supplier.risk.next_review_at) }}</span>
            </div>
            <div class="field-cell">
              <span class="field-label">Latest Scorecard</span>
              <span class="field-value">
                {{ supplier.scorecard ? `${supplier.scorecard.overall_score.toFixed(1)} / 100` : 'Not rated yet' }}
              </span>
            </div>
            <div class="field-cell">
              <span class="field-label">Open Risks</span>
              <span class="field-value">
                {{ supplier.risk.events.filter((e) => e.status === 'open').length }} Open
              </span>
            </div>
          </div>
          <div class="section-inline-divider"></div>
          <div class="field-grid-3">
            <div class="field-cell">
              <span class="field-label">Primary Contact</span>
              <span class="field-value">{{ supplier.contact_person }}</span>
            </div>
            <div class="field-cell">
              <span class="field-label">Official Email</span>
              <a :href="`mailto:${supplier.email}`" class="field-value field-value--link">{{ supplier.email }}</a>
            </div>
            <div class="field-cell">
              <span class="field-label">Phone</span>
              <span class="field-value">{{ supplier.phone }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- ═════════ TAB 2: QUALIFICATION & LIFECYCLE (Clean Standing + Update Supplier + Canonical Activity Log) ═════════ -->
      <div v-else-if="activeTab === 'governance'" class="tab-stack">
        <!-- 1. SupplierQualification Card (Single clean Update Supplier action) -->
        <div class="detail-card section-card">
          <div class="section-header-row">
            <div>
              <h3 class="section-title">Supplier Qualification ({{ supplier.qualification.qualification_number }})</h3>
              <p class="section-subtitle">
                {{ formatAppType(supplier.qualification.application_type_lookup_value_id ?? supplier.qualification.application_type) }} ·
                Channel: {{ formatAppType(supplier.qualification.channel_lookup_value_id ?? supplier.qualification.channel) }} ·
                Decided by {{ supplier.qualification.decided_by }} on {{ formatDisplayDate(supplier.qualification.decided_at) }}
              </p>
            </div>
            <AppButton variant="secondary-gray" size="md" @click="openUpdateSupplier">
              <template #icon-left><Edit2 :size="14" /></template>
              Update Supplier
            </AppButton>
          </div>

          <div class="field-grid-3">
            <div class="field-cell">
              <span class="field-label">Qualification Status</span>
              <div>
                <BaseBadge size="sm" :color="supplier.qualification.status === 'approved' ? 'success' : 'warning'">
                  {{ formatAppType(supplier.qualification.qualification_status_lookup_value_id ?? supplier.qualification.status) }}
                </BaseBadge>
              </div>
            </div>
            <div class="field-cell">
              <span class="field-label">Qualified Window</span>
              <span class="field-value">{{ formatDisplayDate(supplier.qualification.qualified_from) }} → {{ formatDisplayDate(supplier.qualification.qualified_to) }}</span>
            </div>
            <div class="field-cell">
              <span class="field-label">Maximum Order Value</span>
              <span class="field-value">
                <MoneyValue :value="supplier.qualification.maximum_order_value !== null ? formatCurrency(supplier.qualification.maximum_order_value, supplier.qualification.currency_id) : 'No Cap'" />
              </span>
            </div>
          </div>
          <div class="field-grid-2-gov">
            <div class="field-cell">
              <span class="field-label">Review Notes</span>
              <span class="field-value">{{ supplier.qualification.review_notes || 'All statutory documents and trade capacity verified.' }}</span>
            </div>
            <div class="field-cell">
              <span class="field-label">Decision Notes</span>
              <span class="field-value">{{ supplier.qualification.decision_notes || 'Approved for active procurement eligibility.' }}</span>
            </div>
          </div>
        </div>

        <!-- 1B. Pending Qualification Renewal Review (Active approved qualification stays live until approved) -->
        <div v-if="supplier.pending_qualification" class="detail-card section-card">
          <div class="cr-header-row">
            <div>
              <h3 class="section-title">
                Pending Qualification {{ formatAppType(supplier.pending_qualification.application_type) }} ({{ supplier.pending_qualification.qualification_number }})
              </h3>
              <p class="section-subtitle">
                Submitted {{ formatDisplayDate(supplier.pending_qualification.submitted_at) }} by {{ supplier.pending_qualification.submitted_by }} · Current approved qualification stays live until approved.
              </p>
            </div>
            <div class="cr-actions-row">
              <BaseBadge size="sm" color="warning">Submitted</BaseBadge>
              <AppButton variant="primary" size="md" :disabled="pendingMandatoryBlocking" @click="approvePendingQualification">
                <Check :size="14" />
                Approve Renewal
              </AppButton>
              <AppButton variant="secondary-gray" size="md" @click="rejectPendingQualification">
                <X :size="14" />
                Reject
              </AppButton>
            </div>
          </div>

          <BaseAlert
            v-if="pendingMandatoryBlocking"
            type="subtle"
            status="warning"
            title="Mandatory Compliance Gate"
            description="Every mandatory qualification document below must be reviewed as Compliant or Waived before approving this renewal."
          />

          <div class="comparison-grid-2">
            <div class="comparison-card comparison-card--current">
              <span class="comparison-label">Current Approved Qualification</span>
              <div class="comparison-row">
                <span class="comp-key">Window</span>
                <span class="comp-val">{{ formatDisplayDate(supplier.qualification.qualified_from) }} → {{ formatDisplayDate(supplier.qualification.qualified_to) }}</span>
              </div>
              <div class="comparison-row">
                <span class="comp-key">Order Cap</span>
                <span class="comp-val">{{ supplier.qualification.maximum_order_value !== null ? formatCurrency(supplier.qualification.maximum_order_value, supplier.qualification.currency_id) : 'No Cap' }}</span>
              </div>
            </div>
            <div class="comparison-card comparison-card--proposed">
              <span class="comparison-label comparison-label--proposed">Proposed Renewal</span>
              <div class="comparison-row">
                <span class="comp-key">Window</span>
                <span class="comp-val comp-val--proposed">{{ formatDisplayDate(supplier.pending_qualification.qualified_from) }} → {{ formatDisplayDate(supplier.pending_qualification.qualified_to) }}</span>
              </div>
              <div class="comparison-row">
                <span class="comp-key">Order Cap</span>
                <span class="comp-val comp-val--proposed">{{ supplier.pending_qualification.maximum_order_value !== null ? formatCurrency(supplier.pending_qualification.maximum_order_value, supplier.pending_qualification.currency_id) : 'No Cap' }}</span>
              </div>
            </div>
          </div>

          <div v-if="supplier.pending_qualification.documents.length > 0" class="erp-table-wrap">
            <div class="table-scroll-x">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th class="th-lead">Submitted Document</th>
                    <th>Mandatory</th>
                    <th>Expires</th>
                    <th>Review Status</th>
                    <th>Verification</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="pdoc in supplier.pending_qualification.documents" :key="pdoc.id" class="erp-row">
                    <td class="td-lead">
                      <div class="cell-stack">
                        <span class="cell-primary">{{ pdoc.document_type }}</span>
                        <span class="cell-sub">Ref: {{ pdoc.reference_number }}</span>
                      </div>
                    </td>
                    <td><BaseBadge size="sm" :color="pdoc.is_mandatory ? 'indigo' : 'blue'">{{ pdoc.is_mandatory ? 'Mandatory' : 'Optional' }}</BaseBadge></td>
                    <td><span class="cell-muted">{{ pdoc.expires_at ? formatDisplayDate(pdoc.expires_at) : 'No Expiry' }}</span></td>
                    <td>
                      <BaseBadge size="sm" :color="pdoc.review_result === 'compliant' ? 'success' : pdoc.review_result === 'non_compliant' ? 'error' : pdoc.review_result === 'waived' ? 'indigo' : 'warning'">
                        {{ formatAppType(pdoc.review_result) }}
                      </BaseBadge>
                    </td>
                    <td>
                      <div class="cr-actions-row">
                        <AppButton variant="secondary-gray" size="md" @click="setPendingDocReview(pdoc.id, 'compliant')">Compliant</AppButton>
                        <AppButton variant="secondary-gray" size="md" @click="setPendingDocReview(pdoc.id, 'waived')">Waive</AppButton>
                        <AppButton variant="secondary-gray" size="md" @click="setPendingDocReview(pdoc.id, 'non_compliant')">Reject</AppButton>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- 2. Pending Supplier Change Requests (Only rendered when open requests await approval) -->
        <div v-if="pendingChangeRequests.length > 0" class="detail-card section-card">
          <div>
            <h3 class="section-title">Pending Change Requests ({{ pendingChangeRequests.length }})</h3>
            <p class="section-subtitle">Current approved master values remain live until each submitted change request is approved.</p>
          </div>

          <div v-for="cr in pendingChangeRequests" :key="cr.id" class="change-request-item">
            <div class="cr-header-row">
              <div>
                <span class="cell-primary">{{ cr.request_number }} — {{ formatAppType(cr.scope) }} Change</span>
                <p class="section-subtitle">
                  Channel: {{ formatAppType(cr.channel_lookup_value_id ?? cr.channel) }} ·
                  Effective: {{ cr.effective_from ? formatDisplayDate(cr.effective_from) : 'Immediate' }}
                </p>
              </div>
              <div class="cr-actions-row">
                <BaseBadge size="sm" color="indigo">
                  {{ formatAppType(cr.supplier_change_status_lookup_value_id ?? cr.status) }}
                </BaseBadge>
                <AppButton variant="primary" size="md" @click="applyChangeRequest(cr)">
                  <Check :size="14" />
                  Approve &amp; Apply
                </AppButton>
                <AppButton variant="secondary-gray" size="md" @click="rejectChangeRequest(cr)">
                  <X :size="14" />
                  Reject
                </AppButton>
              </div>
            </div>

            <div class="comparison-grid-2">
              <div class="comparison-card comparison-card--current">
                <span class="comparison-label">Current Approved Values</span>
                <div v-for="(val, key) in cr.current_values" :key="`cur-${key}`" class="comparison-row">
                  <span class="comp-key">{{ key }}</span>
                  <span class="comp-val">{{ val }}</span>
                </div>
              </div>
              <div class="comparison-card comparison-card--proposed">
                <span class="comparison-label comparison-label--proposed">Proposed Target Values</span>
                <div v-for="(val, key) in cr.proposed_values" :key="`prop-${key}`" class="comparison-row">
                  <span class="comp-key">{{ key }}</span>
                  <span class="comp-val comp-val--proposed">{{ val }}</span>
                </div>
              </div>
            </div>
            <p class="cr-reason"><strong>Reason:</strong> {{ cr.reason }}</p>
          </div>
        </div>

        <!-- 3. Approved Categories (Full-Width Read-Only Table) -->
        <div class="detail-card section-card">
          <h3 class="section-title">Approved Categories ({{ supplier.categories.length }})</h3>
          <div class="erp-table-wrap">
            <div class="table-scroll-x">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th class="th-lead">Category</th>
                    <th>Preferred</th>
                    <th>Min Order</th>
                    <th>Approved</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="cat in supplier.categories" :key="cat.id" class="erp-row">
                    <td class="td-lead">
                      <div class="cell-stack">
                        <span class="cell-primary">{{ cat.category_name }}</span>
                        <span class="cell-sub">{{ cat.category_code }} · Qual #{{ cat.supplier_qualification_id ?? 600 }}</span>
                      </div>
                    </td>
                    <td><BaseBadge size="sm" :color="cat.is_preferred ? 'primary' : 'blue'">{{ cat.is_preferred ? 'Preferred' : 'Standard' }}</BaseBadge></td>
                    <td><span class="cell-muted"><MoneyValue :value="cat.minimum_order_value !== null ? formatCurrency(cat.minimum_order_value) : 'None'" /></span></td>
                    <td><span class="cell-muted">{{ formatDisplayDate(cat.approved_at) }}</span></td>
                    <td>
                      <BaseBadge size="sm" :color="(cat.supplier_procurement_status_lookup_value_id ?? cat.status) === 'active' ? 'success' : 'warning'">
                        {{ formatAppType(cat.supplier_procurement_status_lookup_value_id ?? cat.status) }}
                      </BaseBadge>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- 4. Compliance Documents (Read-Only Table) -->
        <div class="detail-card section-card">
          <h3 class="section-title">Compliance Documents ({{ supplier.documents.length }})</h3>
          <div class="erp-table-wrap">
            <div class="table-scroll-x">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th class="th-lead">Document</th>
                    <th>Issued / Expires</th>
                    <th>Verified By / At</th>
                    <th>Attachment</th>
                    <th>Review Result</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="doc in supplier.documents" :key="doc.id" class="erp-row">
                    <td class="td-lead">
                      <div class="cell-stack">
                        <span class="cell-primary">{{ doc.document_type }}</span>
                        <span class="cell-sub">Ref: {{ doc.reference_number }} · Qual #{{ doc.supplier_qualification_id ?? 600 }}</span>
                      </div>
                    </td>
                    <td><span class="cell-muted">{{ formatDisplayDate(doc.issued_at) }} → {{ doc.expires_at ? formatDisplayDate(doc.expires_at) : 'No Expiry' }}</span></td>
                    <td><span class="cell-muted">{{ doc.verified_by || 'Pending' }}{{ doc.verified_at ? ` (${formatDisplayDate(doc.verified_at)})` : '' }}</span></td>
                    <td><span class="cell-muted">{{ doc.document_attachment_id || `ATT-DOC-${doc.id}` }}{{ doc.supersedes_id ? ` · Supersedes #${doc.supersedes_id}` : '' }}</span></td>
                    <td>
                      <BaseBadge size="sm" :color="doc.review_result === 'compliant' ? 'success' : doc.review_result === 'non_compliant' ? 'error' : 'warning'">
                        {{ formatAppType(doc.review_result) }}
                      </BaseBadge>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- 5. SupplierUser Portal Accounts (Read-Only Table) -->
        <div class="detail-card section-card">
          <h3 class="section-title">Supplier Portal Users ({{ supplier.portal_users.length }})</h3>
          <div class="erp-table-wrap">
            <div class="table-scroll-x">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th class="th-lead">Portal User</th>
                    <th>Portal User ID</th>
                    <th>Designation</th>
                    <th>Status Reason</th>
                    <th>Account Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="pu in supplier.portal_users" :key="pu.id" class="erp-row">
                    <td class="td-lead">
                      <div class="cell-stack">
                        <span class="cell-primary">{{ pu.full_name }} <span v-if="pu.is_primary_contact">(Primary)</span></span>
                        <span class="cell-sub">{{ pu.email }}</span>
                      </div>
                    </td>
                    <td><span class="cell-muted">{{ pu.portal_user_id || `USR-${1200 + pu.id}` }}</span></td>
                    <td><span class="cell-muted">{{ pu.designation }}</span></td>
                    <td><span class="cell-muted">{{ pu.status_reason || '—' }}</span></td>
                    <td>
                      <BaseBadge size="sm" :color="(pu.portal_account_status_lookup_value_id ?? pu.status) === 'active' ? 'success' : 'warning'">
                        {{ formatAppType(pu.portal_account_status_lookup_value_id ?? pu.status) }}
                      </BaseBadge>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- 6. Canonical Transparent-Canvas Activity Log (Figma 10679:31692 — Status Logs, Change Requests & Renewals) -->
        <section class="activity-log-section">
          <div class="activity-header-row">
            <h3 class="activity-section-title">Activity Log</h3>
            <div class="activity-header-actions">
              <BaseDropdownMenu :items="lifecycleLogFilterMenu" minWidth="200px">
                <template #trigger="{ isOpen, toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="md"
                    :iconOnly="true"
                    :active="isOpen || lifecycleLogFilter !== 'all'"
                    title="Filter lifecycle activity"
                    @click.stop="toggle"
                  >
                    <Filter :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
              <BaseDropdownMenu :items="lifecycleLogMoreMenu" minWidth="210px">
                <template #trigger="{ isOpen, toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="md"
                    :iconOnly="true"
                    :active="isOpen"
                    title="Activity actions"
                    @click.stop="toggle"
                  >
                    <MoreVertical :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
            </div>
          </div>

          <div v-if="visibleLifecycleLogs.length === 0" class="activity-empty-state">
            No lifecycle activity matches the active filter.
          </div>
          <div v-else class="activity-timeline">
            <div v-for="(entry, idx) in visibleLifecycleLogs" :key="entry.id" class="activity-row">
              <div class="timeline-track">
                <span :class="['timeline-dot', { latest: idx === 0 }]"></span>
                <span v-if="idx < visibleLifecycleLogs.length - 1" class="timeline-line"></span>
              </div>
              <div class="activity-body">
                <p class="activity-text">
                  {{ entry.actor }} {{ entry.action }} — {{ entry.timestamp }}
                  <span v-if="entry.changeReq" class="activity-inline-actions">
                    <AppButton
                      variant="secondary-gray"
                      size="md"
                      @click="previewChangeReq = entry.changeReq"
                    >
                      See Change Preview
                      <template #icon-right><ExternalLink :size="14" /></template>
                    </AppButton>
                  </span>
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <!-- ═════════ TAB 3: RISK PROFILE & EVENTS (Standing Guardrails + Incident Register) ═════════ -->
      <div v-else-if="activeTab === 'risk'" class="tab-stack">
        <div class="detail-card accordion-card">
          <div
            class="card-accordion-header"
            :class="{ 'is-collapsed': collapsedSections.riskProfile }"
            @click="collapsedSections.riskProfile = !collapsedSections.riskProfile"
          >
            <div class="accordion-header-left">
              <span>Supplier Risk Profile</span>
              <ChevronDown v-if="!collapsedSections.riskProfile" :size="16" class="header-chevron" />
              <ChevronRight v-else :size="16" class="header-chevron" />
            </div>
            <BaseBadge size="sm" :color="isRiskAssessed ? getRiskBadgeColor(supplier.risk.risk_level) : 'blue'">
              {{ isRiskAssessed ? `${getRiskLabel(supplier.risk.risk_level)} • ${supplier.risk.risk_score} / 100` : 'Unassessed' }}
            </BaseBadge>
          </div>

          <div v-show="!collapsedSections.riskProfile" class="card-accordion-body">
            <div class="body-action-row">
              <p class="section-subtitle">
                <template v-if="isRiskAssessed">
                  Assessed by {{ supplier.risk.assessed_by }} on {{ formatDisplayDate(supplier.risk.assessed_at) }}. Controls PO approval guardrails for this supplier.
                </template>
                <template v-else>
                  No risk assessment recorded yet. Assess this supplier to set their risk standing and PO guardrails.
                </template>
              </p>
              <AppButton variant="secondary-gray" size="md" @click="openRiskProfileModal">
                <Edit2 :size="14" />
                {{ isRiskAssessed ? 'Reassess Risk' : 'Start Risk Assessment' }}
              </AppButton>
            </div>

            <div class="field-grid-4">
              <div class="field-cell">
                <span class="field-label">Spend Concentration (Auto-calculated)</span>
                <span class="field-value">{{ supplier.risk.concentration_percent }}%</span>
              </div>
              <div class="field-cell">
                <span class="field-label">Dual PO Approval Guardrail</span>
                <div class="field-badge-wrap">
                  <BaseBadge size="sm" :color="supplier.risk.requires_dual_approval ? 'warning' : 'success'">
                    {{ supplier.risk.requires_dual_approval ? 'Required on All POs' : 'Not Required' }}
                  </BaseBadge>
                </div>
              </div>
              <div class="field-cell">
                <span class="field-label">Effective PO Ceiling</span>
                <div class="field-value-inline">
                  <span class="field-value">
                    <MoneyValue :value="effectivePoCeiling.amount !== null ? formatCurrency(effectivePoCeiling.amount, supplier.qualification.currency_id || 'ETB') : 'No Cap'" />
                  </span>
                  <BaseBadge
                    v-if="effectivePoCeiling.isRiskOverride"
                    size="sm"
                    color="warning"
                  >
                    Risk Cap
                  </BaseBadge>
                </div>
              </div>
              <div class="field-cell">
                <span class="field-label">Next Review Date</span>
                <span class="field-value">{{ supplier.risk.next_review_at ? formatDisplayDate(supplier.risk.next_review_at) : 'Not Scheduled' }}</span>
              </div>
            </div>

            <!-- Active Trading Guardrails Alert (Only shown when Dual PO Approval or Risk Restrictions apply) -->
            <BaseAlert
              v-if="hasActiveTradingGuardrails"
              type="subtle"
              status="warning"
              title="Active Trading Guardrails"
              :description="tradingGuardrailDescription"
            >
              <template #title-badge>
                <BaseBadge size="sm" color="warning">
                  {{ tradingGuardrailBadge }}
                </BaseBadge>
              </template>
            </BaseAlert>

            <!-- Events -> Profile Linkage Alert -->
            <BaseAlert
              v-if="activeRiskEvents.length > 0"
              type="subtle"
              status="info"
              title="Active Risk Events Pending Review"
              :description="`${activeRiskEvents.length} open or under-review ${activeRiskEvents.length === 1 ? 'incident is' : 'incidents are'} logged below. Review evidence and reassess this risk profile if PO guardrails or risk standing should change.`"
            >
              <template #title-badge>
                <BaseBadge size="sm" color="blue">
                  {{ activeRiskEvents.length }} Active
                </BaseBadge>
              </template>
            </BaseAlert>

            <div v-if="supplier.risk.notes" class="field-cell">
              <span class="field-label">Assessor Notes</span>
              <span class="field-value">{{ supplier.risk.notes }}</span>
            </div>
          </div>
        </div>

        <div class="detail-card accordion-card">
          <div
            class="card-accordion-header"
            :class="{ 'is-collapsed': collapsedSections.riskEvents }"
            @click="collapsedSections.riskEvents = !collapsedSections.riskEvents"
          >
            <div class="accordion-header-left">
              <span>Risk Events Register</span>
              <ChevronDown v-if="!collapsedSections.riskEvents" :size="16" class="header-chevron" />
              <ChevronRight v-else :size="16" class="header-chevron" />
            </div>
            <BaseBadge size="sm" :color="activeRiskEvents.length > 0 ? 'warning' : 'blue'">
              {{ activeRiskEvents.length }} Active · {{ supplier.risk.events.length }} Total
            </BaseBadge>
          </div>

          <div v-show="!collapsedSections.riskEvents" class="card-accordion-body">
            <div class="body-action-row">
              <p class="section-subtitle">
                Incidents and compliance flags that inform the supplier's risk profile. New events start as Open.
              </p>
              <AppButton variant="primary" size="md" @click="openRiskModal">
                <Plus :size="15" />
                Create Risk Event
              </AppButton>
            </div>

            <div class="erp-table-wrap">
              <div class="table-scroll-x">
                <table class="erp-table">
                  <thead>
                    <tr>
                      <th class="th-lead">Risk Incident</th>
                      <th>Type</th>
                      <th>Severity</th>
                      <th>Source PO</th>
                      <th>Mitigation</th>
                      <th>Reviewed By</th>
                      <th>Status</th>
                      <th class="th-actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-if="supplier.risk.events.length === 0">
                      <td colspan="8" class="empty-cell">No risk events recorded for this supplier.</td>
                    </tr>
                    <tr
                      v-for="ev in supplier.risk.events"
                      :key="ev.id"
                      class="erp-row erp-row--clickable"
                      @click="openRiskReviewModal(ev)"
                    >
                      <td class="td-lead">
                        <div class="cell-stack">
                          <span class="cell-primary">{{ ev.description }}</span>
                          <span class="cell-sub">
                            {{ formatDisplayDate(ev.raised_at) }}
                            <template v-if="ev.document_attachment_id"> · {{ ev.document_attachment_id }}</template>
                            <template v-else-if="ev.evidence_note"> · {{ ev.evidence_note }}</template>
                            <template v-if="ev.closed_at"> · Closed {{ formatDisplayDate(ev.closed_at) }}</template>
                          </span>
                        </div>
                      </td>
                      <td><span class="cell-muted">{{ formatAppType(ev.risk_type) }}</span></td>
                      <td>
                        <BaseBadge size="sm" :color="getRiskBadgeColor(ev.risk_level)">
                          {{ formatAppType(ev.risk_level) }}
                        </BaseBadge>
                      </td>
                      <td><span class="cell-muted">{{ ev.source_purchase_order_id || '—' }}</span></td>
                      <td><span class="cell-muted">{{ ev.mitigation }}</span></td>
                      <td><span class="cell-muted">{{ ev.reviewed_by || 'Unassigned' }}</span></td>
                      <td>
                        <BaseBadge
                          size="sm"
                          :color="ev.status === 'closed' || ev.status === 'accepted' ? 'success' : ev.status === 'mitigated' ? 'blue' : ev.status === 'under_review' ? 'indigo' : 'warning'"
                        >
                          {{ formatAppType(ev.status) }}
                        </BaseBadge>
                      </td>
                      <td class="td-actions">
                        <BaseDropdownMenu :items="getRiskEventActions(ev)" minWidth="210px">
                          <template #trigger="{ toggle }">
                            <button type="button" class="btn-action-dots" title="Actions" @click.stop="toggle">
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
          </div>
        </div>
      </div>

      <!-- ═════════ TAB 3: PRICE LISTS (Read-Only View + Collapsed Buyer Fallback Entry) ═════════ -->
      <div v-else-if="activeTab === 'price_lists'" class="tab-stack">
        <div class="detail-card section-card">
          <div class="section-header-row">
            <div>
              <h3 class="section-title">Supplier Price Lists</h3>
              <p class="section-subtitle">
                Price lists entered in the Supplier Portal appear here in read-only mode.
              </p>
            </div>
            <AppButton
              variant="secondary-gray"
              size="md"
              @click="router.push(`/procurement/supplier-portal/${supplier.id}?tab=price_lists`)"
            >
              Open in Portal
              <template #icon-right><ExternalLink :size="14" /></template>
            </AppButton>
          </div>
        </div>

        <div v-if="supplier.price_lists.length === 0" class="detail-card empty-card">
          <p class="empty-title">No price lists submitted yet</p>
          <p class="empty-sub">Price lists submitted by this supplier in the Supplier Portal will appear here.</p>
        </div>

        <div v-for="pl in supplier.price_lists" :key="pl.id" class="detail-card accordion-card">
          <div
            class="card-accordion-header"
            :class="{ 'is-collapsed': isPriceListCollapsed(pl.id) }"
            @click="togglePriceListCollapse(pl.id)"
          >
            <div class="accordion-header-left">
              <span>{{ pl.name }} ({{ pl.code }})</span>
              <ChevronDown v-if="!isPriceListCollapsed(pl.id)" :size="16" class="header-chevron" />
              <ChevronRight v-else :size="16" class="header-chevron" />
            </div>
            <BaseBadge size="sm" :color="pl.status === 'active' ? 'success' : 'primary'">
              {{ formatAppType(pl.status) }}
            </BaseBadge>
          </div>

          <div v-show="!isPriceListCollapsed(pl.id)" class="card-accordion-body">
            <p class="section-subtitle">
              {{ formatAppType(pl.source) }}
              <template v-if="pl.procurement_contract_id"> • Contract {{ pl.procurement_contract_id }}</template> •
              {{ pl.currency_id }} •
              Valid {{ formatDisplayDate(pl.valid_from) }} → {{ formatDisplayDate(pl.valid_to, 'Open') }} •
              {{ pl.includes_tax ? 'Tax Included' : 'Excl. Tax' }} •
              {{ pl.includes_delivery ? 'Delivery Included' : 'Excl. Delivery' }}
            </p>

            <div class="erp-table-wrap">
              <div class="table-scroll-x">
                <table class="erp-table">
                  <thead>
                    <tr>
                      <th class="th-lead">Item / Service</th>
                      <th>Unit Price</th>
                      <th>UOM</th>
                      <th>Min Qty</th>
                      <th>Lead Days</th>
                      <th>Availability</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-if="pl.items.length === 0">
                      <td colspan="6" class="empty-cell">No rate items submitted in this price list.</td>
                    </tr>
                    <tr v-for="item in pl.items" :key="item.id" class="erp-row">
                      <td class="td-lead">
                        <div class="cell-stack">
                          <span class="cell-primary">{{ item.product_name || item.description || 'Unnamed Item' }}</span>
                          <span class="cell-sub">{{ item.supplier_item_code || '—' }}</span>
                        </div>
                      </td>
                      <td><span class="cell-muted"><MoneyValue :value="formatCurrency(Number(item.unit_price || 0), pl.currency_id)" /></span></td>
                      <td><span class="cell-muted">{{ item.measurement_id || 'unit' }}</span></td>
                      <td><span class="cell-muted">{{ item.minimum_quantity ?? 1 }}</span></td>
                      <td><span class="cell-muted">{{ item.lead_time_days ?? 0 }} days</span></td>
                      <td>
                        <BaseBadge size="sm" :color="item.is_available ? 'success' : 'gray'">
                          {{ item.is_available ? 'Available' : 'Unavailable' }}
                        </BaseBadge>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <!-- Quiet Collapsed-by-Default Fallback Entry (Primary entry remains Supplier Portal) -->
        <BaseCollapsible
          title="Buyer Price List Entry"
          :default-open="false"
        >
          <div class="fallback-pl-row">
            <p class="section-subtitle">
              Price lists are normally entered in the Supplier Portal. Use this fallback only when a catalogue must be recorded directly from Supplier Hub.
            </p>
            <AppButton variant="secondary-gray" size="md" @click="openPriceListModal">
              <template #icon-left><Plus :size="14" /></template>
              Create Price List
            </AppButton>
          </div>
        </BaseCollapsible>
      </div>

      <!-- ═════════ TAB 4: PERFORMANCE (2 Clean QMT Charts + Improvement Actions) ═════════ -->
      <div v-else-if="activeTab === 'performance'" class="tab-stack">
        <BaseAlert
          v-if="derivedRating && (derivedRating.band.requires_improvement_action || linkedScorecardActions.length > 0)"
          type="subtle"
          :status="linkedScorecardActions.length > 0 ? 'info' : 'warning'"
          :title="linkedScorecardActions.length > 0 ? 'Improvement Action Linked' : 'Mandatory Improvement Action Required'"
          :description="
            linkedScorecardActions.length > 0
              ? `${linkedScorecardActions.map((a) => a.code).join(', ')} tracked for ${derivedRating.scorecard_number} (${derivedRating.gradeLabel}).`
              : `${derivedRating.scorecard_number} scored ${derivedRating.overall_score.toFixed(1)} / 100 (${derivedRating.gradeLabel}) — ${derivedRating.band.consequence || 'Corrective improvement action is required.'}`
          "
        >
          <template #title-badge>
            <BaseBadge :color="linkedScorecardActions.length > 0 ? 'blue' : 'warning'" size="sm">
              {{ linkedScorecardActions.length > 0 ? linkedScorecardActions[0].code : derivedRating.gradeLabel }}
            </BaseBadge>
          </template>
          <template #button>
            <AppButton
              v-if="linkedScorecardActions.length > 0"
              variant="secondary-gray"
              size="md"
              @click="router.push(`/procurement/improvement-actions/${linkedScorecardActions[0].id}`)"
            >
              Open {{ linkedScorecardActions[0].code }}
              <template #icon-right><ExternalLink :size="14" /></template>
            </AppButton>
            <AppButton
              v-else
              variant="secondary-gray"
              size="md"
              @click="openCreateImprovementAction"
            >
              <template #icon-left><Plus :size="14" /></template>
              Create Action
            </AppButton>
          </template>
        </BaseAlert>

        <div v-if="!derivedRating && trendCategories.length === 0" class="detail-card empty-card">
          <p class="empty-title">No KPI performance recorded yet</p>
          <p class="empty-sub">Assign a KPI Group during Supplier Registration or record a periodic scorecard to track performance.</p>
          <div style="margin-top: 12px;">
            <AppButton variant="primary" size="md" @click="openCreateScorecard">
              <Plus :size="14" />
              Create Scorecard
            </AppButton>
          </div>
        </div>
        <div v-else class="performance-charts-grid">
          <BarChart
            title="Scorecard Breakdown"
            :subtitle="
              derivedRating
                ? `${derivedRating.scorecard_number} • ${derivedRating.overall_score.toFixed(1)} / 100 (${derivedRating.gradeLabel})`
                : 'No evaluated scorecard yet'
            "
            :categories="kpiChartCategories"
            :category-subtitles="kpiChartWeights"
            :series="kpiChartSeries"
            orientation="horizontal"
            layout="single"
            palette="brand"
            :max-value="100"
            :show-values="true"
            :value-formatter="formatScoreTick"
            :height="228"
            empty-text="No scorecard evaluated for this supplier yet. Record a scorecard to view weighted KPI scores."
          >
            <template #actions>
              <AppButton variant="secondary-gray" size="md" @click="openCreateScorecard">
                <Plus :size="14" />
                Create Scorecard
              </AppButton>
            </template>
          </BarChart>

          <LineChart
            title="Performance Trend"
            :subtitle="
              trendCategories.length > 0
                ? `${trendCategories[0]} – ${trendCategories[trendCategories.length - 1]} • Quarterly overall score`
                : 'Quarterly overall score progression'
            "
            :categories="trendCategories"
            :series="trendSeries"
            variant="area"
            palette="brand"
            :min-value="0"
            :max-value="100"
            :reference-line="{ value: 70, label: 'Target 70' }"
            :value-formatter="formatScoreTick"
            :height="228"
            empty-text="Record at least one scorecard to track quarterly score progression."
          >
            <template #actions>
              <BaseBadge v-if="scoreTrendDelta" size="sm" :color="scoreTrendDelta.color">
                {{ scoreTrendDelta.label }}
              </BaseBadge>
            </template>
          </LineChart>
        </div>

        <div class="detail-card accordion-card">
          <div
            class="card-accordion-header"
            :class="{ 'is-collapsed': collapsedSections.improvementActions }"
            @click="collapsedSections.improvementActions = !collapsedSections.improvementActions"
          >
            <div class="accordion-header-left">
              <span>Improvement Actions</span>
              <ChevronDown v-if="!collapsedSections.improvementActions" :size="16" class="header-chevron" />
              <ChevronRight v-else :size="16" class="header-chevron" />
            </div>
            <BaseBadge size="sm" color="blue">
              {{ displayedImprovementActions.length }} {{ displayedImprovementActions.length === 1 ? 'Action' : 'Actions' }}
            </BaseBadge>
          </div>

          <div v-show="!collapsedSections.improvementActions" class="card-accordion-body">
            <div class="body-action-row">
              <p class="section-subtitle">
                Corrective, preventive, or warning follow-ups assigned when scorecard targets are missed.
              </p>
              <AppButton variant="primary" size="md" @click="openCreateImprovementAction">
                <Plus :size="15" />
                Create Action
              </AppButton>
            </div>

            <div class="erp-table-wrap">
              <div class="table-scroll-x">
                <table class="erp-table">
                  <thead>
                    <tr>
                      <th class="th-lead">Action</th>
                      <th>Type</th>
                      <th>Target Date</th>
                      <th>Status</th>
                      <th class="th-actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-if="displayedImprovementActions.length === 0">
                      <td colspan="5" class="empty-cell">No improvement actions assigned.</td>
                    </tr>
                    <tr v-for="act in displayedImprovementActions" :key="act.id" class="erp-row">
                      <td class="td-lead">
                        <div class="cell-stack">
                          <span class="cell-primary">{{ act.title }}</span>
                          <span class="cell-sub">{{ act.code }}</span>
                        </div>
                      </td>
                      <td><span class="cell-muted">{{ formatAppType(act.action_type) }}</span></td>
                      <td><span class="cell-muted">{{ formatDisplayDate(act.target_date) }}</span></td>
                      <td>
                        <BaseBadge
                          size="sm"
                          :color="getImprovementStatusColor(act.status)"
                        >
                          {{ getImprovementStatusLabel(act.status) }}
                        </BaseBadge>
                      </td>
                      <td class="td-actions">
                        <BaseDropdownMenu :items="getImprovementActionsMenu(act)" minWidth="180px">
                          <template #trigger="{ toggle }">
                            <button type="button" class="btn-action-dots" title="Actions" @click.stop="toggle">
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
          </div>
        </div>
      </div>

      <!-- ═════════ READ-ONLY CHANGE PREVIEW MODAL (Triggered from Activity Log) ═════════ -->
      <Teleport to="body">
        <div
          v-if="previewChangeReq"
          class="change-preview-backdrop"
          @click.self="previewChangeReq = null"
        >
          <div class="change-preview-dialog" role="dialog" aria-modal="true">
            <div class="change-preview-header">
              <div>
                <h3 class="section-title">
                  {{ previewChangeReq.request_number }} — {{ formatAppType(previewChangeReq.scope) }} Change Preview
                </h3>
                <p class="section-subtitle">
                  Status: {{ formatAppType(previewChangeReq.supplier_change_status_lookup_value_id ?? previewChangeReq.status) }}
                  <template v-if="previewChangeReq.applied_at">
                    · Applied {{ formatDisplayDate(previewChangeReq.applied_at) }}
                  </template>
                </p>
              </div>
              <AppButton variant="secondary-gray" size="md" :iconOnly="true" title="Close" @click="previewChangeReq = null">
                <X :size="16" />
              </AppButton>
            </div>
            <div class="change-preview-body">
              <div class="comparison-grid-2">
                <div class="comparison-card comparison-card--current">
                  <span class="comparison-label">Previous Approved Values</span>
                  <div v-for="(val, key) in previewChangeReq.current_values" :key="`pcur-${key}`" class="comparison-row">
                    <span class="comp-key">{{ key }}</span>
                    <span class="comp-val">{{ val }}</span>
                  </div>
                </div>
                <div class="comparison-card comparison-card--proposed">
                  <span class="comparison-label comparison-label--proposed">Proposed / Applied Values</span>
                  <div v-for="(val, key) in previewChangeReq.proposed_values" :key="`pprop-${key}`" class="comparison-row">
                    <span class="comp-key">{{ key }}</span>
                    <span class="comp-val comp-val--proposed">{{ val }}</span>
                  </div>
                </div>
              </div>
              <p class="cr-reason"><strong>Reason:</strong> {{ previewChangeReq.reason }}</p>
            </div>
          </div>
        </div>
      </Teleport>

      <!-- ═════════ OPERATIONAL QUICK CREATE MODALS ═════════ -->

      <!-- Risk Event Full Detail & Review Decision Modal (#7) -->
      <QuickCreateModal
        :show="Boolean(rejectTarget)"
        :title="`Reject ${rejectTarget?.request_number ?? ''}`"
        :showExpandButton="false"
        save-label="Reject"
        @update:show="(open: boolean) => { if (!open) rejectTarget = null; }"
        @save="confirmRejectChangeRequest"
      >
        <FormTextarea
          v-model="rejectReason"
          label="Reason"
          :rows="3"
          :error="rejectReasonError"
          required
          @update:model-value="rejectReasonError = ''"
        />
      </QuickCreateModal>

      <QuickCreateModal
        v-model="showRiskReviewModal"
        title="Risk Event Review & Decision"
        :show-expand-button="false"
        save-label="Save"
        width="lg"
        @save="handleSaveRiskReview"
      >
        <div v-if="reviewingRiskEvent" class="modal-form-stack">
          <BaseAlert
            type="subtle"
            :status="reviewingRiskEvent.risk_level === 'high' || reviewingRiskEvent.risk_level === 'critical' ? 'error' : 'warning'"
            :title="reviewingRiskEvent.description"
            :description="`${formatAppType(reviewingRiskEvent.risk_type)} · Raised ${formatDisplayDate(reviewingRiskEvent.raised_at)}${reviewingRiskEvent.source_purchase_order_id ? ` · Source PO ${reviewingRiskEvent.source_purchase_order_id}` : ''}${reviewingRiskEvent.evidence_note ? ` · ${reviewingRiskEvent.evidence_note}` : ''}`"
          >
            <template #title-badge>
              <BaseBadge size="sm" :color="getRiskBadgeColor(reviewingRiskEvent.risk_level)">
                {{ formatAppType(reviewingRiskEvent.risk_level) }}
              </BaseBadge>
            </template>
          </BaseAlert>

          <div class="modal-form-grid-2">
            <FormInput v-model="riskReviewForm.reviewed_by" label="Reviewed By" required />
            <FormSelect
              v-model="riskReviewForm.status"
              label="Review Decision / Status"
              :options="riskEventDecisionStatusOptions"
              required
            />
          </div>

          <FormTextarea
            v-model="riskReviewForm.mitigation"
            label="Decision & Mitigation Notes"
            :rows="3"
          />

          <FormCheckbox
            v-model="riskReviewForm.update_profile"
            label="Update Supplier Risk Profile from This Decision"
            description="Apply updated standing and PO guardrails directly to this supplier's Risk Profile."
          />

          <div v-if="riskReviewForm.update_profile" class="modal-form-grid-2">
            <FormSelect
              v-model="riskReviewForm.profile_risk_level"
              label="Updated Supplier Risk Level"
              :options="riskLevelSelectOptions"
            />
            <FormCheckbox
              v-model="riskReviewForm.profile_requires_dual_approval"
              label="Require Dual PO Approval"
              description="Mandate secondary manager sign-off on all POs for this supplier."
            />
          </div>
        </div>
      </QuickCreateModal>

      <QuickCreateModal
        v-model="showPriceListModal"
        title="Create Price List"
        :show-expand-button="false"
        save-label="Save"
        width="md"
        @save="handleAddPriceList"
      >
        <div class="modal-form-stack">
          <FormInput v-model="priceListForm.name" label="Price List Name" placeholder="" required />
          <div class="modal-form-grid-2">
            <FormSelect
              v-model="priceListForm.source"
              label="Source"
              :options="priceListSourceOptions"
              placeholder="Select Source"
              required
            />
            <FormInput
              v-model="priceListForm.procurement_contract_id"
              label="Linked Procurement Contract"
              placeholder=""
            />
          </div>
          <div class="modal-form-grid-2">
            <FormSelect
              v-model="priceListForm.currency_id"
              label="Currency"
              :options="currencyOptions"
              placeholder="Select Currency"
              required
            />
            <FormInput v-model="priceListForm.valid_from" label="Valid From" type="date" placeholder="" required />
          </div>
          <div class="modal-form-grid-2">
            <FormInput v-model="priceListForm.valid_to" label="Valid To" type="date" placeholder="" />
          </div>
          <div class="checkbox-row-2">
            <FormCheckbox
              v-model="priceListForm.includes_tax"
              label="Includes VAT / Tax"
              description="Unit prices already include applicable taxes."
            />
            <FormCheckbox
              v-model="priceListForm.includes_delivery"
              label="Includes Delivery"
              description="Quoted rates cover delivery to the receiving site."
            />
          </div>
        </div>
      </QuickCreateModal>

      <QuickCreateModal
        v-model="showRiskProfileModal"
        :title="isRiskAssessed ? 'Reassess Supplier Risk' : 'Start Risk Assessment'"
        :show-expand-button="false"
        save-label="Save"
        width="md"
        @save="handleUpdateRiskProfile"
      >
        <div class="modal-form-stack">
          <BaseAlert
            type="subtle"
            status="info"
            title="System Risk Context"
            :description="`Spend concentration: ${supplier.risk.concentration_percent}% · Qualification PO ceiling: ${supplier.qualification.maximum_order_value !== null ? formatCurrency(supplier.qualification.maximum_order_value, supplier.qualification.currency_id || 'ETB') : 'No Cap'} · ${activeRiskEvents.length} active risk ${activeRiskEvents.length === 1 ? 'event' : 'events'}.`"
          >
            <template #title-badge>
              <BaseBadge size="sm" color="blue">Auto-calculated</BaseBadge>
            </template>
          </BaseAlert>
          <div class="modal-form-grid-2">
            <FormSelect
              v-model="riskProfileForm.risk_level"
              label="Risk Level"
              :options="riskLevelOptions"
              placeholder="Select Level"
              required
            />
            <FormInput
              v-model="riskProfileForm.risk_score"
              label="Risk Score (0 – 100)"
              type="number"
              placeholder=""
              required
            />
          </div>
          <div class="modal-form-grid-2">
            <FormInput
              v-model="riskProfileForm.next_review_at"
              label="Next Review Date"
              type="date"
              placeholder=""
            />
            <FormInput
              v-model="riskProfileForm.restriction_max_po_amount"
              :label="`Risk PO Cap Override (${supplier.qualification.currency_id || 'ETB'})`"
              type="number"
              placeholder=""
            />
          </div>
          <FormInput
            v-model="riskProfileForm.restriction_note"
            label="Restriction Condition"
            placeholder=""
          />
          <FormCheckbox
            v-model="riskProfileForm.requires_dual_approval"
            label="Requires Dual PO Approval"
            description="Every purchase order issued to this supplier must be approved by a second approver."
          />
          <FormTextarea
            v-model="riskProfileForm.notes"
            label="Assessor Notes"
            :rows="3"
          />
        </div>
      </QuickCreateModal>

      <QuickCreateModal
        v-model="showRiskModal"
        :title="editingRiskEventId !== null ? 'Update Risk Event' : 'Create Risk Event'"
        :show-expand-button="false"
        save-label="Save"
        width="md"
        @save="handleAddRiskEvent"
      >
        <div class="modal-form-stack">
          <div class="modal-form-grid-2">
            <FormSelect
              v-model="riskForm.risk_type"
              label="Risk Type"
              :options="riskTypeOptions"
              placeholder="Select Type"
              required
            />
            <FormSelect
              v-model="riskForm.risk_level"
              label="Severity"
              :options="riskLevelOptions"
              placeholder="Select Severity"
              required
            />
          </div>
          <FormInput v-model="riskForm.description" label="Incident Summary" placeholder="" required />
          <div class="modal-form-grid-2">
            <FormSelect
              v-model="riskForm.source_purchase_order_id"
              label="Source Purchase Order"
              :options="sourcePoOptions"
              placeholder="Select Purchase Order"
            />
            <FormInput v-model="riskForm.review_due_at" label="Review Due Date" type="date" placeholder="" />
          </div>
          <FormInput v-model="riskForm.evidence_note" label="Evidence Reference" placeholder="" />
          <FormFileUpload
            v-model:file-ref="riskForm.document_attachment_id"
            label="Supporting Attachment"
            optional
            size="sm"
            single
            formats="PDF, DOC, DOCX, PNG, JPG up to 10 MB"
          />
          <FormTextarea
            v-model="riskForm.mitigation"
            label="Mitigation Plan"
            :rows="3"
          />
        </div>
      </QuickCreateModal>

      <!-- Reusable Bottom Drawer: Create Improvement Action from Performance Tab -->
      <ImprovementActionCreateDrawer
        :show="showImprovementDrawer"
        :supplier-id="supplier.code"
        :supplier-name="supplier.legal_name"
        :supplier-avatar="supplier.logo_url || ''"
        :scorecard-id="derivedRating?.scorecard.id ?? null"
        :scorecard-number="derivedRating?.scorecard_number ?? ''"
        :scorecard-score="derivedRating?.overall_score ?? null"
        :is-mandatory="Boolean(derivedRating?.band.requires_improvement_action)"
        :default-finding="derivedRating ? stripHtml(derivedRating.scorecard.review_note) : ''"
        @close="showImprovementDrawer = false"
        @created="handleImprovementActionCreated"
      />
    </template>
  </div>
</template>

<style scoped>
.supplier-detail-page {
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

.empty-card {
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

/* Minimalist Hero Card (Inspired by Figma 10803:71313) */
.hero-card-wrap {
  display: flex;
  flex-direction: column;
}

.hero-card {
  padding: 20px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}

.hero-left {
  display: flex;
  align-items: center;
  gap: 20px;
}

.hero-identity {
  display: flex;
  flex-direction: column;
  gap: 6px;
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
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-rating-inline {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 2px;
}

.hero-score-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-score-rest {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-contacts {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.contact-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
  text-decoration: none;
}

.contact-item--link {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 400;
}

.contact-item--link:hover {
  text-decoration: underline;
}

.contact-icon {
  color: var(--alias-color-text-tertiary, #737373);
  flex-shrink: 0;
}

.star-picker-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.star-btn {
  background: none;
  border: none;
  padding: 2px;
  cursor: pointer;
  display: inline-flex;
}

.rating-preview-text {
  margin-left: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Primary Tabs sitting directly on the main canvas */
.detail-tabs-row {
  display: flex;
  align-items: center;
}

.inline-action-link {
  background: none;
  border: none;
  padding: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
  text-decoration: underline;
  cursor: pointer;
}

/* Minimal Overview 2-Card Layout (Directly on main canvas) */
.overview-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  align-items: start;
}

.tab-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.section-card {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.section-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.section-header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.section-subtitle {
  margin: 4px 0 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
}

/* Minimal Field Hierarchy: Title = 600 #404040, Label = 400 #737373, Value = 400 #404040 (never competing bold) */
.field-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
}

.field-grid-4 {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px 20px;
}

.field-value-inline {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.field-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.field-badge-wrap {
  display: flex;
  align-items: center;
  min-height: 22px;
}

.field-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
}

.field-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  color: var(--alias-color-text-secondary, #404040);
  word-break: break-word;
}

.field-value--link {
  color: var(--alias-color-text-brand-primary, #0b529c);
  text-decoration: none;
}

.field-value--link:hover {
  text-decoration: underline;
}

.section-inline-divider {
  height: 1px;
  background-color: var(--alias-color-background-hover, #f5f5f5);
  width: 100%;
}

.bank-pill-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.bank-pill-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
}

.bank-pill-account {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.bank-pill-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  color: var(--alias-color-text-secondary, #404040);
}

.bank-pill-mask {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
  font-variant-numeric: tabular-nums;
}

.btn-reveal-bank {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  background: transparent;
  border: none;
  border-radius: 6px;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.btn-reveal-bank:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

/* Authoritative Collapsible Accordion Cards (Title + Chevron + Optional Badge ONLY in header) */
.accordion-card {
  display: flex;
  flex-direction: column;
}

.card-accordion-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 24px;
  cursor: pointer;
  user-select: none;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  transition: background-color 0.15s ease;
}

.card-accordion-header.is-collapsed {
  border-bottom: none;
}

.card-accordion-header:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.accordion-header-left {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.header-chevron {
  color: var(--alias-color-text-tertiary, #737373);
  flex-shrink: 0;
}

.card-accordion-body {
  padding: 20px 24px 24px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.body-action-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.readonly-badge-cell {
  display: flex;
  align-items: center;
  padding: 0 12px;
  height: 100%;
}

/* DynamicSubTable Container (Authoritative 24px inset padding) */
.subtable-card {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* QuickCreateModal & DynamicTableModal Form Grids */
.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.checkbox-row-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  padding-top: 4px;
}

/* Performance 2-Chart Side-by-Side Row */
.performance-charts-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  align-items: stretch;
}

/* Tables */
.table-card {
  display: flex;
  flex-direction: column;
}

.card-heading {
  padding: 20px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.price-list-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.erp-table-wrap {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  overflow: hidden;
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
}

.erp-table thead th.th-lead {
  padding-left: 24px;
}

.erp-table thead th.th-actions {
  text-align: right;
  padding-right: 24px;
  width: 68px;
}

.erp-row {
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  transition: background-color 0.12s ease;
}

.erp-row:last-child {
  border-bottom: none;
}

.erp-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-table tbody td {
  padding: 14px 16px;
  vertical-align: middle;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
}

.erp-table tbody td.td-actions {
  padding-right: 24px;
  text-align: right;
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-muted {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-cell {
  padding: 32px 24px;
  text-align: center;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.btn-action-dots {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.field-grid-2-gov {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 24px;
  padding-top: 12px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.change-request-item {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  background-color: var(--alias-color-background-primary, #fafafa);
}

.cr-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.cr-actions-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.comparison-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.comparison-card {
  border-radius: 12px;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.comparison-card--current {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.comparison-card--proposed {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
}

.comparison-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  text-transform: uppercase;
  letter-spacing: 0;
}

.comparison-label--proposed {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.comparison-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: var(--qmt-font-size-sm, 13px);
}

.comp-key {
  color: var(--alias-color-text-tertiary, #737373);
}

.comp-val {
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.comp-val--proposed {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.cr-reason {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

/* ─── Canonical Transparent-Canvas Activity Log (Figma 10679:31692) ─── */
.activity-log-section {
  background: transparent;
  border: none;
  border-radius: 0;
  padding: 8px 0 12px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.activity-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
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
  width: 14px;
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

.activity-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-inline-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-left: 10px;
  vertical-align: middle;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s ease;
}

.activity-row:hover .activity-inline-actions,
.activity-row:focus-within .activity-inline-actions {
  opacity: 1;
  pointer-events: auto;
}

/* ─── Read-Only Change Preview Dialog (Common Top Anchor) ─── */
.change-preview-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background-color: rgba(10, 13, 18, 0.35);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: var(--qmt-modal-top-offset, clamp(48px, 7vh, 72px)) 24px var(--qmt-modal-bottom-offset, 40px);
}

.change-preview-dialog {
  width: 100%;
  max-width: 820px;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  display: flex;
  flex-direction: column;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 20px 44px rgba(0, 0, 0, 0.14);
}

.change-preview-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  flex-shrink: 0;
}

.change-preview-body {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow-y: auto;
  flex: 1 1 auto;
  min-height: 0;
}

/* ─── Assigned KPI Group Row ─── */
.kpi-assignment-row {
  display: grid;
  grid-template-columns: minmax(260px, 340px) minmax(0, 1fr);
  gap: 20px;
  align-items: start;
}

.kpi-assignment-pills {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.kpi-pill-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

@media (max-width: 1120px) {
  .field-grid-4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .kpi-assignment-row,
  .overview-grid-2,
  .field-grid-2-gov,
  .comparison-grid-2,
  .performance-charts-grid,
  .field-grid-3,
  .modal-form-grid-2 {
    grid-template-columns: 1fr;
  }
}
.fallback-pl-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 16px 24px;
}

@media (max-width: 768px) {
  .detail-card {
    padding: 16px;
    gap: 14px;
  }

  .section-header-actions {
    flex-wrap: wrap;
    gap: 8px;
  }

  .bank-pill-box {
    flex-wrap: wrap;
    gap: 8px;
  }

  .fallback-pl-row {
    padding: 14px 16px;
  }

  .activity-inline-actions {
    opacity: 1;
    pointer-events: auto;
    margin-left: 6px;
  }

  .change-preview-backdrop {
    align-items: flex-end;
    padding: 44px 0 0 0;
  }

  .change-preview-dialog {
    max-width: 100%;
    width: 100%;
    height: calc(100dvh - 44px);
    max-height: calc(100dvh - 44px);
    border-radius: 16px 16px 0 0;
    border-left: none;
    border-right: none;
    border-bottom: none;
  }

  .change-preview-header,
  .change-preview-body {
    padding: 16px;
  }
}

@media (max-width: 520px) {
  .field-grid-4 {
    grid-template-columns: 1fr;
  }
}
</style>
