<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  ChevronDown, ChevronRight, MoreVertical,
  Check, PauseCircle, XCircle, ExternalLink,
  Filter, X, RotateCcw, BarChart3, Lock, FileText,
  Wallet, CreditCard, ShieldCheck, Layers
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import ApprovalWorkflowRail, {
  type ApprovalResolutionOption,
  type ApprovalStatusSummary,
  type ApprovalWorkflowStep
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseModal from '../../components/common/overlays/BaseModal.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import UnderlineTabs, { type UnderlineTabItem } from '../../components/common/navigation/UnderlineTabs.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import { approvalRoutesStore } from './procurementApprovalRouteData';

import {
  procurementPlansStore,
  getPlanVersions,
  getCurrentPlanVersion,
  getVersionLines,
  getPlanPeriodTypeLabel,
  getPlanStatusLabel,
  getPlanStatusBadgeColor,
  getPlanVersionStatusBadgeColor,
  getPlanLineStatusLabel,
  getPlanLineStatusBadgeColor,
  getBudgetCeiling,
  formatCurrencyETB,
  type ProcurementPlanVersionRecord,
  type ProcurementPlanVersionLineRecord,
  type PlanLineStatus
} from './procurementPlanData';

import {
  purchaseRequisitionsStore,
  purchaseRequisitionLinesStore,
  getDepartmentLabel,
  getEntityLabel,
  getRequisitionStatusLabel,
  getRequisitionStatusColor,
  type RequisitionStatus
} from './purchaseRequisitionData';

const route = useRoute();
const { toast } = useToast();

const planId = computed(() => Number(route.params.id));
const plan = computed(() => procurementPlansStore.value.find((p) => p.id === planId.value));
const versions = computed(() => (plan.value ? getPlanVersions(plan.value.id) : []));
const selectedVersionId = ref<string>('');

const initializeSelectedVersion = () => {
  if (!plan.value) return;
  // Show the revision awaiting a decision first, otherwise the version in force
  const pending = getPlanVersions(plan.value.id).find(
    (v) => v.superseded_at === null && v.plan_version_status_lookup_value_id === 'submitted'
  );
  const current = pending ?? getCurrentPlanVersion(plan.value.id);
  selectedVersionId.value = current ? String(current.id) : '';
};

watch(planId, initializeSelectedVersion, { immediate: true });

const orderedVersions = computed(() =>
  versions.value.slice().sort((a, b) => b.version_number - a.version_number)
);

const activeVersion = computed(() =>
  versions.value.find((v) => String(v.id) === selectedVersionId.value) || versions.value[0]
);

const selectVersion = (versionId: number) => {
  selectedVersionId.value = String(versionId);
};

const versionLines = computed(() =>
  activeVersion.value ? getVersionLines(activeVersion.value.id) : []
);

const totalEstimated = computed(() =>
  versionLines.value.reduce((sum, l) => sum + (Number(l.estimated_amount) || 0), 0)
);

const totalActual = computed(() =>
  versionLines.value.reduce((sum, l) => sum + (Number(l.actual_amount) || 0), 0)
);

// ─── Post-Approval Budget Utilization & Execution Progress ───────────────────
const isExecutionActive = computed(() =>
  Boolean(
    plan.value &&
      ['approved', 'revised', 'closed'].includes(plan.value.plan_status_lookup_value_id)
  )
);

const totalOpenPipeline = computed(() =>
  versionLines.value.reduce((sum, l) => {
    const inFlightQty = Math.max(
      0,
      Math.max(Number(l.requisitioned_quantity) || 0, Number(l.ordered_quantity) || 0) -
        (Number(l.received_quantity) || 0)
    );
    return sum + inFlightQty * (Number(l.estimated_unit_price) || 0);
  }, 0)
);

const totalCommittedAndSpent = computed(() => totalActual.value + totalOpenPipeline.value);

const remainingBudget = computed(() => totalEstimated.value - totalActual.value);

const spentPercent = computed(() =>
  totalEstimated.value > 0 ? Number(((totalActual.value / totalEstimated.value) * 100).toFixed(1)) : 0
);

const committedPercent = computed(() =>
  totalEstimated.value > 0
    ? Number(((totalCommittedAndSpent.value / totalEstimated.value) * 100).toFixed(1))
    : 0
);

const barSpentWidth = computed(() => Math.min(100, Math.max(0, spentPercent.value)));

const barPipelineWidth = computed(() => {
  if (totalEstimated.value <= 0) return 0;
  const rawPipe = (totalOpenPipeline.value / totalEstimated.value) * 100;
  return Math.min(Math.max(0, 100 - barSpentWidth.value), Math.max(0, rawPipe));
});

const budgetHealth = computed<{
  label: string;
  color: 'success' | 'warning' | 'error';
  fillClass: string;
}>(() => {
  if (spentPercent.value > 100) {
    return { label: 'Over Plan', color: 'error', fillClass: 'fill-brand' };
  }
  if (committedPercent.value >= 80) {
    return { label: 'Nearing Limit', color: 'warning', fillClass: 'fill-brand' };
  }
  return { label: 'On Track', color: 'success', fillClass: 'fill-brand' };
});

const linkedBudgetCeiling = computed(() => getBudgetCeiling(plan.value?.budget_id));

const getLineUtilizationPct = (line: ProcurementPlanVersionLineRecord): number => {
  if (!line.estimated_amount || line.estimated_amount <= 0) return 0;
  return Math.round(((Number(line.actual_amount) || 0) / line.estimated_amount) * 100);
};

const getLineProgressFillClass = (_pct: number): string => 'fill-brand';

// ─── 2-Tab Detail Architecture (Tab 1: Progress [Approved Only] | Tab 2: Plan Details) ──
type PlanDetailTabId = 'progress' | 'details';
const activeDetailTab = ref<PlanDetailTabId>('details');

const detailTabs = computed<BaseTabItem<PlanDetailTabId>[]>(() => [
  {
    id: 'progress',
    label: 'Progress',
    icon: isExecutionActive.value ? BarChart3 : Lock,
    disabled: !isExecutionActive.value,
    tooltip: !isExecutionActive.value
      ? 'Available once this procurement plan is approved'
      : 'Budget utilization, organizational breakdown, and requisition drawdowns'
  },
  {
    id: 'details',
    label: 'Details',
    icon: FileText
  }
]);

// ─── Linked Downstream Requisitions ("Who Took What") ────────────────────────
interface PlanRequisitionDrawdown {
  key: string;
  prId: number;
  prNumber: string;
  prTitle: string;
  status: RequisitionStatus;
  departmentId: string | null;
  departmentName: string;
  entityId: string;
  entityName: string;
  planLineId: number;
  planLineNumber: number;
  planLineName: string;
  planLineCategory: string;
  planLineDeptKey: string;
  qtyTaken: number;
  uom: string;
  amount: number;
  requiredDate: string;
}

const linkedDrawdowns = computed<PlanRequisitionDrawdown[]>(() => {
  if (!plan.value || versionLines.value.length === 0) return [];
  const codeToLine = new Map<string, ProcurementPlanVersionLineRecord>();
  versionLines.value.forEach((line) => {
    if (line.plan_line_code) codeToLine.set(line.plan_line_code, line);
    codeToLine.set(line.uuid, line);
  });

  const prMap = new Map(purchaseRequisitionsStore.value.map((r) => [r.id, r]));
  const rows: PlanRequisitionDrawdown[] = [];

  purchaseRequisitionLinesStore.value.forEach((prLine) => {
    if (!prLine.procurement_plan_version_line_id) return;
    const matchedPlanLine = codeToLine.get(prLine.procurement_plan_version_line_id);
    if (!matchedPlanLine) return;
    const pr = prMap.get(prLine.purchase_requisition_id);
    if (!pr || pr.type_lookup_value_id === 'planning_need') return;
    if (pr.requisition_status_lookup_value_id === 'cancelled' || pr.requisition_status_lookup_value_id === 'rejected') {
      return;
    }

    const qtyTaken = prLine.approved_quantity ?? prLine.requested_quantity;
    rows.push({
      key: `${pr.id}-${prLine.id}`,
      prId: pr.id,
      prNumber: pr.requisition_number,
      prTitle: pr.title,
      status: pr.requisition_status_lookup_value_id,
      departmentId: pr.organization_unit_id,
      departmentName: pr.organization_unit_id ? getDepartmentLabel(pr.organization_unit_id) : 'Entity-Wide',
      entityId: pr.entity_id,
      entityName: getEntityLabel(pr.entity_id),
      planLineId: matchedPlanLine.id,
      planLineNumber: matchedPlanLine.line_number,
      planLineName: matchedPlanLine.product_name,
      planLineCategory: matchedPlanLine.category_name,
      planLineDeptKey: matchedPlanLine.organization_unit_id || '__entity_wide__',
      qtyTaken,
      uom: (prLine.measurement_id || matchedPlanLine.measurement_id || '').toUpperCase(),
      amount: prLine.estimated_amount,
      requiredDate: prLine.required_date || pr.required_date
    });
  });

  return rows;
});

const getLineDrawdowns = (lineId: number): PlanRequisitionDrawdown[] =>
  linkedDrawdowns.value.filter((d) => d.planLineId === lineId);

const activeDrawingLinesCount = computed(() =>
  versionLines.value.filter(
    (l) =>
      (Number(l.actual_amount) || 0) > 0 ||
      (Number(l.requisitioned_quantity) || 0) > 0 ||
      (Number(l.ordered_quantity) || 0) > 0
  ).length
);

// ─── Dynamic Utilization Breakdown (Adapts to Department / Entity / Category) ─
type BreakdownMode = 'department' | 'entity' | 'category';
const activeBreakdownMode = ref<BreakdownMode>('department');
const selectedBreakdownKey = ref<string | null>(null);

const hasDepartmentAssignments = computed(() =>
  versionLines.value.some((l) => Boolean(l.organization_unit_id))
);

const distinctEntityCount = computed(() => {
  const set = new Set<string>();
  if (plan.value?.entity_name) set.add(plan.value.entity_name);
  linkedDrawdowns.value.forEach((d) => {
    if (d.entityName && d.entityName !== '—') set.add(d.entityName);
  });
  return set.size;
});

const breakdownModeTabs = computed<UnderlineTabItem<BreakdownMode>[]>(() => {
  const tabs: UnderlineTabItem<BreakdownMode>[] = [];
  if (hasDepartmentAssignments.value) {
    tabs.push({ id: 'department', label: 'By Department' });
  }
  if (distinctEntityCount.value > 1 || !hasDepartmentAssignments.value) {
    tabs.push({ id: 'entity', label: 'By Entity' });
  }
  tabs.push({ id: 'category', label: 'By Category' });
  return tabs;
});

const resolveDefaultBreakdownMode = (): BreakdownMode => {
  if (hasDepartmentAssignments.value) return 'department';
  if (distinctEntityCount.value > 1) return 'entity';
  return 'category';
};

watch(
  planId,
  () => {
    activeDetailTab.value = isExecutionActive.value ? 'progress' : 'details';
    activeBreakdownMode.value = resolveDefaultBreakdownMode();
    selectedBreakdownKey.value = null;
  },
  { immediate: true }
);

watch(isExecutionActive, (active, prev) => {
  if (!active && activeDetailTab.value === 'progress') {
    activeDetailTab.value = 'details';
  } else if (active && prev === false) {
    activeDetailTab.value = 'progress';
    activeBreakdownMode.value = resolveDefaultBreakdownMode();
  }
});

watch(activeBreakdownMode, () => {
  selectedBreakdownKey.value = null;
});

interface UtilizationBreakdownItem {
  key: string;
  label: string;
  meta: string;
  plannedAmount: number;
  spentAmount: number;
  pipelineAmount: number;
  remainingAmount: number;
  pct: number;
  pipelinePct: number;
  sharePct: number;
  isDrawdownOnly?: boolean;
}

const breakdownItems = computed<UtilizationBreakdownItem[]>(() => {
  if (!plan.value) return [];
  const mode = activeBreakdownMode.value;
  const planTotal = totalEstimated.value;

  if (mode === 'entity' && distinctEntityCount.value > 1 && linkedDrawdowns.value.length > 0) {
    // Multi-entity drawdown breakdown across participating entities
    const byEntity = new Map<
      string,
      { label: string; amount: number; prCount: number; lineIds: Set<number> }
    >();
    linkedDrawdowns.value.forEach((d) => {
      const existing = byEntity.get(d.entityName) || {
        label: d.entityName,
        amount: 0,
        prCount: 0,
        lineIds: new Set<number>()
      };
      existing.amount += d.amount;
      existing.prCount += 1;
      existing.lineIds.add(d.planLineId);
      byEntity.set(d.entityName, existing);
    });
    const totalDrawn = Array.from(byEntity.values()).reduce((s, e) => s + e.amount, 0);
    return Array.from(byEntity.entries())
      .map(([key, e]) => {
        const sharePct = totalDrawn > 0 ? Math.round((e.amount / totalDrawn) * 100) : 0;
        const pctOfPlan = planTotal > 0 ? Number(((e.amount / planTotal) * 100).toFixed(1)) : 0;
        return {
          key,
          label: e.label,
          meta: `${e.prCount} PR${e.prCount === 1 ? '' : 's'} across ${e.lineIds.size} plan line${e.lineIds.size === 1 ? '' : 's'}`,
          plannedAmount: planTotal,
          spentAmount: e.amount,
          pipelineAmount: 0,
          remainingAmount: Math.max(0, planTotal - e.amount),
          pct: sharePct,
          pipelinePct: 0,
          sharePct: pctOfPlan,
          isDrawdownOnly: true
        };
      })
      .sort((a, b) => b.spentAmount - a.spentAmount);
  }

  const buckets = new Map<
    string,
    {
      label: string;
      planned: number;
      spent: number;
      pipeline: number;
      totalLines: number;
      activeLines: number;
      prCount: number;
    }
  >();

  versionLines.value.forEach((l) => {
    let key = '';
    let label = '';
    if (mode === 'department') {
      key = l.organization_unit_id || '__entity_wide__';
      label = l.organization_unit_id ? l.organization_unit_name : 'Entity-Wide (Shared)';
    } else if (mode === 'entity') {
      key = plan.value?.entity_name || `Entity #${l.entity_id}`;
      label = key;
    } else {
      key = l.category_name || 'Uncategorized';
      label = key;
    }

    const inFlightQty = Math.max(
      0,
      Math.max(Number(l.requisitioned_quantity) || 0, Number(l.ordered_quantity) || 0) -
        (Number(l.received_quantity) || 0)
    );
    const pipeline = inFlightQty * (Number(l.estimated_unit_price) || 0);
    const isLineActive =
      (Number(l.actual_amount) || 0) > 0 ||
      (Number(l.requisitioned_quantity) || 0) > 0 ||
      (Number(l.ordered_quantity) || 0) > 0;
    const linePrs = getLineDrawdowns(l.id).length;

    const prev = buckets.get(key) || {
      label,
      planned: 0,
      spent: 0,
      pipeline: 0,
      totalLines: 0,
      activeLines: 0,
      prCount: 0
    };
    prev.planned += Number(l.estimated_amount) || 0;
    prev.spent += Number(l.actual_amount) || 0;
    prev.pipeline += pipeline;
    prev.totalLines += 1;
    if (isLineActive) prev.activeLines += 1;
    prev.prCount += linePrs;
    buckets.set(key, prev);
  });

  return Array.from(buckets.entries())
    .map(([key, b]) => {
      const pct = b.planned > 0 ? Math.round((b.spent / b.planned) * 100) : 0;
      const pipePct =
        b.planned > 0
          ? Math.min(Math.max(0, 100 - Math.min(100, pct)), Math.round((b.pipeline / b.planned) * 100))
          : 0;
      const sharePct = planTotal > 0 ? Math.round((b.planned / planTotal) * 100) : 0;
      const prLabel = b.prCount > 0 ? ` • ${b.prCount} PR${b.prCount === 1 ? '' : 's'}` : '';
      return {
        key,
        label: b.label,
        meta: `${b.activeLines} of ${b.totalLines} line${b.totalLines === 1 ? '' : 's'} active${prLabel}`,
        plannedAmount: b.planned,
        spentAmount: b.spent,
        pipelineAmount: b.pipeline,
        remainingAmount: b.planned - b.spent,
        pct,
        pipelinePct: pipePct,
        sharePct
      };
    })
    .sort((a, b) => b.plannedAmount - a.plannedAmount);
});

const breakdownHeading = computed(() => {
  if (activeBreakdownMode.value === 'department') return 'Utilization by Department';
  if (activeBreakdownMode.value === 'entity') return 'Utilization by Entity';
  return 'Utilization by Category';
});

const breakdownScopeBadge = computed<{ label: string; color: 'blue' | 'indigo' }>(() => {
  if (hasDepartmentAssignments.value) {
    const deptCount = new Set(
      versionLines.value.map((l) => l.organization_unit_id || '__entity_wide__')
    ).size;
    return {
      label: `${deptCount} Department${deptCount === 1 ? '' : 's'}`,
      color: 'blue'
    };
  }
  return {
    label: 'Entity-Wide Plan',
    color: 'indigo'
  };
});

const selectedBreakdownLabel = computed(
  () => breakdownItems.value.find((item) => item.key === selectedBreakdownKey.value)?.label ?? null
);

const toggleBreakdownFilter = (key: string) => {
  selectedBreakdownKey.value = selectedBreakdownKey.value === key ? null : key;
};

const filteredProgressLines = computed(() => {
  if (!selectedBreakdownKey.value) return versionLines.value;
  const key = selectedBreakdownKey.value;
  if (activeBreakdownMode.value === 'department') {
    return versionLines.value.filter((l) => (l.organization_unit_id || '__entity_wide__') === key);
  }
  if (activeBreakdownMode.value === 'category') {
    return versionLines.value.filter((l) => (l.category_name || 'Uncategorized') === key);
  }
  if (activeBreakdownMode.value === 'entity' && distinctEntityCount.value > 1) {
    const lineIds = new Set(
      linkedDrawdowns.value.filter((d) => d.entityName === key).map((d) => d.planLineId)
    );
    return versionLines.value.filter((l) => lineIds.has(l.id));
  }
  return versionLines.value;
});

const filteredDrawdowns = computed(() => {
  if (!selectedBreakdownKey.value) return linkedDrawdowns.value;
  const key = selectedBreakdownKey.value;
  if (activeBreakdownMode.value === 'department') {
    return linkedDrawdowns.value.filter((d) => d.planLineDeptKey === key);
  }
  if (activeBreakdownMode.value === 'category') {
    return linkedDrawdowns.value.filter((d) => d.planLineCategory === key);
  }
  return linkedDrawdowns.value.filter((d) => d.entityName === key);
});

const utilizationScopeSummary = computed(() => {
  if (hasDepartmentAssignments.value) {
    const deptCount = new Set(
      versionLines.value.filter((l) => l.organization_unit_id).map((l) => l.organization_unit_id)
    ).size;
    const prText =
      linkedDrawdowns.value.length > 0
        ? ` • ${linkedDrawdowns.value.length} PR${linkedDrawdowns.value.length === 1 ? '' : 's'}`
        : '';
    return `${deptCount} dept${deptCount === 1 ? '' : 's'}${prText}`;
  }
  const catCount = new Set(versionLines.value.map((l) => l.category_name)).size;
  return `Entity-Wide • ${catCount} categor${catCount === 1 ? 'y' : 'ies'}`;
});

const isOverviewOpen = ref(false);
const isNotesOpen = ref(false);
const expandedLineId = ref<number | null>(null);

const toggleLineExpand = (lineId: number) => {
  expandedLineId.value = expandedLineId.value === lineId ? null : lineId;
};

const planAuthorName = computed(() => {
  const latest = orderedVersions.value[0];
  return latest?.revised_by || 'Procurement Planner';
});

const isOverLinkedBudget = computed(
  () => linkedBudgetCeiling.value !== null && totalEstimated.value > linkedBudgetCeiling.value
);

// ─── Dynamic Procurement Plan Approval Workflow Resolution (PPLN via Document) ─
interface PlanApproverStage {
  id: string;
  title: string;
  approverName: string;
  approverRole: string;
}

const matchedApprovalRoute = computed(() => {
  if (!plan.value) return null;
  const amount = totalEstimated.value;
  const candidates = approvalRoutesStore.value
    .filter(
      (r) =>
        r.state === 'active' &&
        r.document_type_id === 'PPLN' &&
        amount >= r.minimum_amount &&
        (r.maximum_amount === null || amount <= r.maximum_amount)
    )
    .sort((a, b) => a.priority - b.priority);
  return candidates[0] ?? null;
});

const requiresExecutiveSignOff = computed(
  () => matchedApprovalRoute.value?.workflow_id === 402 || totalEstimated.value > 1000000
);

const planApprovalLadder = computed<PlanApproverStage[]>(() => {
  const base: PlanApproverStage[] = [
    {
      id: 'unit-head',
      title: 'Procurement Unit Head',
      approverName: 'Yonas Alemu',
      approverRole: 'Head of Procurement'
    },
    {
      id: 'finance-director',
      title: 'Finance & Budget Review',
      approverName: 'Hanna Girma',
      approverRole: 'Finance & Budget Director'
    }
  ];
  if (requiresExecutiveSignOff.value) {
    base.push({
      id: 'executive-gm',
      title: 'Executive Sign-Off',
      approverName: 'Dawit Mekonnen',
      approverRole: 'General Manager'
    });
  }
  return base;
});

// Tracks completed approval stage index per plan during interactive review
const completedStageCountByPlan = ref<Record<number, number>>({});
const stageRemarksByPlan = ref<Record<string, { remark?: string; date: string }>>({});

const completedStageCount = computed(() => {
  if (!plan.value) return 0;
  return completedStageCountByPlan.value[plan.value.id] ?? 0;
});

const activeApproverStage = computed<PlanApproverStage | null>(() => {
  if (!isPendingApproval.value) return null;
  return planApprovalLadder.value[completedStageCount.value] ?? planApprovalLadder.value[0] ?? null;
});

const resolvedWorkflowLabel = computed(() => {
  if (matchedApprovalRoute.value) {
    return `WF-${matchedApprovalRoute.value.workflow_id} · ${matchedApprovalRoute.value.workflow_name}`;
  }
  return requiresExecutiveSignOff.value
    ? 'WF-402 · Executive Plan Approval (Unit Head + Finance + GM)'
    : 'WF-401 · Standard Plan Approval (Unit Head + Finance Director)';
});

const decisionDescriptionText = computed(() => {
  if (!activeApproverStage.value) {
    return 'Review planned lines and budget alignment before submitting your decision.';
  }
  const idx = completedStageCount.value + 1;
  const total = planApprovalLadder.value.length;
  return `Stage ${idx} of ${total} — ${activeApproverStage.value.approverName} (${activeApproverStage.value.approverRole}). Enter optional remarks before deciding.`;
});

const handleSubmitDraftPlan = () => {
  if (!plan.value || plan.value.plan_status_lookup_value_id !== 'draft') return;
  plan.value.plan_status_lookup_value_id = 'submitted';
  completedStageCountByPlan.value[plan.value.id] = 0;
  const firstApprover = planApprovalLadder.value[0];
  toast.success(
    `${plan.value.plan_number} submitted to ${firstApprover?.approverName ?? 'Procurement Unit Head'} for approval.`
  );
};

// ─── Authoritative ApprovalWorkflowRail State ────────────────────────────────
const isPendingApproval = computed(() =>
  Boolean(
    plan.value &&
      ['submitted', 'returned', 'revised'].includes(plan.value.plan_status_lookup_value_id)
  )
);
const isFocusMode = ref(false);
const approvalResolution = ref<string>('');
const approvalRemark = ref('');
const lastDecisionRemark = ref('');
const approvalResolutionError = ref<string | undefined>(undefined);
const isSubmittingDecision = ref(false);

const approvalResolutionOptions: ApprovalResolutionOption[] = [
  { value: 'approved', label: 'Approve Stage / Plan' },
  { value: 'returned', label: 'Return for Revision' },
  { value: 'rejected', label: 'Reject Procurement Plan' }
];

const formatVersionStatusLabel = (status: string): string => {
  if (status === 'approved') return 'Approved';
  if (status === 'rejected') return 'Rejected';
  return 'Submitted';
};

const handleFocusModeChange = (collapsed: boolean) => {
  isFocusMode.value = collapsed;
};

const approvalStatusSummary = computed<ApprovalStatusSummary | null>(() => {
  if (!plan.value || isPendingApproval.value) return null;
  const status = plan.value.plan_status_lookup_value_id;
  const latestVer = orderedVersions.value[0];
  const finalApprover = planApprovalLadder.value[planApprovalLadder.value.length - 1];

  if (status === 'approved') {
    return {
      variant: 'approved',
      sectionTitle: 'Approval Completed',
      sectionDescription:
        'This procurement plan is signed off and active for downstream requisition drawdown.',
      sealHeading: 'Plan Approved',
      sealMeta: plan.value.approved_at
        ? `Approved ${formatDisplayDate(plan.value.approved_at)}`
        : 'Approved',
      signatoryName: finalApprover?.approverName ?? 'Hanna Girma',
      signatoryRole: finalApprover?.approverRole ?? 'Finance & Budget Director',
      quote: lastDecisionRemark.value || undefined
    };
  }

  if (status === 'rejected') {
    const rejector =
      planApprovalLadder.value[completedStageCount.value] ?? finalApprover;
    return {
      variant: 'rejected',
      sectionTitle: 'Plan Rejected',
      sectionDescription: 'This procurement plan was rejected during approval sign-off.',
      sealHeading: 'Rejected',
      sealMeta: latestVer ? formatDisplayDate(latestVer.revised_at) : undefined,
      signatoryName: rejector?.approverName ?? 'Hanna Girma',
      signatoryRole: rejector?.approverRole ?? 'Finance & Budget Director',
      quote: lastDecisionRemark.value || undefined
    };
  }

  if (status === 'closed') {
    return {
      variant: 'approved',
      sectionTitle: 'Plan Closed',
      sectionDescription: 'The coverage window for this procurement plan has concluded.',
      sealHeading: 'Plan Closed',
      sealMeta: `Ended ${formatDisplayDate(plan.value.period_end)}`
    };
  }


  return {
    variant: 'waiting',
    sectionTitle: 'Pending Submission',
    sectionDescription:
      'Saved as a draft. Click Submit at the top right to route this plan through its approval ladder.',
    sealHeading: 'Draft Plan',
    sealMeta: latestVer
      ? `Baseline v${latestVer.version_number} • ${formatDisplayDate(latestVer.revised_at)}`
      : undefined
  };
});

const approvalSteps = computed<ApprovalWorkflowStep[]>(() => {
  if (!plan.value) return [];
  const latestVer = orderedVersions.value[0];
  const steps: ApprovalWorkflowStep[] = [
    {
      id: 'prepared',
      title:
        latestVer && latestVer.version_number > 0
          ? `Revision v${latestVer.version_number} Submitted`
          : 'Baseline Plan Prepared (v0)',
      subtitle: `${planAuthorName.value} · Procurement Planner`,
      timestamp: latestVer ? formatDisplayDate(latestVer.revised_at) : undefined,
      remarks: latestVer?.reason || undefined,
      state: plan.value.plan_status_lookup_value_id === 'draft' ? 'active' : 'done'
    }
  ];

  const status = plan.value.plan_status_lookup_value_id;
  const ladder = planApprovalLadder.value;
  const doneCount = completedStageCount.value;

  ladder.forEach((stage, idx) => {
    const meta = stageRemarksByPlan.value[`${plan.value!.id}-${stage.id}`];
    if (status === 'approved' || status === 'closed') {
      steps.push({
        id: stage.id,
        title: stage.title,
        subtitle: `${stage.approverName} · ${stage.approverRole}`,
        timestamp:
          meta?.date ||
          (plan.value!.approved_at ? formatDisplayDate(plan.value!.approved_at) : undefined),
        remarks:
          meta?.remark ||
          (idx === ladder.length - 1 ? lastDecisionRemark.value || undefined : undefined),
        state: 'done'
      });
    } else if (status === 'rejected' || status === 'returned') {
      const state = idx < doneCount ? 'done' : idx === doneCount ? 'error' : 'queued';
      steps.push({
        id: stage.id,
        title: stage.title,
        subtitle: `${stage.approverName} · ${stage.approverRole}`,
        timestamp: meta?.date,
        remarks: idx === doneCount ? lastDecisionRemark.value || undefined : meta?.remark,
        state
      });
    } else if (status === 'submitted' || status === 'revised') {
      const state = idx < doneCount ? 'done' : idx === doneCount ? 'active' : 'queued';
      steps.push({
        id: stage.id,
        title: stage.title,
        subtitle: `${stage.approverName} · ${stage.approverRole}`,
        timestamp: meta?.date,
        remarks: meta?.remark,
        state
      });
    } else {
      steps.push({
        id: stage.id,
        title: stage.title,
        subtitle: `${stage.approverName} · ${stage.approverRole}`,
        state: 'queued'
      });
    }
  });

  return steps;
});

const handleSubmitApprovalDecision = () => {
  if (!plan.value) return;
  approvalResolutionError.value = undefined;
  if (!approvalResolution.value) {
    approvalResolutionError.value = 'Please select a resolution.';
    toast.error('Please select an approval resolution.');
    return;
  }
  isSubmittingDecision.value = true;
  const chosen = approvalResolution.value as 'approved' | 'returned' | 'rejected';
  const enteredRemark = approvalRemark.value.trim();
  const todayStamp = formatDisplayDate(new Date().toISOString().slice(0, 10));

  setTimeout(() => {
    isSubmittingDecision.value = false;
    if (!plan.value) return;
    const ladder = planApprovalLadder.value;
    const idx = completedStageCount.value;
    const currentStage = ladder[idx];

    if (chosen === 'approved') {
      if (currentStage) {
        stageRemarksByPlan.value[`${plan.value.id}-${currentStage.id}`] = {
          remark: enteredRemark || undefined,
          date: todayStamp
        };
      }
      const nextIdx = idx + 1;
      if (nextIdx < ladder.length) {
        completedStageCountByPlan.value[plan.value.id] = nextIdx;
        const nextStage = ladder[nextIdx];
        toast.success(
          `${currentStage?.title ?? 'Stage'} signed off. Routed to ${nextStage.approverName} (${nextStage.approverRole}).`
        );
      } else {
        completedStageCountByPlan.value[plan.value.id] = ladder.length;
        plan.value.plan_status_lookup_value_id = 'approved';
        lastDecisionRemark.value = enteredRemark;
        plan.value.approved_at = new Date().toISOString().slice(0, 16).replace('T', ' ');
        if (activeVersion.value) {
          const approvedId = activeVersion.value.id;
          activeVersion.value.plan_version_status_lookup_value_id = 'approved';
          versions.value.forEach((v) => {
            if (v.id !== approvedId && v.superseded_at === null) {
              v.superseded_at = new Date().toISOString().slice(0, 10);
            }
          });
        }
        versionLines.value.forEach((l) => {
          if (l.plan_line_status_lookup_value_id === 'pending') {
            l.plan_line_status_lookup_value_id = 'approved';
          }
        });
        toast.success(`${plan.value.plan_number} fully approved — Progress tab unlocked.`);
      }
    } else if (chosen === 'returned') {
      plan.value.plan_status_lookup_value_id = 'returned';
      lastDecisionRemark.value = enteredRemark;
      toast.warning(`${plan.value.plan_number} returned for revision.`);
    } else {
      const rejected = activeVersion.value;
      const inForce = versions.value.find(
        (v) => v.id !== rejected?.id && v.superseded_at === null && v.plan_version_status_lookup_value_id === 'approved'
      );
      lastDecisionRemark.value = enteredRemark;
      if (rejected) {
        rejected.plan_version_status_lookup_value_id = 'rejected';
      }
      if (rejected && inForce) {
        // Rejecting a revision leaves the approved plan in force
        rejected.superseded_at = new Date().toISOString().slice(0, 10);
        plan.value.plan_status_lookup_value_id = 'approved';
        completedStageCountByPlan.value[plan.value.id] = planApprovalLadder.value.length;
        selectedVersionId.value = String(inForce.id);
        toast.error(`Revision v${rejected.version_number} rejected. v${inForce.version_number} stays in force.`);
      } else {
        plan.value.plan_status_lookup_value_id = 'rejected';
        toast.error(`${plan.value.plan_number} has been rejected.`);
      }
    }
    approvalResolution.value = '';
    approvalRemark.value = '';
  }, 250);
};

// ─── Activity Log State (Figma 10679:31692) ──────────────────────────────────
const activityFilterStatus = ref<'all' | 'approved' | 'submitted' | 'rejected'>('all');

const filteredActivityVersions = computed(() => {
  return orderedVersions.value.filter((v) => {
    if (
      activityFilterStatus.value !== 'all' &&
      v.plan_version_status_lookup_value_id !== activityFilterStatus.value
    ) {
      return false;
    }
    return true;
  });
});

const activityFilterItems = computed<DropdownMenuItem[]>(() => [
  { key: 'section-status', sectionLabel: 'Filter by Version Status' },
  {
    key: 'all',
    label: 'All Statuses',
    selected: activityFilterStatus.value === 'all',
    onClick: () => {
      activityFilterStatus.value = 'all';
    }
  },
  {
    key: 'approved',
    label: 'Approved Only',
    selected: activityFilterStatus.value === 'approved',
    onClick: () => {
      activityFilterStatus.value = 'approved';
    }
  },
  {
    key: 'submitted',
    label: 'Submitted Only',
    selected: activityFilterStatus.value === 'submitted',
    onClick: () => {
      activityFilterStatus.value = 'submitted';
    }
  },
  {
    key: 'rejected',
    label: 'Rejected Only',
    selected: activityFilterStatus.value === 'rejected',
    onClick: () => {
      activityFilterStatus.value = 'rejected';
    }
  }
]);

const activityMoreItems = computed<DropdownMenuItem[]>(() => {
  const items: DropdownMenuItem[] = [];
  if (orderedVersions.value.length > 0) {
    items.push({
      key: 'latest-preview',
      label: 'See Latest Change Preview',
      icon: ExternalLink,
      onClick: () => openChangePreview(orderedVersions.value[0])
    });
    items.push({ key: 'div-1', divider: true });
  }
  items.push({
    key: 'reset-filter',
    label: 'Reset Filter',
    icon: RotateCcw,
    disabled: activityFilterStatus.value === 'all',
    onClick: () => {
      activityFilterStatus.value = 'all';
    }
  });
  return items;
});

const getLineActionItems = (line: ProcurementPlanVersionLineRecord): DropdownMenuItem[] => [
  {
    key: 'approve',
    label: 'Approve',
    icon: Check,
    onClick: () => updateLineStatus(line, 'approved')
  },
  {
    key: 'hold',
    label: 'Hold',
    icon: PauseCircle,
    onClick: () => openLineDecisionModal(line, 'on_hold')
  },
  { key: 'div', divider: true },
  {
    key: 'reject',
    label: 'Reject',
    icon: XCircle,
    destructive: true,
    onClick: () => openLineDecisionModal(line, 'rejected')
  }
];

// ─── Line Decision Modal (ProcurementPlanVersionLine.decision_note) ──────────
const showLineDecisionModal = ref(false);
const lineDecisionTarget = ref<ProcurementPlanVersionLineRecord | null>(null);
const lineDecisionAction = ref<'on_hold' | 'rejected'>('on_hold');
const lineDecisionNote = ref('');
const lineDecisionError = ref<string | undefined>(undefined);

const openLineDecisionModal = (
  line: ProcurementPlanVersionLineRecord,
  action: 'on_hold' | 'rejected'
) => {
  lineDecisionTarget.value = line;
  lineDecisionAction.value = action;
  lineDecisionNote.value = line.decision_note || '';
  lineDecisionError.value = undefined;
  showLineDecisionModal.value = true;
};

const handleConfirmLineDecision = () => {
  const line = lineDecisionTarget.value;
  if (!line) return;
  const trimmed = lineDecisionNote.value.trim();
  if (lineDecisionAction.value === 'rejected' && !trimmed) {
    lineDecisionError.value = 'Decision note is required when rejecting a planned line.';
    toast.error('Please enter a decision note explaining why this line is rejected.');
    return;
  }
  line.plan_line_status_lookup_value_id = lineDecisionAction.value;
  line.decision_note = trimmed;
  showLineDecisionModal.value = false;
  toast.success(
    `Line #${line.line_number} (${line.product_name}) marked as ${getPlanLineStatusLabel(lineDecisionAction.value)}.`
  );
};

// ─── Change Preview Modal State ───────────────────────────────────────────────
const previewTargetVersion = ref<ProcurementPlanVersionRecord | null>(null);

const previewPreviousVersion = computed(() => {
  if (!previewTargetVersion.value) return null;
  const idx = orderedVersions.value.findIndex((v) => v.id === previewTargetVersion.value!.id);
  if (idx === -1 || idx + 1 >= orderedVersions.value.length) return null;
  return orderedVersions.value[idx + 1];
});

interface VersionDiffRow {
  key: string;
  itemName: string;
  changeType: 'Added' | 'Modified' | 'Removed' | 'Unchanged';
  prevQty: number | null;
  prevPrice: number | null;
  prevAmount: number | null;
  currQty: number | null;
  currPrice: number | null;
  currAmount: number | null;
  deltaAmount: number;
}

const previewDiffRows = computed<VersionDiffRow[]>(() => {
  if (!previewTargetVersion.value) return [];
  const currLines = getVersionLines(previewTargetVersion.value.id);
  const prevLines = previewPreviousVersion.value
    ? getVersionLines(previewPreviousVersion.value.id)
    : [];

  const rows: VersionDiffRow[] = [];
  const matchedPrevIds = new Set<number>();

  currLines.forEach((curr) => {
    const match =
      prevLines.find((p) => curr.carried_from_line_id && p.id === curr.carried_from_line_id) ||
      prevLines.find(
        (p) =>
          !matchedPrevIds.has(p.id) &&
          ((curr.product_id && p.product_id === curr.product_id) ||
            p.description === curr.description)
      );

    if (match) {
      matchedPrevIds.add(match.id);
      const changed =
        match.planned_quantity !== curr.planned_quantity ||
        match.estimated_unit_price !== curr.estimated_unit_price;
      rows.push({
        key: `curr-${curr.id}`,
        itemName: curr.product_name || curr.description,
        changeType: changed ? 'Modified' : 'Unchanged',
        prevQty: match.planned_quantity,
        prevPrice: match.estimated_unit_price,
        prevAmount: match.estimated_amount,
        currQty: curr.planned_quantity,
        currPrice: curr.estimated_unit_price,
        currAmount: curr.estimated_amount,
        deltaAmount: curr.estimated_amount - match.estimated_amount
      });
    } else {
      rows.push({
        key: `curr-${curr.id}`,
        itemName: curr.product_name || curr.description,
        changeType: 'Added',
        prevQty: null,
        prevPrice: null,
        prevAmount: null,
        currQty: curr.planned_quantity,
        currPrice: curr.estimated_unit_price,
        currAmount: curr.estimated_amount,
        deltaAmount: curr.estimated_amount
      });
    }
  });

  prevLines.forEach((prev) => {
    if (!matchedPrevIds.has(prev.id)) {
      rows.push({
        key: `prev-${prev.id}`,
        itemName: prev.product_name || prev.description,
        changeType: 'Removed',
        prevQty: prev.planned_quantity,
        prevPrice: prev.estimated_unit_price,
        prevAmount: prev.estimated_amount,
        currQty: null,
        currPrice: null,
        currAmount: null,
        deltaAmount: -prev.estimated_amount
      });
    }
  });

  return rows;
});

const previewTotalDelta = computed(() =>
  previewDiffRows.value.reduce((sum, r) => sum + r.deltaAmount, 0)
);

const openChangePreview = (ver: ProcurementPlanVersionRecord) => {
  previewTargetVersion.value = ver;
};

const closeChangePreview = () => {
  previewTargetVersion.value = null;
};

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Procurement Plans', to: '/procurement/plans' },
  { label: plan.value ? plan.value.plan_number : 'Plan Detail' }
]);

const updateLineStatus = (line: ProcurementPlanVersionLineRecord, status: PlanLineStatus) => {
  line.plan_line_status_lookup_value_id = status;
  if (status === 'on_hold' && !line.decision_note) {
    line.decision_note = 'Placed on hold during plan review.';
  } else if (status === 'approved') {
    line.decision_note = '';
  }
  toast.success(`Line #${line.line_number} (${line.product_name}) marked as ${getPlanLineStatusLabel(status)}.`);
};
</script>

<template>
  <div class="plan-detail-page">
    <!-- Clean Transparent Canvas Breadcrumb (Whole-document Submit CTA only when Draft) -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="plan" #badge>
          <BaseBadge size="sm" :color="getPlanStatusBadgeColor(plan.plan_status_lookup_value_id)">
            {{ getPlanStatusLabel(plan.plan_status_lookup_value_id) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="plan && plan.plan_status_lookup_value_id === 'draft'" class="detail-top-actions">
        <AppButton variant="primary" size="md" @click="handleSubmitDraftPlan">
          Submit
        </AppButton>
      </div>
    </div>

    <div v-if="!plan" class="clean-card empty-detail-card">
      <p class="empty-title">Procurement plan not found</p>
      <p class="empty-sub">The requested plan ID does not exist in the current store.</p>
    </div>

    <template v-else>
      <!-- Primary 2-Tab Navigation Bar (Directly on Transparent Canvas — Fixed Above Both Tab Layouts) -->
      <div class="detail-tabs-row">
        <BaseTabs v-model="activeDetailTab" :tabs="detailTabs" type="rounded" size="sm" />
      </div>

      <!-- ═════════ TAB 1: PROGRESS (FULL WIDTH — NO APPROVAL SIDE RAIL, APPROVED PLANS ONLY) ═════════ -->
      <div v-if="activeDetailTab === 'progress' && isExecutionActive" class="progress-full-layout">
        <!-- Card 1: Overall Plan Utilization & Progress Bar -->
        <div class="clean-card budget-progress-card">
          <div class="progress-header-row">
            <div>
              <div class="progress-title-row">
                <h3 class="section-title">Plan Utilization &amp; Progress</h3>
                <BaseBadge size="sm" :color="budgetHealth.color">
                  {{ budgetHealth.label }}
                </BaseBadge>
              </div>
              <p class="section-subtitle">
                {{ plan.name }} ({{ plan.plan_number }}<template v-if="activeVersion"> • v{{ activeVersion.version_number }}</template>) • {{ formatDisplayDateRange(plan.period_start, plan.period_end) }}
              </p>
            </div>
            <div class="progress-pct-block">
              <span class="progress-pct-value">{{ spentPercent }}%</span>
              <span class="progress-pct-label">Budget Used</span>
            </div>
          </div>

          <!-- QMT Rounded Horizontal Progress Bar (Primary Color Only) -->
          <div class="progress-bar-section">
            <div class="progress-track" role="progressbar" :aria-valuenow="barSpentWidth" aria-valuemin="0" aria-valuemax="100">
              <div
                class="progress-fill fill-brand"
                :style="{ width: `${barSpentWidth}%` }"
              ></div>
            </div>

            <div class="progress-legend-row">
              <div class="legend-items">
                <span class="legend-item">
                  <span class="legend-dot fill-brand"></span>
                  Spent ({{ spentPercent }}%)
                </span>
                <span v-if="totalOpenPipeline > 0" class="legend-item">
                  Open Pipeline: <MoneyValue :value="formatCurrencyETB(totalOpenPipeline, plan.currency_id)" />
                </span>
                <span class="legend-item">
                  <span class="legend-dot dot-remaining"></span>
                  Remaining ({{ Math.max(0, Number((100 - spentPercent).toFixed(1))) }}%)
                </span>
              </div>
              <span v-if="linkedBudgetCeiling !== null" class="legend-ceiling">
                Budget Ceiling: <MoneyValue :value="formatCurrencyETB(linkedBudgetCeiling, plan.currency_id)" />
              </span>
            </div>
          </div>

          <!-- Authoritative 4-Card MetricCard KPI Strip (Contained inside top white card per Above-the-Metrics Rule) -->
          <div class="progress-metrics-grid-4">
            <MetricCard
              label="Planned Budget"
              :value="formatCurrencyETB(totalEstimated, plan.currency_id)"
              :subtext="`${versionLines.length} planned line${versionLines.length === 1 ? '' : 's'}`"
              :icon="Wallet"
              :show-menu="false"
            />
            <MetricCard
              label="Used / Spent"
              :value="formatCurrencyETB(totalActual, plan.currency_id)"
              :show-change="true"
              :change="`${spentPercent}%`"
              :direction="spentPercent > 100 ? 'Down' : 'Up'"
              :sentiment="spentPercent > 100 ? 'Negative' : spentPercent >= 85 ? 'Warning' : 'Positive'"
              change-style="Text"
              :comparison="
                totalOpenPipeline > 0
                  ? `+ ${formatCurrencyETB(totalOpenPipeline, plan.currency_id)} open`
                  : 'of planned budget'
              "
              :icon="CreditCard"
              :show-menu="false"
            />
            <MetricCard
              :label="remainingBudget >= 0 ? 'Remaining Budget' : 'Over Plan Variance'"
              :value="
                remainingBudget >= 0
                  ? formatCurrencyETB(remainingBudget, plan.currency_id)
                  : `-${formatCurrencyETB(Math.abs(remainingBudget), plan.currency_id)}`
              "
              :show-change="true"
              :change="remainingBudget >= 0 ? `${Math.max(0, Number((100 - spentPercent).toFixed(1)))}%` : 'Over'"
              :direction="remainingBudget >= 0 ? 'None' : 'Down'"
              :sentiment="remainingBudget >= 0 ? 'Positive' : 'Negative'"
              change-style="Text"
              :comparison="remainingBudget >= 0 ? 'unspent budget' : 'Exceeds plan'"
              :icon="ShieldCheck"
              :show-menu="false"
            />
            <MetricCard
              label="Lines Utilized"
              :value="`${activeDrawingLinesCount} / ${versionLines.length} Active`"
              :subtext="utilizationScopeSummary"
              :icon="Layers"
              :show-menu="false"
            />
          </div>
        </div>

        <!-- Card 2: Dynamic Utilization Breakdown with Official Secondary UnderlineTabs -->
        <div class="clean-card breakdown-card">
          <div class="breakdown-top-section">
            <div class="breakdown-header-row">
              <div>
                <div class="progress-title-row">
                  <h3 class="section-title">{{ breakdownHeading }}</h3>
                  <BaseBadge size="sm" :color="breakdownScopeBadge.color">
                    {{ breakdownScopeBadge.label }}
                  </BaseBadge>
                </div>
                <p class="section-subtitle">
                  Dynamic spend distribution across this plan's scope. Select any row to filter line progress and drawdowns below.
                </p>
              </div>
            </div>

            <!-- Official Secondary Tabs (UnderlineTabs — Level 2 below Primary Rounded Tabs) -->
            <div v-if="breakdownModeTabs.length > 1" class="breakdown-secondary-tabs">
              <UnderlineTabs
                v-model="activeBreakdownMode"
                :tabs="breakdownModeTabs"
                size="sm"
                color="brand"
                :show-bottom-border="false"
              />
            </div>
          </div>

          <div class="breakdown-body">
            <div v-if="breakdownItems.length === 0" class="breakdown-empty">
              No planned lines available for breakdown analysis.
            </div>

            <div v-else class="breakdown-list">
              <button
                v-for="item in breakdownItems"
                :key="item.key"
                type="button"
                class="breakdown-row"
                :class="{ 'is-selected': selectedBreakdownKey === item.key }"
                @click="toggleBreakdownFilter(item.key)"
              >
                <div class="breakdown-row-top">
                  <div class="breakdown-row-identity">
                    <span class="breakdown-row-name">{{ item.label }}</span>
                    <span class="breakdown-row-meta">{{ item.meta }}</span>
                  </div>
                  <div class="breakdown-row-amounts">
                    <span class="breakdown-row-spent">
                      <MoneyValue :value="formatCurrencyETB(item.spentAmount, plan.currency_id)" />
                    </span>
                    <span v-if="!item.isDrawdownOnly" class="breakdown-row-planned">
                      / <MoneyValue :value="formatCurrencyETB(item.plannedAmount, plan.currency_id)" />
                    </span>
                    <span class="breakdown-row-pct">
                      {{ item.isDrawdownOnly ? `${item.pct}% of drawn` : `${item.pct}%` }}
                    </span>
                  </div>
                </div>

                <div class="breakdown-bar-track">
                  <div
                    class="breakdown-bar-fill fill-brand"
                    :style="{ width: `${Math.min(100, Math.max(0, item.pct))}%` }"
                  ></div>
                </div>

                <div class="breakdown-row-foot">
                  <span class="breakdown-foot-text">
                    <template v-if="item.isDrawdownOnly">
                      {{ item.sharePct }}% of total plan estimate
                    </template>
                    <template v-else>
                      Plan Share: {{ item.sharePct }}%
                    </template>
                  </span>
                  <span class="breakdown-foot-text">
                    <template v-if="item.isDrawdownOnly">
                      Click to view requisitions from {{ item.label }}
                    </template>
                    <template v-else-if="item.remainingAmount >= 0">
                      Remaining: <MoneyValue :value="formatCurrencyETB(item.remainingAmount, plan.currency_id)" />
                    </template>
                    <template v-else>
                      Over by <MoneyValue :value="formatCurrencyETB(Math.abs(item.remainingAmount), plan.currency_id)" />
                    </template>
                  </span>
                </div>
              </button>
            </div>
          </div>
        </div>

        <!-- Card 3: Line Utilization & Execution Table -->
        <div class="clean-card version-lines-card">
          <div class="version-header-block">
            <div class="version-title-row">
              <div>
                <h3 class="section-title">
                  Line Utilization
                  <span v-if="activeVersion" class="version-inline-tag">
                    (v{{ activeVersion.version_number }}{{ activeVersion.superseded_at === null ? ' • Current' : '' }})
                  </span>
                </h3>
                <p class="section-subtitle">
                  Per-line consumption progress, PR / PO / Receipt quantities, and budget balance.
                </p>
              </div>
              <div class="table-header-right">
                <button
                  v-if="selectedBreakdownLabel"
                  type="button"
                  class="filter-reset-pill"
                  @click="selectedBreakdownKey = null"
                >
                  <span>Filtered: {{ selectedBreakdownLabel }}</span>
                  <X :size="14" />
                </button>
                <BaseBadge v-else size="sm" color="blue">
                  {{ activeDrawingLinesCount }} of {{ versionLines.length }} lines active
                </BaseBadge>
              </div>
            </div>
          </div>

          <div class="lines-table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-seq">#</th>
                  <th>Planned Item</th>
                  <th>Department / Scope</th>
                  <th class="th-right">PR / PO / Recv</th>
                  <th class="th-right">Spent / Planned</th>
                  <th>Progress</th>
                  <th class="th-right">Requisitions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="filteredProgressLines.length === 0">
                  <td colspan="7" class="empty-lines-cell">
                    No planned items match the selected breakdown filter.
                  </td>
                </tr>
                <tr v-for="line in filteredProgressLines" :key="line.id" class="erp-row">
                  <td class="td-seq">{{ line.line_number }}</td>
                  <td>
                    <div class="cell-stack">
                      <span class="cell-primary">{{ line.product_name }}</span>
                      <span class="cell-sub">{{ line.category_name }} • {{ line.planned_quantity.toLocaleString() }} {{ line.measurement_id || '' }}</span>
                    </div>
                  </td>
                  <td>
                    <span class="cell-secondary">
                      {{ line.organization_unit_id ? line.organization_unit_name : 'Entity-Wide' }}
                    </span>
                  </td>
                  <td class="td-right">
                    <span class="cell-execution">
                      {{ line.requisitioned_quantity.toLocaleString() }} /
                      {{ line.ordered_quantity.toLocaleString() }} /
                      {{ line.received_quantity.toLocaleString() }}
                    </span>
                  </td>
                  <td class="td-right">
                    <span class="cell-primary">
                      <MoneyValue :value="formatCurrencyETB(line.actual_amount, plan.currency_id)" /> / {{ line.estimated_amount.toLocaleString() }}
                    </span>
                  </td>
                  <td class="td-progress">
                    <div class="line-progress-cell">
                      <div class="line-progress-track">
                        <div
                          class="line-progress-fill"
                          :class="getLineProgressFillClass(getLineUtilizationPct(line))"
                          :style="{ width: `${Math.min(100, getLineUtilizationPct(line))}%` }"
                        ></div>
                      </div>
                      <span class="line-progress-pct">{{ getLineUtilizationPct(line) }}%</span>
                    </div>
                  </td>
                  <td class="td-right">
                    <BaseBadge
                      v-if="getLineDrawdowns(line.id).length > 0"
                      size="sm"
                      color="primary"
                    >
                      {{ getLineDrawdowns(line.id).length }} PR{{ getLineDrawdowns(line.id).length === 1 ? '' : 's' }}
                    </BaseBadge>
                    <span v-else class="cell-sub">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Card 4: Department Drawdowns (Who Took What — Linked Requisitions) -->
        <div class="clean-card version-lines-card">
          <div class="version-header-block">
            <div class="version-title-row">
              <div>
                <h3 class="section-title">Department Drawdowns (Requisitions)</h3>
                <p class="section-subtitle">
                  Downstream purchase requisitions showing which department or entity drew from each planned line.
                </p>
              </div>
              <BaseBadge size="sm" :color="filteredDrawdowns.length > 0 ? 'primary' : 'blue'">
                {{ filteredDrawdowns.length }} Requisition{{ filteredDrawdowns.length === 1 ? '' : 's' }}
              </BaseBadge>
            </div>
          </div>

          <div class="lines-table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Requisition</th>
                  <th>Department</th>
                  <th>Entity</th>
                  <th>Plan Line</th>
                  <th class="th-right">Qty Taken</th>
                  <th class="th-right">Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="filteredDrawdowns.length === 0">
                  <td colspan="7" class="empty-lines-cell">
                    {{
                      selectedBreakdownLabel
                        ? `No purchase requisitions linked under ${selectedBreakdownLabel}.`
                        : 'No purchase requisitions have drawn against this approved plan yet.'
                    }}
                  </td>
                </tr>
                <tr v-for="draw in filteredDrawdowns" :key="draw.key" class="erp-row">
                  <td class="td-lead">
                    <div class="cell-stack">
                      <router-link
                        :to="`/procurement/requisitions/${draw.prId}`"
                        class="drawdown-pr-link"
                      >
                        {{ draw.prNumber }}
                        <ExternalLink :size="13" />
                      </router-link>
                      <span class="cell-sub">{{ draw.prTitle }}</span>
                    </div>
                  </td>
                  <td>
                    <span class="cell-secondary">{{ draw.departmentName }}</span>
                  </td>
                  <td>
                    <span class="cell-secondary">{{ draw.entityName }}</span>
                  </td>
                  <td>
                    <span class="cell-secondary">Line #{{ draw.planLineNumber }} • {{ draw.planLineName }}</span>
                  </td>
                  <td class="td-right">
                    <span class="cell-primary">{{ draw.qtyTaken.toLocaleString() }} {{ draw.uom }}</span>
                  </td>
                  <td class="td-right">
                    <span class="cell-primary"><MoneyValue :value="formatCurrencyETB(draw.amount, plan.currency_id)" /></span>
                  </td>
                  <td>
                    <BaseBadge size="sm" :color="getRequisitionStatusColor(draw.status)">
                      {{ getRequisitionStatusLabel(draw.status) }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- ═════════ TAB 2: DETAILS (PRIORITY-FIRST ARCHETYPE 1 DOSSIER + APPROVAL RAIL) ═════════ -->
      <div v-else class="detail-split-layout" :class="{ 'is-focus-mode': isFocusMode }">
        <div class="dossier-column">
          <!-- Card 1: Compact Hero Identity Card (48px lg avatar — approval dossier standard) -->
          <div class="clean-card compact-hero-card">
            <div class="hero-left">
              <BaseAvatar
                :name="planAuthorName"
                :placeholder="true"
                size="lg"
                bordered
              />
              <div class="hero-identity">
                <div class="hero-title-row">
                  <h2 class="hero-title">{{ plan.name }}</h2>
                  <BaseBadge v-if="isOverLinkedBudget" color="warning" size="sm">
                    Over Budget
                  </BaseBadge>
                </div>
                <span class="hero-meta">
                  {{ planAuthorName }} · {{ plan.procurement_unit_name }} · {{ plan.entity_name }}
                </span>
              </div>
            </div>

            <div class="hero-meta-grid">
              <div class="hero-meta-pair">
                <span class="hero-meta-label">Total</span>
                <span class="hero-meta-value hero-meta-value--accent">
                  <MoneyValue :value="formatCurrencyETB(totalEstimated, plan.currency_id)" />
                </span>
              </div>
              <div class="hero-meta-pair">
                <span class="hero-meta-label">Coverage</span>
                <span class="hero-meta-value">
                  {{ formatDisplayDateRange(plan.period_start, plan.period_end) }}
                </span>
              </div>
              <div class="hero-meta-pair">
                <span class="hero-meta-label">Period</span>
                <span class="hero-meta-value">
                  {{ getPlanPeriodTypeLabel(plan.period_type_lookup_value_id) }}
                </span>
              </div>
            </div>
          </div>

          <!-- Card 2 (TOP — Approver Priority): Planned Items (Click row to expand details) -->
          <div class="clean-card version-lines-card">
            <div class="version-header-block">
              <div class="version-title-row">
                <div>
                  <h3 class="section-title">
                    Planned Items ({{ versionLines.length }})
                  </h3>
                  <p class="section-subtitle">
                    Click any line to inspect description, unit price, budget line, and required window.
                  </p>
                </div>
                <BaseBadge
                  v-if="activeVersion"
                  size="sm"
                  :color="getPlanVersionStatusBadgeColor(activeVersion.plan_version_status_lookup_value_id)"
                >
                  v{{ activeVersion.version_number }} · {{ activeVersion.superseded_at === null ? 'Current' : formatVersionStatusLabel(activeVersion.plan_version_status_lookup_value_id) }}
                </BaseBadge>
              </div>
            </div>

            <div class="lines-table-wrap">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th class="th-seq">No.</th>
                    <th>Item</th>
                    <th>Department</th>
                    <th>Category</th>
                    <th class="th-right">Planned Qty</th>
                    <th class="th-right">Est. Amount</th>
                    <th>Status</th>
                    <th class="th-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="versionLines.length === 0">
                    <td colspan="8" class="empty-lines-cell">No planned items in this version.</td>
                  </tr>

                  <template v-for="line in versionLines" :key="line.id">
                    <tr
                      class="erp-row erp-row--clickable"
                      :class="{ 'is-expanded': expandedLineId === line.id }"
                      @click="toggleLineExpand(line.id)"
                    >
                      <td class="td-seq">{{ line.line_number }}</td>
                      <td>
                        <div class="item-name-inline">
                          <ChevronDown
                            v-if="expandedLineId === line.id"
                            :size="14"
                            class="row-chevron"
                          />
                          <ChevronRight
                            v-else
                            :size="14"
                            class="row-chevron"
                          />
                          <span class="cell-primary">{{ line.product_name }}</span>
                        </div>
                      </td>
                      <td>
                        <span class="cell-secondary">
                          {{ line.organization_unit_id ? line.organization_unit_name : 'Entity-Wide' }}
                        </span>
                      </td>
                      <td>
                        <span class="cell-secondary">{{ line.category_name }}</span>
                      </td>
                      <td class="td-right">
                        <span class="cell-primary">
                          {{ line.planned_quantity.toLocaleString() }} {{ line.measurement_id || '' }}
                        </span>
                      </td>
                      <td class="td-right">
                        <span class="cell-primary">
                          <MoneyValue :value="formatCurrencyETB(line.estimated_amount, plan.currency_id)" />
                        </span>
                      </td>
                      <td>
                        <BaseBadge
                          size="sm"
                          :color="getPlanLineStatusBadgeColor(line.plan_line_status_lookup_value_id)"
                        >
                          {{ getPlanLineStatusLabel(line.plan_line_status_lookup_value_id) }}
                        </BaseBadge>
                      </td>
                      <td class="td-actions" @click.stop>
                        <BaseDropdownMenu :items="getLineActionItems(line)" minWidth="180px">
                          <template #trigger="{ toggle }">
                            <button
                              type="button"
                              class="btn-action-dots"
                              title="Line Decision"
                              @click.stop="toggle"
                            >
                              <MoreVertical :size="18" />
                            </button>
                          </template>
                        </BaseDropdownMenu>
                      </td>
                    </tr>
                    <tr v-if="expandedLineId === line.id" class="line-spec-detail-row">
                      <td colspan="8" class="line-spec-detail-cell">
                        <div class="line-spec-grid">
                          <div class="line-spec-item line-spec-item--wide">
                            <span class="detail-label">Description</span>
                            <span class="detail-value">{{ line.description || '—' }}</span>
                          </div>
                          <div class="line-spec-item">
                            <span class="detail-label">Est. Unit Price</span>
                            <span class="detail-value">
                              <MoneyValue :value="formatCurrencyETB(line.estimated_unit_price, plan.currency_id)" />
                            </span>
                          </div>
                          <div class="line-spec-item">
                            <span class="detail-label">Planned Method</span>
                            <span class="detail-value">{{ line.purchase_method_name || 'Decide Later' }}</span>
                          </div>
                          <div class="line-spec-item">
                            <span class="detail-label">Required Window</span>
                            <span class="detail-value">
                              {{ formatDisplayDateRange(line.required_from, line.required_to) }}
                            </span>
                          </div>
                          <div class="line-spec-item">
                            <span class="detail-label">Budget Line</span>
                            <span class="detail-value">{{ line.budget_line_id || 'Unallocated' }}</span>
                          </div>
                          <div class="line-spec-item">
                            <span class="detail-label">Delivery Location</span>
                            <span class="detail-value">{{ line.location_name || 'Default Store' }}</span>
                          </div>
                          <div class="line-spec-item">
                            <span class="detail-label">Cost Center</span>
                            <span class="detail-value">
                              {{ line.cost_center_dimension_id || '—' }}
                              <template v-if="line.is_recurring"> · Recurring</template>
                            </span>
                          </div>
                          <div v-if="line.decision_note" class="line-spec-item line-spec-item--wide">
                            <span class="detail-label">Approver Decision Note</span>
                            <span class="cell-decision-note">{{ line.decision_note }}</span>
                          </div>
                        </div>
                      </td>
                    </tr>
                  </template>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Card 3: Collapsed-by-default Plan Overview (Title-Only) -->
          <BaseCollapsible
            v-model="isOverviewOpen"
            title="Plan Overview"
            surface="card"
            radius="lg"
          >
            <div class="detail-grid-3">
              <div class="detail-field">
                <span class="detail-label">Plan Number</span>
                <span class="detail-value">{{ plan.plan_number }}</span>
              </div>
              <div class="detail-field">
                <span class="detail-label">Fiscal Year</span>
                <span class="detail-value">{{ plan.fiscal_year_id }}</span>
              </div>
              <div class="detail-field">
                <span class="detail-label">Period Type</span>
                <span class="detail-value">{{ getPlanPeriodTypeLabel(plan.period_type_lookup_value_id) }}</span>
              </div>
              <div class="detail-field">
                <span class="detail-label">Owning Procurement Unit</span>
                <span class="detail-value">{{ plan.procurement_unit_name }}</span>
              </div>
              <div class="detail-field">
                <span class="detail-label">Entity</span>
                <span class="detail-value">{{ plan.entity_name }}</span>
              </div>
              <div class="detail-field">
                <span class="detail-label">Document Reference</span>
                <span class="detail-value">{{ plan.document_id || '—' }}</span>
              </div>
              <div class="detail-field">
                <span class="detail-label">Accounting Budget</span>
                <span class="detail-value">{{ plan.budget_name }}</span>
              </div>
              <div class="detail-field">
                <span class="detail-label">Budget Ceiling</span>
                <span class="detail-value">
                  <MoneyValue :value="linkedBudgetCeiling !== null ? formatCurrencyETB(linkedBudgetCeiling, plan.currency_id) : 'Not Linked'" />
                </span>
              </div>
              <div class="detail-field">
                <span class="detail-label">Actual Receipt Value</span>
                <span class="detail-value"><MoneyValue :value="formatCurrencyETB(totalActual, plan.currency_id)" /></span>
              </div>
              <div class="detail-field detail-field--span3">
                <span class="detail-label">Approval Route (Document Workflow)</span>
                <span class="detail-value">{{ resolvedWorkflowLabel }}</span>
              </div>
            </div>
          </BaseCollapsible>

          <!-- Card 4: Collapsed-by-default Planning Notes (Title-Only) -->
          <BaseCollapsible
            v-model="isNotesOpen"
            title="Planning Notes"
            surface="card"
            radius="lg"
          >
            <p class="detail-description">
              {{ plan.notes || 'No planning notes documented.' }}
            </p>
          </BaseCollapsible>

          <!-- Bottom Section: Activity Log (Transparent Canvas, Inline Hover Actions, Secondary/Tertiary Dots) -->
          <div class="activity-log-section">
            <div class="activity-header-row">
              <h3 class="activity-section-title">Activity Log</h3>

              <div class="activity-header-actions">
                <!-- Filter Dropdown Menu -->
                <BaseDropdownMenu :items="activityFilterItems" minWidth="200px">
                  <template #trigger="{ isOpen, toggle }">
                    <AppButton
                      variant="secondary-gray"
                      size="md"
                      :iconOnly="true"
                      :active="isOpen || activityFilterStatus !== 'all'"
                      title="Filter activity"
                      @click="toggle"
                    >
                      <Filter :size="16" />
                    </AppButton>
                  </template>
                </BaseDropdownMenu>

                <!-- 3-Dot More Dropdown Menu -->
                <BaseDropdownMenu :items="activityMoreItems" minWidth="220px">
                  <template #trigger="{ isOpen, toggle }">
                    <AppButton
                      variant="secondary-gray"
                      size="md"
                      :iconOnly="true"
                      :active="isOpen"
                      title="Activity actions"
                      @click="toggle"
                    >
                      <MoreVertical :size="16" />
                    </AppButton>
                  </template>
                </BaseDropdownMenu>
              </div>
            </div>

            <div v-if="filteredActivityVersions.length === 0" class="activity-empty-state">
              No version activity matches the selected filters.
            </div>

            <div v-else class="activity-timeline">
              <div
                v-for="(ver, idx) in filteredActivityVersions"
                :key="ver.id"
                class="activity-row"
              >
                <div class="timeline-track">
                  <span :class="['timeline-dot', { latest: idx === 0 }]"></span>
                  <span
                    v-if="idx < filteredActivityVersions.length - 1"
                    class="timeline-line"
                  ></span>
                </div>

                <div class="activity-body">
                  <p class="activity-row-text">
                    {{ ver.revised_by }}
                    {{ ver.version_number === 0 ? 'created initial baseline' : 'revised' }}
                    version v{{ ver.version_number }}<template v-if="ver.reason"> ({{ ver.reason }})</template>
                    — {{ formatDisplayDate(ver.revised_at) }}
                    <span
                      v-if="idx === 0 || ver.version_number > 0 || String(ver.id) !== selectedVersionId"
                      class="activity-inline-actions"
                    >
                      <AppButton
                        v-if="idx === 0 || ver.version_number > 0"
                        variant="secondary-gray"
                        size="md"
                        @click="openChangePreview(ver)"
                      >
                        See Change Preview
                        <template #icon-right><ExternalLink :size="14" /></template>
                      </AppButton>
                      <AppButton
                        v-if="String(ver.id) !== selectedVersionId"
                        variant="secondary-gray"
                        size="md"
                        @click="selectVersion(ver.id)"
                      >
                        View v{{ ver.version_number }} Lines
                      </AppButton>
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- RIGHT COLUMN: Authoritative ApprovalWorkflowRail (Multi-Stage Document Workflow) -->
        <ApprovalWorkflowRail
          :collapsed="isFocusMode"
          :canDecide="isPendingApproval"
          decisionTitle="Approver Decision"
          :decisionDescription="decisionDescriptionText"
          v-model:resolution="approvalResolution"
          :resolutionOptions="approvalResolutionOptions"
          resolutionPlaceholder="Select Resolution"
          :resolutionError="approvalResolutionError"
          v-model:remark="approvalRemark"
          :submitting="isSubmittingDecision"
          :statusSummary="approvalStatusSummary"
          stepsTitle="Approval Workflow"
          :stepsSubtitle="resolvedWorkflowLabel"
          :steps="approvalSteps"
          collapseTooltip="Minimize sidebar to focus on plan dossier"
          expandTooltip="Expand approval sidebar"
          @update:collapsed="handleFocusModeChange"
          @submit="handleSubmitApprovalDecision"
        />
      </div>

      <!-- Change Preview Modal (Current vs. Previous Version Comparison) -->
      <BaseModal
        :show="!!previewTargetVersion"
        :title="previewTargetVersion ? `Change Preview — Version v${previewTargetVersion.version_number}` : ''"
        :subtitle="previewTargetVersion ? `${previewTargetVersion.revised_by} • ${formatDisplayDate(previewTargetVersion.revised_at)}${previewTargetVersion.reason ? ` • ${previewTargetVersion.reason}` : ''}` : ''"
        size="xl"
        flush
        @close="closeChangePreview"
      >
        <template #badge>
          <BaseBadge v-if="previewPreviousVersion" size="sm" color="blue">
            compared with v{{ previewPreviousVersion.version_number }}
          </BaseBadge>
        </template>
        <template v-if="previewTargetVersion">
          <div class="preview-summary-strip">
            <div class="preview-summary-item">
              <span class="preview-summary-label">Previous Baseline</span>
              <span class="preview-summary-val">
                {{ previewPreviousVersion ? `Version v${previewPreviousVersion.version_number}` : 'None (Initial Baseline)' }}
              </span>
            </div>
            <div class="preview-summary-item">
              <span class="preview-summary-label">Target Version</span>
              <span class="preview-summary-val">Version v{{ previewTargetVersion.version_number }}</span>
            </div>
            <div class="preview-summary-item">
              <span class="preview-summary-label">Net Estimate Delta</span>
              <span
                class="preview-summary-val"
                :class="{
                  'delta-positive': previewTotalDelta > 0,
                  'delta-negative': previewTotalDelta < 0
                }"
              >
                {{ previewTotalDelta >= 0 ? '+' : '' }}<MoneyValue :value="formatCurrencyETB(previewTotalDelta, plan.currency_id)" />
              </span>
            </div>
          </div>

          <div class="preview-table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>Planned Item</th>
                  <th>Change</th>
                  <th class="th-right">Previous Qty / Price</th>
                  <th class="th-right">New Qty / Price</th>
                  <th class="th-right">Amount Delta</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="previewDiffRows.length === 0">
                  <td :colspan="5" class="empty-lines-cell">No planned items in this version.</td>
                </tr>
                <tr v-for="diff in previewDiffRows" :key="diff.key" class="erp-row">
                  <td>
                    <span class="cell-primary">{{ diff.itemName }}</span>
                  </td>
                  <td>
                    <BaseBadge
                      size="sm"
                      :color="
                        diff.changeType === 'Added'
                          ? 'success'
                          : diff.changeType === 'Modified'
                            ? 'warning'
                            : diff.changeType === 'Removed'
                              ? 'error'
                              : 'blue'
                      "
                    >
                      {{ diff.changeType }}
                    </BaseBadge>
                  </td>
                  <td class="td-right">
                    <span v-if="diff.prevQty !== null" class="cell-sub">
                      {{ diff.prevQty.toLocaleString() }} × <MoneyValue :value="formatCurrencyETB(diff.prevPrice || 0, plan.currency_id)" />
                    </span>
                    <span v-else class="cell-sub">—</span>
                  </td>
                  <td class="td-right">
                    <span v-if="diff.currQty !== null" class="cell-primary">
                      {{ diff.currQty.toLocaleString() }} × <MoneyValue :value="formatCurrencyETB(diff.currPrice || 0, plan.currency_id)" />
                    </span>
                    <span v-else class="cell-sub">—</span>
                  </td>
                  <td class="td-right">
                    <span
                      class="cell-primary"
                      :class="{
                        'delta-positive': diff.deltaAmount > 0,
                        'delta-negative': diff.deltaAmount < 0
                      }"
                    >
                      {{ diff.deltaAmount >= 0 ? '+' : '' }}<MoneyValue :value="formatCurrencyETB(diff.deltaAmount, plan.currency_id)" />
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <template #footer>
          <AppButton variant="secondary-gray" size="md" @click="closeChangePreview">
            Close
          </AppButton>
        </template>
      </BaseModal>

      <!-- Line Decision Modal (ProcurementPlanVersionLine.decision_note) -->
      <QuickCreateModal
        v-model:show="showLineDecisionModal"
        :title="lineDecisionAction === 'rejected' ? 'Reject Plan Line' : 'Place Line On Hold'"
        save-label="Submit"
        :show-expand-button="false"
        width="sm"
        @save="handleConfirmLineDecision"
      >
        <div class="line-decision-form">
          <FormInput
            :model-value="
              lineDecisionTarget
                ? `Line #${lineDecisionTarget.line_number} — ${lineDecisionTarget.product_name}`
                : ''
            "
            label="Planned Item"
            disabled
          />
          <FormTextarea
            v-model="lineDecisionNote"
            label="Decision Note"
            :rows="3"
            :required="lineDecisionAction === 'rejected'"
            :error="lineDecisionError"
          />
        </div>
      </QuickCreateModal>
    </template>
  </div>
</template>

<style scoped>
.plan-detail-page {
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
}

.detail-top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.detail-split-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 324px;
  gap: 24px;
  align-items: start;
  width: 100%;
  transition: grid-template-columns 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}

.detail-split-layout.is-focus-mode {
  grid-template-columns: minmax(0, 1fr) 68px;
}

.dossier-column {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

.detail-tabs-row {
  display: flex;
  align-items: center;
  background: transparent;
}

.progress-full-layout {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

@media (max-width: 1100px) {
  .detail-split-layout,
  .detail-split-layout.is-focus-mode {
    grid-template-columns: 1fr;
  }
}

.clean-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
}

/* Compact Hero Identity Card (matches PurchaseRequisitionDetail standard) */
.compact-hero-card {
  padding: 18px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hero-left {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.hero-identity {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.hero-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-meta-grid {
  display: flex;
  align-items: flex-start;
  gap: 28px;
  flex-wrap: wrap;
}

.hero-meta-pair {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.hero-meta-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-meta-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.hero-meta-value--accent {
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.detail-field--span3 {
  grid-column: 1 / -1;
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

.detail-dossier-card {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.detail-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.detail-code {
  display: inline-block;
  margin-top: 4px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-badges-row {
  display: flex;
  align-items: center;
  gap: 8px;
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
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

/* Post-Approval Budget Utilization & Execution Progress Card */
.budget-progress-card {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.progress-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.progress-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.progress-pct-block {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.progress-pct-value {
  font-size: var(--qmt-font-size-xl, 18px);
  font-weight: 600;
  line-height: 1.2;
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.progress-pct-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.progress-bar-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.progress-track {
  width: 100%;
  height: 8px;
  border-radius: 9999px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
  overflow: hidden;
  display: flex;
}

.progress-fill {
  height: 100%;
  border-radius: 9999px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  transition: width 0.25s ease;
}

.progress-fill.fill-brand,
.line-progress-fill.fill-brand,
.breakdown-bar-fill.fill-brand,
.legend-dot.fill-brand {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
}

.legend-dot.dot-remaining {
  background-color: var(--alias-color-border-subtle, #e5e5e5);
}

.progress-legend-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.legend-items {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  flex-shrink: 0;
}

.legend-ceiling {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.progress-metrics-grid-4 {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
}

/* Dynamic Utilization Breakdown Card (with Secondary UnderlineTabs) */
.breakdown-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.breakdown-top-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 24px 24px 0;
}

.breakdown-secondary-tabs {
  margin-top: 2px;
}

.breakdown-body {
  padding: 18px 24px 24px;
}

.breakdown-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.breakdown-empty {
  padding: 20px 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  text-align: center;
}

.breakdown-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.breakdown-row {
  width: 100%;
  text-align: left;
  padding: 14px 16px;
  border-radius: 10px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
  display: flex;
  flex-direction: column;
  gap: 8px;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
  font-family: inherit;
}

.breakdown-row:hover {
  border-color: var(--alias-color-border-brand-subtle, #bddbfa);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.breakdown-row.is-selected {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  background-color: var(--alias-color-background-brand-blue-subtle, #f1f7fe);
}

.breakdown-row-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.breakdown-row-identity {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.breakdown-row-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.breakdown-row-meta {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.breakdown-row-amounts {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-variant-numeric: tabular-nums;
}

.breakdown-row-spent {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.breakdown-row-planned {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.breakdown-row-pct {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
  margin-left: 4px;
}

.breakdown-bar-track {
  width: 100%;
  height: 6px;
  border-radius: 9999px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
  overflow: hidden;
  display: flex;
}

.breakdown-bar-fill {
  height: 100%;
  border-radius: 9999px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  transition: width 0.25s ease;
}

.breakdown-row-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.breakdown-foot-text {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.table-header-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.filter-reset-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  border-radius: 9999px;
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  background-color: var(--alias-color-background-brand-blue-subtle, #f1f7fe);
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  cursor: pointer;
  font-family: inherit;
}

.filter-reset-pill:hover {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
}

.erp-table thead th.th-lead {
  padding-left: 24px;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
}

.drawdown-pr-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
  text-decoration: none;
}

.drawdown-pr-link:hover {
  text-decoration: underline;
}

.progress-metric-val {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.metric-val-brand {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.metric-val-success {
  color: var(--alias-color-icon-success, #009966);
}

.metric-val-error {
  color: var(--alias-color-icon-error, #e7000b);
}

.progress-metric-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.td-progress {
  min-width: 124px;
}

.line-progress-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.line-progress-track {
  flex: 1;
  min-width: 64px;
  height: 6px;
  border-radius: 9999px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
  overflow: hidden;
}

.line-progress-fill {
  height: 100%;
  border-radius: 9999px;
  transition: width 0.2s ease;
}

.line-progress-pct {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  min-width: 32px;
  text-align: right;
}

/* Versions & Lines Card */
.version-lines-card {
  overflow: hidden;
}

.version-header-block {
  padding: 20px 24px 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.version-title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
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
  color: var(--alias-color-text-tertiary, #737373);
}

.version-meta-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  padding: 12px 16px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
}

.meta-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.meta-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.lines-table-wrap {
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
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  text-align: left;
  white-space: nowrap;
}

.erp-table thead th.th-seq {
  padding-left: 24px;
  width: 56px;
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
  height: 72px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-row:last-child {
  border-bottom: none;
}

.erp-row:hover {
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

.align-end {
  align-items: flex-end;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.cell-secondary {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.erp-row--clickable {
  cursor: pointer;
}

.erp-row--clickable.is-expanded td {
  border-bottom-color: transparent;
}

.item-name-inline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.row-chevron {
  color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.line-spec-detail-row {
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.line-spec-detail-cell {
  background-color: var(--alias-color-background-primary, #fafafa);
  padding: 14px 24px 16px 56px;
}

.line-spec-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 20px;
}

.line-spec-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.line-spec-item--wide {
  grid-column: 1 / -1;
}

.cell-decision-note {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.line-decision-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.cell-execution {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.empty-lines-cell {
  padding: 36px 24px !important;
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 13px);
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
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

/* Collapsible Accordion Card (4px icon gap + header bottom border) */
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

.version-inline-tag {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

/* Recent Activity / Version Log (Figma 10679:31692) */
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
  padding: 0;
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
  padding: 16px 24px;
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

/* Change Preview Modal (Common Top Anchor) */
.preview-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  background-color: rgba(10, 13, 18, 0.4);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: var(--qmt-modal-top-offset, clamp(48px, 7vh, 72px)) 24px var(--qmt-modal-bottom-offset, 40px);
}

.preview-modal-card {
  width: 100%;
  max-width: 820px;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  box-shadow: 0 16px 40px rgba(10, 13, 18, 0.16);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.preview-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.preview-modal-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.preview-modal-compare-tag {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.preview-modal-subtitle {
  margin: 4px 0 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.preview-close-btn {
  width: 32px;
  height: 32px;
  border-radius: var(--alias-radius-lg, 8px);
  border: none;
  background-color: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s ease;
}

.preview-close-btn:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.preview-summary-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding: 16px 24px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.preview-summary-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.preview-summary-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.preview-summary-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.delta-positive {
  color: var(--alias-color-icon-success, #009966);
}

.delta-negative {
  color: var(--alias-color-icon-error, #e7000b);
}

.preview-table-wrap {
  overflow: auto;
  flex: 1;
}

.preview-modal-footer {
  display: flex;
  justify-content: flex-end;
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

@media (max-width: 1280px) {
  .progress-metrics-grid-4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 960px) {
  .detail-grid-3,
  .version-meta-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .preview-modal-backdrop {
    align-items: flex-end;
    padding: 44px 0 0 0;
  }

  .preview-modal-card {
    max-width: 100%;
    width: 100%;
    height: calc(100dvh - 44px);
    max-height: calc(100dvh - 44px);
    border-radius: 16px 16px 0 0;
  }

  .preview-modal-header,
  .preview-modal-body {
    padding: 16px;
  }

  .preview-modal-footer {
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px));
  }
}

@media (max-width: 640px) {
  .detail-grid-3,
  .version-meta-strip {
    grid-template-columns: 1fr;
  }

  .progress-metrics-grid-4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
}
</style>
