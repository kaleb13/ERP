<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Filter,
  Lock,
  MoreVertical,
  PauseCircle,
  PlayCircle,
  Plus,
  Printer
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import ApprovalWorkflowRail, {
  type ApprovalResolutionOption,
  type ApprovalWorkflowStep
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert, { type AlertStatus } from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import UnderlineTabs, { type UnderlineTabItem } from '../../components/common/navigation/UnderlineTabs.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, formatDisplayDateRange, todayIso } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import {
  computeAgreementUtilization,
  formatCurrency,
  formatNumber,
  frameworkAgreementsStore,
  getAgreementStatusBadgeColor,
  getAgreementStatusLabel,
  getAgreementTypeBadgeColor,
  getAgreementTypeLabel,
  getPaymentTermById,
  getPoStatusBadgeColor,
  getPoStatusLabel,
  getProductById,
  getTaxRateById,
  purchaseOrdersStore,
  type AgreementBreakdownRow,
  type FrameworkAgreementLineRecord,
  type FrameworkAgreementRecord
} from './purchaseOrderData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const agreementId = computed(() => Number(route.params.id));
const agreement = computed<FrameworkAgreementRecord | null>(
  () => frameworkAgreementsStore.value.find((a) => a.id === agreementId.value) ?? null
);

// ─── Reactive UI State ────────────────────────────────────────────────────────
const railCollapsed = ref(false);
const approvalResolution = ref('');
const approvalRemark = ref('');
const approvalResolutionError = ref<string | undefined>(undefined);
const isSubmittingDecision = ref(false);

const callOffsOpen = ref(false);
const breakdownOpen = ref(false);
const termsOpen = ref(false);
const breakdownTab = ref<'entity' | 'unit'>('entity');
const activityFilter = ref<'all' | 'lifecycle' | 'call_off'>('all');

// Right Slide-Over Line Inspector Drawer
const inspectedLine = ref<FrameworkAgreementLineRecord | null>(null);
const showLineDrawer = ref(false);
const openLineDrawer = (line: FrameworkAgreementLineRecord) => {
  inspectedLine.value = line;
  showLineDrawer.value = true;
};

interface AgreementActivityEntry {
  id: string;
  actor: string;
  text: string;
  date: string;
  category: 'lifecycle' | 'call_off';
}

const sessionLogs = ref<Record<number, AgreementActivityEntry[]>>({});

const pushActivity = (entry: Omit<AgreementActivityEntry, 'id'>) => {
  if (!agreement.value) return;
  const id = agreement.value.id;
  if (!sessionLogs.value[id]) sessionLogs.value[id] = [];
  sessionLogs.value[id].unshift({
    id: `fa-log-${Date.now()}`,
    ...entry
  });
};

watch(
  agreementId,
  () => {
    approvalResolution.value = '';
    approvalRemark.value = '';
    approvalResolutionError.value = undefined;
    callOffsOpen.value = false;
    breakdownOpen.value = false;
    termsOpen.value = false;
    breakdownTab.value = 'entity';
    activityFilter.value = 'all';
    showLineDrawer.value = false;
    inspectedLine.value = null;
  },
  { immediate: true }
);

onMounted(() => {
  if (route.query.print === '1' && agreement.value) {
    setTimeout(() => window.print(), 250);
  }
});

// ─── Derived Data & Utilization Engine ────────────────────────────────────────
const utilization = computed(() =>
  agreement.value ? computeAgreementUtilization(agreement.value, purchaseOrdersStore.value) : null
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Framework Agreements', to: '/procurement/agreements' },
  { label: agreement.value ? agreement.value.agreement_number : 'Agreement Detail' }
]);

const paymentTermLabel = computed(() => {
  if (!agreement.value?.payment_term_id) return '—';
  return (
    getPaymentTermById(agreement.value.payment_term_id)?.label ??
    `Term #${agreement.value.payment_term_id}`
  );
});

// Archetype 1 split ONLY while approval / activation is pending (`draft` | `approved`)
const showApprovalRail = computed(() =>
  Boolean(agreement.value && (agreement.value.status === 'draft' || agreement.value.status === 'approved'))
);

// Conditional quantitative utilization strip (omitted on uncapped rate contracts)
const hasQuantitativeCeiling = computed(() => {
  const fa = agreement.value;
  if (!fa) return false;
  if (fa.agreement_type === 'quantity_contract') {
    return fa.ceiling_quantity !== null && fa.ceiling_quantity > 0;
  }
  if (fa.agreement_type === 'rate_contract') {
    return (
      (fa.ceiling_amount !== null && fa.ceiling_amount > 0) ||
      (fa.ceiling_quantity !== null && fa.ceiling_quantity > 0)
    );
  }
  return fa.ceiling_amount !== null && fa.ceiling_amount > 0;
});

const canCreateCallOff = computed(() => {
  if (!agreement.value || !utilization.value) return false;
  return (
    agreement.value.status === 'active' &&
    !utilization.value.isExhausted &&
    agreement.value.valid_to >= todayIso()
  );
});

const isWithinNoticeWindow = computed(() => {
  if (!agreement.value || !utilization.value) return false;
  if (agreement.value.status !== 'active' || utilization.value.isTermExpired) return false;
  const noticeDays = agreement.value.renewal_notice_days ?? 30;
  return utilization.value.termDaysRemaining <= noticeDays;
});

const primaryCeilingText = computed(() => {
  const fa = agreement.value;
  if (!fa) return '—';
  if (fa.agreement_type === 'quantity_contract' && fa.ceiling_quantity !== null) {
    return `${formatNumber(fa.ceiling_quantity)} units`;
  }
  if (fa.ceiling_amount !== null) return formatCurrency(fa.ceiling_amount, fa.currency_code);
  return 'Uncapped Rate Schedule';
});

const primaryConsumedText = computed(() => {
  const fa = agreement.value;
  const util = utilization.value;
  if (!fa || !util) return '—';
  if (fa.agreement_type === 'quantity_contract') return `${formatNumber(util.consumedQuantity)} units`;
  return formatCurrency(util.consumedAmount, fa.currency_code);
});

const primaryRemainingText = computed(() => {
  const fa = agreement.value;
  const util = utilization.value;
  if (!fa || !util) return '—';
  if (fa.agreement_type === 'quantity_contract' && util.remainingQuantity !== null) {
    return `${formatNumber(util.remainingQuantity)} units`;
  }
  if (util.remainingAmount !== null) return formatCurrency(util.remainingAmount, fa.currency_code);
  return 'Unlimited';
});

const primaryOpenPipelineText = computed(() => {
  const fa = agreement.value;
  const util = utilization.value;
  if (!fa || !util) return '—';
  if (fa.agreement_type === 'quantity_contract') return `${formatNumber(util.openPipelineQuantity)} units`;
  return formatCurrency(util.openPipelineAmount, fa.currency_code);
});

const stripHtml = (val?: string | null): string =>
  val ? val.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : '';

// Contextual-only nested alert banner (never happy-path; Resume action inside alert #button)
const contextualAlert = computed<{
  status: AlertStatus;
  badgeColor: 'error' | 'warning';
  badgeLabel: string;
  title: string;
  description: string;
  showResumeButton?: boolean;
} | null>(() => {
  const fa = agreement.value;
  const util = utilization.value;
  if (!fa || !util) return null;

  if (fa.status === 'exhausted' || util.isExhausted) {
    return {
      status: 'error',
      badgeColor: 'error',
      badgeLabel: 'Exhausted',
      title: 'Agreement Ceiling Exhausted',
      description:
        '100% of the agreed ceiling has been drawn. No additional Call-Off Purchase Orders can be raised.'
    };
  }
  if (fa.status === 'expired' || util.isTermExpired) {
    return {
      status: 'error',
      badgeColor: 'error',
      badgeLabel: 'Expired',
      title: 'Validity Window Expired',
      description: `Agreement validity ended on ${formatDisplayDate(fa.valid_to)}. Call-Off Purchase Orders are locked.`
    };
  }
  if (fa.status === 'cancelled') {
    return {
      status: 'error',
      badgeColor: 'error',
      badgeLabel: 'Cancelled',
      title: 'Agreement Cancelled',
      description: `This framework agreement was cancelled${fa.closed_at ? ` on ${formatDisplayDate(fa.closed_at)}` : ''} and cannot accept Call-Off orders.`
    };
  }
  if (fa.status === 'suspended') {
    return {
      status: 'warning',
      badgeColor: 'warning',
      badgeLabel: 'Suspended',
      title: 'Call-Off Orders Temporarily Suspended',
      description: 'New Call-Off Purchase Orders are paused until the agreement is resumed.',
      showResumeButton: true
    };
  }
  if (hasQuantitativeCeiling.value && util.primaryPercent >= 90 && fa.status === 'active') {
    return {
      status: 'warning',
      badgeColor: 'warning',
      badgeLabel: `${util.primaryPercent}% Used`,
      title: `Ceiling ${util.primaryPercent}% Utilized`,
      description: `Only ${primaryRemainingText.value} remains before reaching the agreed ceiling. Plan a renewal or follow-on tender.`
    };
  }
  if (isWithinNoticeWindow.value) {
    return {
      status: 'warning',
      badgeColor: 'warning',
      badgeLabel: `${util.termDaysRemaining}d Left`,
      title: 'Expiring Within Renewal Notice Window',
      description: fa.auto_renew
        ? `Auto-renewal triggers on ${formatDisplayDate(fa.valid_to)} unless non-renewal notice is issued (${fa.renewal_notice_days ?? 30}d notice window).`
        : `Agreement expires on ${formatDisplayDate(fa.valid_to)}. Initiate renewal before validity closes.`
    };
  }
  return null;
});

// ─── Operational Top-Right Bar (Active / Suspended / Terminal — Zero Floating Edit) ───
const handleCreateCallOff = () => {
  if (!agreement.value || !canCreateCallOff.value) return;
  router.push({
    path: '/procurement/orders/create',
    query: { agreementId: String(agreement.value.id) }
  });
};

const handleSuspendAgreement = () => {
  if (!agreement.value || agreement.value.status !== 'active') return;
  agreement.value.status = 'suspended';
  pushActivity({
    actor: 'Marta Tadesse',
    text: `suspended ${agreement.value.agreement_number} — new Call-Off POs paused.`,
    date: todayIso(),
    category: 'lifecycle'
  });
  toast.warning(`${agreement.value.agreement_number} suspended.`);
};

const handleResumeAgreement = () => {
  if (!agreement.value || agreement.value.status !== 'suspended') return;
  agreement.value.status = 'active';
  pushActivity({
    actor: 'Marta Tadesse',
    text: `resumed ${agreement.value.agreement_number} — Call-Off POs unlocked.`,
    date: todayIso(),
    category: 'lifecycle'
  });
  toast.success(`${agreement.value.agreement_number} resumed.`);
};

const handleCloseAgreement = () => {
  if (!agreement.value || !['active', 'suspended'].includes(agreement.value.status)) return;
  agreement.value.status = 'closed';
  agreement.value.closed_at = todayIso();
  pushActivity({
    actor: 'Marta Tadesse',
    text: `permanently closed ${agreement.value.agreement_number}.`,
    date: todayIso(),
    category: 'lifecycle'
  });
  toast.info(`${agreement.value.agreement_number} permanently closed.`);
};

const operationalMoreMenuItems = computed<DropdownMenuItem[]>(() => {
  const fa = agreement.value;
  if (!fa || showApprovalRail.value) return [];

  const items: DropdownMenuItem[] = [];
  if (fa.status === 'active') {
    items.push({
      key: 'suspend',
      label: 'Suspend Call-Offs',
      icon: PauseCircle,
      onClick: handleSuspendAgreement
    });
  }
  items.push({
    key: 'print',
    label: 'Print Agreement Summary',
    icon: Printer,
    onClick: () => window.print()
  });
  if (fa.status === 'active' || fa.status === 'suspended') {
    items.push(
      { key: 'div-close', label: '', divider: true },
      {
        key: 'close',
        label: 'Close Agreement Permanently',
        icon: Lock,
        destructive: true,
        onClick: handleCloseAgreement
      }
    );
  }
  return items;
});

// ─── ApprovalWorkflowRail (Draft & Approved) ──────────────────────────────────
const activePendingApproval = computed(() =>
  agreement.value?.status === 'draft'
    ? (agreement.value.approvals ?? []).find((ap) => ap.decision === 'pending') ?? null
    : null
);

const returnedApprovalEntry = computed(() =>
  agreement.value?.status === 'draft'
    ? (agreement.value.approvals ?? []).find((ap) => ap.decision === 'returned') ?? null
    : null
);

const approvalResolutionOptions = computed<ApprovalResolutionOption[]>(() => {
  const fa = agreement.value;
  if (!fa) return [];
  if (fa.status === 'draft') {
    if (returnedApprovalEntry.value && !activePendingApproval.value) {
      return [
        { value: 'resubmit', label: 'Resubmit for Approval' },
        { value: 'cancelled', label: 'Cancel Draft Agreement' }
      ];
    }
    return [
      { value: 'approved', label: 'Approve Framework Agreement' },
      { value: 'returned', label: 'Return Draft for Revision' },
      { value: 'cancelled', label: 'Reject & Cancel Agreement' }
    ];
  }
  if (fa.status === 'approved') {
    return [
      { value: 'active', label: 'Activate Agreement (Enable Call-Offs)' },
      { value: 'cancelled', label: 'Cancel Before Activation' }
    ];
  }
  return [];
});

const railDecisionTitle = computed(() => {
  if (agreement.value?.status === 'approved') return 'Activation Gate';
  if (returnedApprovalEntry.value && !activePendingApproval.value) return 'Revision Required';
  return 'Approver Decision';
});

const railDecisionDescription = computed(() => {
  const fa = agreement.value;
  if (!fa) return '';
  if (fa.status === 'approved') {
    return 'All approval stages are signed off. Activate this agreement to enable Call-Off Purchase Orders.';
  }
  if (returnedApprovalEntry.value && !activePendingApproval.value) {
    return `Returned at "${returnedApprovalEntry.value.step_name}". Resubmit once revisions are complete.`;
  }
  return `Review ${fa.agreement_number} pricing and ceiling limits before granting approval.`;
});

const railSteps = computed<ApprovalWorkflowStep[]>(() => {
  const fa = agreement.value;
  if (!fa) return [];
  const steps: ApprovalWorkflowStep[] = [
    {
      id: 'draft',
      title: 'Agreement Drafted',
      subtitle: `${fa.agreement_number} · ${fa.lines.length} price book lines`,
      timestamp: formatDisplayDate(fa.valid_from),
      state: 'done'
    }
  ];

  const approvals = fa.approvals ?? [];
  if (approvals.length > 0) {
    let foundPending = false;
    approvals.forEach((ap) => {
      let state: ApprovalWorkflowStep['state'] = 'queued';
      if (ap.decision === 'approved') state = 'done';
      else if (ap.decision === 'rejected' || ap.decision === 'returned') state = 'error';
      else if (fa.status === 'draft' && !foundPending) {
        state = 'active';
        foundPending = true;
      }
      steps.push({
        id: `ap-${ap.id}`,
        title: ap.step_name,
        subtitle: `${ap.approver_name} · ${ap.approver_role}`,
        timestamp: ap.decided_at ? formatDisplayDate(ap.decided_at) : undefined,
        remarks: ap.remark ?? undefined,
        state
      });
    });
  } else {
    steps.push({
      id: 'directorate',
      title: 'Procurement Directorate Approval',
      subtitle: fa.unit_name,
      state: fa.status === 'draft' ? 'active' : 'done'
    });
  }

  steps.push({
    id: 'activation',
    title: 'In Effect (Call-Offs Enabled)',
    subtitle: formatDisplayDateRange(fa.valid_from, fa.valid_to),
    state: fa.status === 'approved' ? 'active' : 'queued'
  });

  return steps;
});

const handleSubmitDecision = () => {
  const fa = agreement.value;
  if (!fa) return;
  approvalResolutionError.value = undefined;
  if (!approvalResolution.value) {
    approvalResolutionError.value = 'Please select a resolution.';
    toast.error('Select a resolution before submitting.');
    return;
  }

  const chosen = approvalResolution.value;
  const remark = approvalRemark.value.trim() || null;
  const nowStamp = todayIso();
  isSubmittingDecision.value = true;

  setTimeout(() => {
    isSubmittingDecision.value = false;
    if (chosen === 'approved') {
      if (fa.approvals) {
        fa.approvals.forEach((ap) => {
          if (ap.decision === 'pending') {
            ap.decision = 'approved';
            ap.decided_at = nowStamp;
            ap.remark = remark ?? 'Approved via Framework Agreement workflow.';
          }
        });
      }
      fa.status = 'approved';
      pushActivity({
        actor: 'Yonas Alemu',
        text: `approved ${fa.agreement_number} — ready for activation.`,
        date: nowStamp,
        category: 'lifecycle'
      });
      toast.success(`${fa.agreement_number} approved.`);
    } else if (chosen === 'returned') {
      if (fa.approvals?.[0]) {
        fa.approvals[0].decision = 'returned';
        fa.approvals[0].decided_at = nowStamp;
        fa.approvals[0].remark = remark ?? 'Returned for revision.';
      }
      pushActivity({
        actor: 'Yonas Alemu',
        text: `returned ${fa.agreement_number} to draft${remark ? `: ${remark}` : '.'}`,
        date: nowStamp,
        category: 'lifecycle'
      });
      toast.warning(`${fa.agreement_number} returned for revision.`);
    } else if (chosen === 'resubmit') {
      if (fa.approvals) {
        fa.approvals.forEach((ap) => {
          if (ap.decision === 'returned') {
            ap.decision = 'pending';
            ap.decided_at = null;
          }
        });
      }
      pushActivity({
        actor: 'Marta Tadesse',
        text: `resubmitted ${fa.agreement_number} for approval.`,
        date: nowStamp,
        category: 'lifecycle'
      });
      toast.success(`${fa.agreement_number} resubmitted.`);
    } else if (chosen === 'active') {
      fa.status = 'active';
      pushActivity({
        actor: 'Marta Tadesse',
        text: `activated ${fa.agreement_number} — Call-Off Purchase Orders unlocked.`,
        date: nowStamp,
        category: 'lifecycle'
      });
      toast.success(`${fa.agreement_number} is now In Effect.`);
    } else if (chosen === 'cancelled') {
      fa.status = 'cancelled';
      fa.closed_at = nowStamp;
      pushActivity({
        actor: 'Yonas Alemu',
        text: `cancelled ${fa.agreement_number}${remark ? `: ${remark}` : '.'}`,
        date: nowStamp,
        category: 'lifecycle'
      });
      toast.warning(`${fa.agreement_number} cancelled.`);
    }

    approvalResolution.value = '';
    approvalRemark.value = '';
  }, 150);
};

// ─── Collapsed Section Summaries & Breakdown ──────────────────────────────────
const callOffsSummary = computed(() => {
  const fa = agreement.value;
  const util = utilization.value;
  if (!fa || !util) return '';
  if (util.callOffPos.length === 0) return 'No drawdowns yet';
  return `${util.callOffPos.length} PO(s) · ${formatCurrency(util.consumedAmount, fa.currency_code)} drawn`;
});

const breakdownSummary = computed(() => {
  const util = utilization.value;
  if (!util) return '';
  return `${util.breakdownByEntity.length} entities · ${util.breakdownByUnit.length} units`;
});

const termsSummary = computed(() => {
  const fa = agreement.value;
  if (!fa) return '';
  return [
    fa.auto_renew ? `Auto-Renew (${fa.renewal_notice_days ?? 30}d)` : 'Fixed Term',
    fa.price_revision_allowed ? 'Price Revision Allowed' : 'Fixed Rates'
  ].join(' · ');
});

const breakdownTabs = computed<UnderlineTabItem<'entity' | 'unit'>[]>(() => [
  {
    id: 'entity',
    label: 'By Entity',
    count: utilization.value?.breakdownByEntity.length ?? 0
  },
  {
    id: 'unit',
    label: 'By Buyer Unit',
    count: utilization.value?.breakdownByUnit.length ?? 0
  }
]);

const activeBreakdownRows = computed<AgreementBreakdownRow[]>(() => {
  if (!utilization.value) return [];
  return breakdownTab.value === 'entity'
    ? utilization.value.breakdownByEntity
    : utilization.value.breakdownByUnit;
});

// ─── Canonical Activity Log ───────────────────────────────────────────────────
const allActivityEntries = computed<AgreementActivityEntry[]>(() => {
  const fa = agreement.value;
  if (!fa) return [];
  const entries: AgreementActivityEntry[] = [...(sessionLogs.value[fa.id] ?? [])];

  for (const po of utilization.value?.callOffPos ?? []) {
    entries.push({
      id: `po-${po.id}`,
      actor: po.buyer_name || 'Procurement Buyer',
      text: `issued Call-Off ${po.order_number} for ${formatCurrency(po.grand_total, po.currency_code)} (${getPoStatusLabel(po.status)}).`,
      date: po.order_date,
      category: 'call_off'
    });
  }

  for (const ap of fa.approvals ?? []) {
    if (ap.decided_at) {
      entries.push({
        id: `ap-${ap.id}`,
        actor: ap.approver_name,
        text: `${ap.decision} stage "${ap.step_name}"${ap.remark ? ` — ${ap.remark}` : '.'}`,
        date: ap.decided_at,
        category: 'lifecycle'
      });
    }
  }

  entries.push({
    id: `init-${fa.id}`,
    actor: 'Procurement Directorate',
    text: `created ${fa.agreement_number} (${getAgreementTypeLabel(fa.agreement_type)}) valid ${formatDisplayDateRange(fa.valid_from, fa.valid_to)}.`,
    date: fa.valid_from,
    category: 'lifecycle'
  });

  return entries;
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
    key: 'lifecycle',
    label: activityFilter.value === 'lifecycle' ? 'Lifecycle ✓' : 'Lifecycle',
    onClick: () => {
      activityFilter.value = 'lifecycle';
    }
  },
  {
    key: 'call_off',
    label: activityFilter.value === 'call_off' ? 'Call-Off Orders ✓' : 'Call-Off Orders',
    onClick: () => {
      activityFilter.value = 'call_off';
    }
  }
]);
const activityMoreMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'reset-filter',
    label: 'Reset Filter',
    disabled: activityFilter.value === 'all',
    onClick: () => {
      activityFilter.value = 'all';
    }
  },
  {
    key: 'print-log',
    label: 'Print Activity Log',
    icon: Printer,
    onClick: () => window.print()
  }
]);
</script>

<template>
  <div v-if="agreement && utilization" class="detail-page">
    <!-- Transparent Top Breadcrumb Bar (Clean during Draft/Approved; Operational CTA once In Effect) -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getAgreementStatusBadgeColor(agreement.status)" size="sm">
            {{ getAgreementStatusLabel(agreement.status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="!showApprovalRail" class="top-actions">
        <BaseDropdownMenu
          v-if="operationalMoreMenuItems.length > 0"
          :items="operationalMoreMenuItems"
          align="right"
          minWidth="220px"
        >
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="sm" aria-label="More actions" @click="toggle">
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <AppButton v-if="canCreateCallOff" variant="primary" size="sm" @click="handleCreateCallOff">
          <template #icon-left><Plus :size="15" /></template>
          Create Call-Off PO
        </AppButton>
      </div>
    </div>

    <!-- Layout: Two-Column Split during Approval; Full-Width Dossier once Operational -->
    <div
      class="detail-layout"
      :class="{
        'detail-layout--split': showApprovalRail,
        'detail-layout--collapsed': showApprovalRail && railCollapsed
      }"
    >
      <div class="dossier-column">
        <!-- CARD 1: Compact Hero, Utilization Strip, Alerts & Commercial Summary -->
        <section class="detail-card">
          <div class="hero-header">
            <BaseAvatar
              :src="getSupplierLogoUrl(agreement.supplier_id, agreement.supplier_name)"
              :name="agreement.supplier_name"
              size="lg"
              status="company"
              :bordered="true"
              :placeholder="!getSupplierLogoUrl(agreement.supplier_id, agreement.supplier_name)"
            />
            <div class="hero-body">
              <div class="hero-title-row">
                <h1 class="hero-title">{{ agreement.title }}</h1>
                <BaseBadge :color="getAgreementTypeBadgeColor(agreement.agreement_type)" size="sm">
                  {{ getAgreementTypeLabel(agreement.agreement_type) }}
                </BaseBadge>
              </div>
              <div class="hero-meta-row">
                <span class="tabular-nums">{{ agreement.agreement_number }}</span>
                <span>{{ agreement.supplier_name }}</span>
                <span>{{ agreement.category_name }}</span>
                <span>{{ agreement.unit_name }}</span>
                <span v-if="agreement.award_recommendation_number" class="tabular-nums">
                  {{ agreement.award_recommendation_number }}
                </span>
                <span v-else-if="agreement.procurement_contract_number" class="tabular-nums">
                  {{ agreement.procurement_contract_number }}
                </span>
              </div>
            </div>
          </div>

          <!-- Conditional Ceiling Utilization Bar (Omitted on Uncapped Rate Contracts) -->
          <div v-if="hasQuantitativeCeiling" class="utilization-strip">
            <div class="utilization-meta">
              <span class="utilization-label">
                {{ agreement.agreement_type === 'quantity_contract' ? 'Quantity Utilization' : 'Ceiling Utilization' }}
              </span>
              <span class="utilization-stats tabular-nums">
                {{ utilization.primaryPercent }}% drawn ({{ primaryConsumedText }} / {{ primaryCeilingText }})
              </span>
            </div>
            <div class="utilization-track">
              <div
                class="utilization-fill"
                :class="{ 'is-warning': utilization.primaryPercent >= 90 }"
                :style="{ width: `${Math.min(100, utilization.primaryPercent)}%` }"
              />
            </div>
          </div>

          <!-- Contextual-Only Alert Banner (Action inside #button, status-matched #title-badge) -->
          <BaseAlert
            v-if="contextualAlert"
            type="subtle"
            :status="contextualAlert.status"
            :title="contextualAlert.title"
            :description="contextualAlert.description"
          >
            <template #title-badge>
              <BaseBadge :color="contextualAlert.badgeColor" size="sm">
                {{ contextualAlert.badgeLabel }}
              </BaseBadge>
            </template>
            <template v-if="contextualAlert.showResumeButton" #button>
              <AppButton variant="secondary-gray" size="sm" @click="handleResumeAgreement">
                <template #icon-left><PlayCircle :size="14" /></template>
                Resume Agreement
              </AppButton>
            </template>
          </BaseAlert>

          <!-- 6-Field Commercial Summary Grid -->
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Validity Window</span>
              <span class="kv-value kv-strong">
                {{ formatDisplayDateRange(agreement.valid_from, agreement.valid_to) }}
              </span>
              <span class="kv-sub">
                {{
                  utilization.isTermExpired
                    ? 'Expired'
                    : `${utilization.termDaysRemaining} days remaining`
                }}
              </span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Ceiling Cap</span>
              <span class="kv-value kv-strong tabular-nums">{{ primaryCeilingText }}</span>
              <span class="kv-sub">{{ agreement.currency_code }}</span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Consumed</span>
              <span class="kv-value tabular-nums">{{ primaryConsumedText }}</span>
              <span class="kv-sub">{{ utilization.confirmedPos.length }} confirmed call-off(s)</span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Remaining</span>
              <span class="kv-value tabular-nums">{{ primaryRemainingText }}</span>
              <span class="kv-sub">Available for call-off</span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Open Pipeline</span>
              <span class="kv-value tabular-nums">{{ primaryOpenPipelineText }}</span>
              <span class="kv-sub">{{ utilization.openPipelinePos.length }} draft / pending PO(s)</span>
            </div>

            <div class="kv-item">
              <span class="kv-label">Payment &amp; Renewal</span>
              <span class="kv-value">{{ paymentTermLabel }}</span>
              <span class="kv-sub">
                {{
                  agreement.auto_renew
                    ? `Auto-renew (${agreement.renewal_notice_days ?? 30}d notice)`
                    : 'Fixed term'
                }}
              </span>
            </div>
          </div>
        </section>

        <!-- CARD 2: Primary Edge-to-Edge Agreed Price Book Table -->
        <section class="detail-card flush-table-card">
          <div class="table-card-header">
            <h2 class="section-title">Agreed Price Book</h2>
            <span class="table-count-note">
              {{ agreement.lines.length }} {{ agreement.lines.length === 1 ? 'line' : 'lines' }}
            </span>
          </div>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Item / Description</th>
                  <th class="th-num">Agreed Price</th>
                  <th class="th-num">Committed</th>
                  <th class="th-num">Consumed</th>
                  <th class="th-num">Lead Time</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="agreement.lines.length === 0">
                  <td colspan="5" class="empty-table-cell">No price book lines recorded.</td>
                </tr>
                <tr
                  v-for="line in agreement.lines"
                  :key="line.id"
                  class="clickable-row"
                  @click="openLineDrawer(line)"
                >
                  <td class="td-lead">
                    <div class="cell-stack">
                      <span class="cell-primary">{{ line.description }}</span>
                      <span class="cell-sub tabular-nums">
                        Line #{{ line.line_number }}
                        <template v-if="line.product_id && getProductById(line.product_id)">
                          · {{ getProductById(line.product_id)?.code }}
                        </template>
                      </span>
                    </div>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums cell-strong">
                    <MoneyValue :value="formatCurrency(line.agreed_unit_price, agreement.currency_code)" /> /
                    {{ line.measurement_unit }}
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    {{
                      line.committed_quantity != null
                        ? `${formatNumber(line.committed_quantity)} ${line.measurement_unit}`
                        : 'Open'
                    }}
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    {{
                      formatNumber(
                        utilization.lineStats[line.id]?.consumedQty ?? line.consumed_quantity
                      )
                    }}
                    {{ line.measurement_unit }}
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    {{ line.lead_time_days != null ? `${line.lead_time_days}d` : '—' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- COLLAPSIBLE 1: Call-Off Purchase Orders (Collapsed by Default, Flush Table) -->
        <BaseCollapsible
          v-model="callOffsOpen"
          title="Call-Off Purchase Orders"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note">{{ callOffsSummary }}</span>
          </template>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Purchase Order</th>
                  <th>Order Date</th>
                  <th>Buying Unit</th>
                  <th class="th-num">Grand Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="utilization.callOffPos.length === 0">
                  <td colspan="5" class="empty-table-cell">No Call-Off Purchase Orders raised yet.</td>
                </tr>
                <tr
                  v-for="po in utilization.callOffPos"
                  :key="po.id"
                  class="clickable-row"
                  @click="router.push(`/procurement/orders/${po.id}`)"
                >
                  <td class="td-lead cell-nowrap">
                    <span class="cell-primary tabular-nums">{{ po.order_number }}</span>
                  </td>
                  <td class="cell-nowrap">
                    <span class="cell-primary">{{ formatDisplayDate(po.order_date) }}</span>
                  </td>
                  <td class="cell-nowrap">
                    <span class="cell-muted">{{ po.unit_name }}</span>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums cell-strong">
                    <MoneyValue :value="formatCurrency(po.grand_total, po.currency_code)" />
                  </td>
                  <td class="cell-nowrap">
                    <BaseBadge :color="getPoStatusBadgeColor(po.status)" size="sm">
                      {{ getPoStatusLabel(po.status) }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- COLLAPSIBLE 2: Utilization Breakdown (Collapsed by Default, Flush Table) -->
        <BaseCollapsible
          v-model="breakdownOpen"
          title="Utilization Breakdown"
          :default-open="false"
          flush
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note">{{ breakdownSummary }}</span>
          </template>

          <div class="breakdown-tabs-bar">
            <UnderlineTabs
              v-model="breakdownTab"
              :tabs="breakdownTabs"
              :show-bottom-border="false"
              size="sm"
              color="brand"
            />
          </div>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">{{ breakdownTab === 'entity' ? 'Entity / Branch' : 'Procurement Unit' }}</th>
                  <th class="th-num">Call-Off POs</th>
                  <th class="th-num">Consumed Spend</th>
                  <th class="th-num">Open Pipeline</th>
                  <th class="th-num">Share</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="activeBreakdownRows.length === 0">
                  <td colspan="5" class="empty-table-cell">No utilization breakdown available yet.</td>
                </tr>
                <tr v-for="row in activeBreakdownRows" :key="row.key">
                  <td class="td-lead cell-nowrap">
                    <span class="cell-primary">{{ row.label }}</span>
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">{{ row.poCount }}</td>
                  <td class="td-num cell-nowrap tabular-nums cell-strong">
                    <MoneyValue :value="formatCurrency(row.consumedAmount, agreement.currency_code)" />
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">
                    <MoneyValue :value="formatCurrency(row.openPipelineAmount, agreement.currency_code)" />
                  </td>
                  <td class="td-num cell-nowrap tabular-nums">{{ row.sharePercent }}%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </BaseCollapsible>

        <!-- COLLAPSIBLE 3: Terms & Governance Rules (Collapsed by Default) -->
        <BaseCollapsible
          v-model="termsOpen"
          title="Terms & Governance Rules"
          :default-open="false"
          radius="md"
        >
          <template #header-right>
            <span class="collapsible-note">{{ termsSummary }}</span>
          </template>

          <div class="terms-grid">
            <div class="terms-block">
              <span class="kv-label">Call-Off Order Value Limits</span>
              <p class="prose-block tabular-nums">
                Min:
                <MoneyValue :value="agreement.minimum_call_off_amount != null ? formatCurrency(agreement.minimum_call_off_amount, agreement.currency_code) : 'None'" />
                · Max:
                <MoneyValue :value="agreement.maximum_call_off_amount != null ? formatCurrency(agreement.maximum_call_off_amount, agreement.currency_code) : 'None'" />
              </p>
            </div>
            <div class="terms-block">
              <span class="kv-label">Price Revision Policy</span>
              <p class="prose-block">
                {{
                  agreement.price_revision_allowed
                    ? agreement.price_revision_note || 'Allowed under agreed indexation.'
                    : 'Fixed unit prices for full agreement term.'
                }}
              </p>
            </div>
            <div class="terms-block terms-block--full">
              <span class="kv-label">Agreed Conditions &amp; Terms</span>
              <p class="prose-block">
                {{ stripHtml(agreement.terms) || 'Standard procurement framework terms apply.' }}
              </p>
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
                <span
                  v-if="idx < filteredActivityEntries.length - 1"
                  class="timeline-line"
                />
              </div>
              <div class="activity-body">
                <p class="activity-row-text">
                  {{ entry.actor }} {{ entry.text }} — {{ formatDisplayDate(entry.date) }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- RIGHT RAIL: ApprovalWorkflowRail strictly during Draft & Approved -->
      <ApprovalWorkflowRail
        v-if="showApprovalRail"
        v-model:collapsed="railCollapsed"
        v-model:resolution="approvalResolution"
        v-model:remark="approvalRemark"
        :can-decide="true"
        :decision-title="railDecisionTitle"
        :decision-description="railDecisionDescription"
        :resolution-options="approvalResolutionOptions"
        :resolution-error="approvalResolutionError"
        :destructive-resolutions="['cancelled']"
        :submitting="isSubmittingDecision"
        steps-title="Approval Steps"
        :steps="railSteps"
        @submit="handleSubmitDecision"
      />
    </div>

    <!-- RIGHT SLIDE-OVER DRAWER: Price Book Line Inspector -->
    <BaseDrawer
      v-model:show="showLineDrawer"
      position="right"
      width="680px"
      :title="inspectedLine ? `Line #${inspectedLine.line_number} — ${inspectedLine.description}` : 'Price Book Line'"
    >
      <template v-if="inspectedLine" #badge>
        <BaseBadge :color="inspectedLine.state === 'active' ? 'success' : 'gray'" size="sm">
          {{ inspectedLine.state === 'active' ? 'Active' : 'Inactive' }}
        </BaseBadge>
      </template>

      <div v-if="inspectedLine" class="drawer-stack">
        <div class="kv-grid-3">
          <div class="kv-item">
            <span class="kv-label">Agreed Unit Price</span>
            <span class="kv-value kv-strong tabular-nums">
              <MoneyValue :value="formatCurrency(inspectedLine.agreed_unit_price, agreement.currency_code)" /> /
              {{ inspectedLine.measurement_unit }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Committed Quantity</span>
            <span class="kv-value tabular-nums">
              {{
                inspectedLine.committed_quantity != null
                  ? `${formatNumber(inspectedLine.committed_quantity)} ${inspectedLine.measurement_unit}`
                  : 'Open'
              }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Consumed Quantity</span>
            <span class="kv-value tabular-nums">
              {{
                formatNumber(
                  utilization.lineStats[inspectedLine.id]?.consumedQty ?? inspectedLine.consumed_quantity
                )
              }}
              {{ inspectedLine.measurement_unit }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Price Break Min / Max</span>
            <span class="kv-value tabular-nums">
              {{ inspectedLine.minimum_quantity != null ? formatNumber(inspectedLine.minimum_quantity) : '0' }}
              –
              {{ inspectedLine.maximum_quantity != null ? formatNumber(inspectedLine.maximum_quantity) : '∞' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Lead Time</span>
            <span class="kv-value tabular-nums">
              {{ inspectedLine.lead_time_days != null ? `${inspectedLine.lead_time_days} days` : '—' }}
            </span>
          </div>
          <div class="kv-item">
            <span class="kv-label">Tax Rate</span>
            <span class="kv-value">
              {{
                inspectedLine.tax_rate_id
                  ? getTaxRateById(inspectedLine.tax_rate_id)?.label || `${inspectedLine.tax_rate_percent ?? 0}%`
                  : 'Untaxed (0%)'
              }}
            </span>
          </div>
        </div>

        <BaseCollapsible
          v-if="inspectedLine.product_id && getProductById(inspectedLine.product_id)"
          title="Catalog Product Reference"
          :default-open="false"
          surface="subtle"
        >
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Product Code</span>
              <span class="kv-value tabular-nums">{{ getProductById(inspectedLine.product_id)?.code }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Catalog Name</span>
              <span class="kv-value">{{ getProductById(inspectedLine.product_id)?.name }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Standard Unit Price</span>
              <span class="kv-value tabular-nums">
                <MoneyValue :value="formatCurrency( getProductById(inspectedLine.product_id)?.default_unit_price ?? 0, agreement.currency_code )" />
              </span>
            </div>
          </div>
        </BaseCollapsible>
      </div>
    </BaseDrawer>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb
      :items="[{ label: 'Framework Agreements', to: '/procurement/agreements' }, { label: 'Not Found' }]"
      :noMargin="true"
    />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="error"
        title="Framework Agreement Not Found"
        description="The requested framework agreement does not exist or has been removed."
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

.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}

.detail-layout--split {
  grid-template-columns: minmax(0, 1fr) 324px;
}

.detail-layout--collapsed {
  grid-template-columns: minmax(0, 1fr) 68px;
}

.dossier-column {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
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

.utilization-strip {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
  border-radius: 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.utilization-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.utilization-label {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.utilization-stats {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.utilization-track {
  height: 6px;
  border-radius: 999px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
  overflow: hidden;
}

.utilization-fill {
  height: 100%;
  border-radius: 999px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  transition: width 0.25s ease;
}

.utilization-fill.is-warning {
  background-color: var(--alias-color-background-warning-strong, #e17100);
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

.breakdown-tabs-bar {
  padding: 12px 24px;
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
  gap: 4px;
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

.drawer-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.drawer-stack .kv-grid-3 {
  border-top: none;
  padding-top: 0;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1080px) {
  .detail-layout--split,
  .detail-layout--collapsed {
    grid-template-columns: minmax(0, 1fr);
  }
  .kv-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 680px) {
  .kv-grid-3,
  .terms-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
