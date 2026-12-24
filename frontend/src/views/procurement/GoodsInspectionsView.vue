<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  Plus,
  Eye,
  Edit2,
  Trash2,
  MoreVertical,
  Copy,
  Check,
  X,
  ArrowUp,
  ArrowDown,
  ClipboardCheck,
  ClipboardList,
  CheckCircle2,
  AlertTriangle,
  FileCheck2
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { formatDisplayDate, todayIso } from '../../utils/dateFormat';
import { getSupplierLogoUrl } from './supplierData';
import {
  goodsInspectionsStore,
  goodsReceiptsStore,
  inspectionChecklistsStore,
  type GoodsInspectionRecord,
  type InspectionChecklistRecord,
  type InspectionType,
  type InspectionResult,
  inspectionResultOptions,
  inspectionTypeOptions,
  getInspectionResultBadgeColor,
  getInspectionStatusBadgeColor,
  getCommitteeMandateForInspection,
  applyApprovedInspectionToGrn,
  isChecklistInUse,
  getInspectionMeasurementById,
  formatInspectionTypeLabel,
  formatNumber
} from './goodsReceiptData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const formatResultLabel = (r: InspectionResult): string =>
  r === 'passed' ? 'Passed' : r === 'conditional' ? 'Conditional' : 'Failed';

const formatStatusLabel = (s: string): string =>
  s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const inspectionStatusOptions = (['draft', 'submitted', 'approved', 'rejected', 'cancelled'] as const).map((st) => ({
  value: st,
  label: formatStatusLabel(st),
  color: getInspectionStatusBadgeColor(st),
  requiresReason: st === 'rejected' || st === 'cancelled',
  reasonLabel: `${formatStatusLabel(st)} Reason`,
  reasonPlaceholder: `Explain why inspection is marked ${formatStatusLabel(st)}...`
}));

const handleOpenInspectionStatusTransition = (insp: GoodsInspectionRecord) => {
  openStatusModal({
    entityType: 'Quality Inspection',
    entityName: insp.inspection_number,
    current: insp.status,
    currentLabel: formatStatusLabel(insp.status),
    currentColor: getInspectionStatusBadgeColor(insp.status),
    options: inspectionStatusOptions,
    onApply: (nextStatus, reason) => {
      if (nextStatus === 'approved' && insp.committee_id) {
        const mandate = getCommitteeMandateForInspection(insp.committee_id);
        const requiredQuorum = mandate?.quorum ?? 0;
        const signedCount = (insp.attendance || []).filter(
          (a) => a.is_present && Boolean(a.signed_at)
        ).length;
        if (requiredQuorum > 0 && signedCount < requiredQuorum) {
          toast.error(
            `Committee quorum pending (${signedCount}/${requiredQuorum} signed). Open detail page to sign attendance before approving.`
          );
          return;
        }
      }
      const prevStatus = insp.status;
      insp.status = nextStatus as GoodsInspectionRecord['status'];
      if (!insp.status_logs) insp.status_logs = [];
      insp.status_logs.push({
        id: Date.now(),
        from_status: prevStatus,
        to_status: insp.status,
        changed_at: new Date().toISOString(),
        changed_by: 'QA Approver',
        reason: reason || `Status updated to ${formatStatusLabel(insp.status)}.`
      });
      if (insp.status === 'approved') {
        applyApprovedInspectionToGrn(insp);
      }
      toast.success(
        `${insp.inspection_number} updated to ${formatStatusLabel(insp.status)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenInspectionStateTransition = (insp: GoodsInspectionRecord) => {
  openStateModal({
    entityType: 'Quality Inspection',
    entityName: insp.inspection_number,
    current: insp.state,
    onApply: (nextState, reason) => {
      insp.state = nextState;
      toast.success(
        `${insp.inspection_number} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Quality Inspections' }];

// Legacy ?view=:id query support redirects straight to dedicated detail route
if (route.query.view) {
  router.replace(`/procurement/inspections/${route.query.view}`);
}

// ─── Primary Directory Tabs (2 Distinct SQL Tables: GoodsInspection & InspectionChecklist) ───
type DirectoryTab = 'daily' | 'checklists';
const activeTab = ref<DirectoryTab>(
  route.query.tab === 'checklists' ? 'checklists' : 'daily'
);

watch(
  () => route.query.tab,
  (tabVal) => {
    if (tabVal === 'checklists') activeTab.value = 'checklists';
    else if (tabVal === 'daily') activeTab.value = 'daily';
  }
);

const directoryTabs = computed<BaseTabItem<DirectoryTab>[]>(() => [
  {
    id: 'daily',
    label: 'Quality Inspections',
    icon: ClipboardCheck,
    count: goodsInspectionsStore.value.length
  },
  {
    id: 'checklists',
    label: 'Inspection Checklists',
    icon: ClipboardList,
    count: inspectionChecklistsStore.value.length
  }
]);

// ─── 4 Operational KPI Metrics (Nested with Tabs in White Top Card per Above-the-Metrics Rule) ───
const totalInspectionsCount = computed(() => goodsInspectionsStore.value.length);
const clearedInspectionsCount = computed(
  () =>
    goodsInspectionsStore.value.filter(
      (i) => i.overall_result === 'passed' || i.overall_result === 'conditional'
    ).length
);
const failedInspectionsCount = computed(
  () => goodsInspectionsStore.value.filter((i) => i.overall_result === 'failed').length
);
const activeChecklistsCount = computed(
  () => inspectionChecklistsStore.value.filter((c) => c.state === 'active').length
);

// ─── Formatters & Lookup Helpers ──────────────────────────────────────────────
const getGrnLocationName = (grnId: number): string => {
  const grn = goodsReceiptsStore.value.find((g) => g.id === grnId);
  return grn?.location_name || '—';
};

const getNextChecklistVersion = (code: string): number => {
  const versions = inspectionChecklistsStore.value
    .filter((x) => x.code.toUpperCase() === code.toUpperCase())
    .map((x) => x.version_number);
  return (versions.length > 0 ? Math.max(...versions) : 0) + 1;
};

const formatChecklistItemRule = (
  item: InspectionChecklistRecord['items'][number]
): string => {
  const isMeasured = Boolean(item.measurement_id || item.requires_measurement);
  if (isMeasured) {
    const unit =
      item.measurement_unit ||
      getInspectionMeasurementById(item.measurement_id)?.symbol ||
      '';
    const hasMin = item.minimum_value !== null && item.minimum_value !== undefined;
    const hasMax = item.maximum_value !== null && item.maximum_value !== undefined;
    const suffix = unit ? ` ${unit}` : '';
    if (hasMin && hasMax) return `${item.minimum_value} – ${item.maximum_value}${suffix}`;
    if (hasMin) return `≥ ${item.minimum_value}${suffix}`;
    if (hasMax) return `≤ ${item.maximum_value}${suffix}`;
    return unit ? `Measured (${unit})` : 'Measured';
  }
  return item.allowed_result ? `Requires ${formatResultLabel(item.allowed_result)}` : 'Visual Pass/Fail';
};

// ═════════════════════════════════════════════════════════════════════════════
// TAB 1: QUALITY INSPECTIONS (`GoodsInspection`)
// ═════════════════════════════════════════════════════════════════════════════
const searchQuery = ref('');
const filterResult = ref('');
const filterType = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('inspected_at');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

watch([searchQuery, filterResult, filterType, filterStatus, filterState], () => {
  currentPage.value = 1;
});

// 7 crisp default columns; secondary metadata & State hidden by default in Column Hider
const columns = ref<ColumnDef[]>([
  { key: 'inspection_number', label: 'Inspection', visible: true, hideable: false },
  { key: 'supplier_name', label: 'Supplier', visible: true },
  { key: 'inspection_type', label: 'Methodology', visible: true },
  { key: 'inspected_at', label: 'Inspected Date', visible: true },
  { key: 'overall_result', label: 'Result', visible: true },
  { key: 'status', label: 'Status', visible: true },
  // Secondary columns (discoverable via Column Hider)
  { key: 'goods_receipt_number', label: 'Receipt (GRN)', visible: false },
  { key: 'purchase_order_number', label: 'Purchase Order', visible: false },
  { key: 'store_location', label: 'Store Location', visible: false },
  { key: 'committee_name', label: 'Committee', visible: false },
  { key: 'checklist_name', label: 'Checklist', visible: false },
  { key: 'inspector_name', label: 'Inspector', visible: false },
  { key: 'certificate_reference', label: 'Certificate Ref', visible: false },
  { key: 'sample_size', label: 'Sample Size', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'inspected_at', label: 'Inspected Date' },
  { key: 'inspection_number', label: 'Inspection Number' },
  { key: 'supplier_name', label: 'Supplier' },
  { key: 'overall_result', label: 'Result' },
  { key: 'status', label: 'Status' }
];

const statusFilterOptions = [
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' }
];

const stateFilterOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

const activeFilterCount = computed(
  () =>
    [filterResult.value, filterType.value, filterStatus.value, filterState.value].filter(Boolean)
      .length
);

const resetFilters = () => {
  filterResult.value = '';
  filterType.value = '';
  filterStatus.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const isColVisible = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  return c ? c.visible !== false : true;
};

const visibleColCount = computed(() => columns.value.filter((c) => c.visible !== false).length);

const handleToggleColumn = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  if (c && c.hideable !== false) c.visible = c.visible === false;
};

const toggleHeaderSort = (key: string) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
};

const filteredInspections = computed(() => {
  let list = [...goodsInspectionsStore.value];
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim();
    list = list.filter(
      (i) =>
        i.inspection_number.toLowerCase().includes(q) ||
        i.goods_receipt_number.toLowerCase().includes(q) ||
        i.purchase_order_number.toLowerCase().includes(q) ||
        i.supplier_name.toLowerCase().includes(q) ||
        (i.checklist_name || '').toLowerCase().includes(q) ||
        (i.certificate_reference || '').toLowerCase().includes(q) ||
        (i.committee_name || '').toLowerCase().includes(q) ||
        (i.inspector_name || i.inspected_by || '').toLowerCase().includes(q) ||
        getGrnLocationName(i.goods_receipt_id).toLowerCase().includes(q)
    );
  }
  if (filterResult.value) list = list.filter((i) => i.overall_result === filterResult.value);
  if (filterType.value) list = list.filter((i) => i.inspection_type === filterType.value);
  if (filterStatus.value) list = list.filter((i) => i.status === filterStatus.value);
  if (filterState.value) list = list.filter((i) => i.state === filterState.value);

  list.sort((a, b) => {
    const dir = sortOrder.value === 'asc' ? 1 : -1;
    if (sortKey.value === 'inspection_number') {
      return a.inspection_number.localeCompare(b.inspection_number) * dir;
    }
    if (sortKey.value === 'supplier_name') {
      return a.supplier_name.localeCompare(b.supplier_name) * dir;
    }
    if (sortKey.value === 'overall_result') {
      return a.overall_result.localeCompare(b.overall_result) * dir;
    }
    if (sortKey.value === 'status') {
      return a.status.localeCompare(b.status) * dir;
    }
    return (a.inspected_at || '').localeCompare(b.inspected_at || '') * dir;
  });
  return list;
});

const paginatedInspections = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredInspections.value.slice(start, start + perPage.value);
});

const isAllSelected = computed(
  () =>
    paginatedInspections.value.length > 0 &&
    paginatedInspections.value.every((i) => selectedRowIds.value.includes(i.id))
);
const isPartiallySelected = computed(
  () =>
    paginatedInspections.value.some((i) => selectedRowIds.value.includes(i.id)) &&
    !isAllSelected.value
);

const toggleSelectAll = (checked: boolean) => {
  const pageIds = paginatedInspections.value.map((i) => i.id);
  selectedRowIds.value = checked
    ? Array.from(new Set([...selectedRowIds.value, ...pageIds]))
    : selectedRowIds.value.filter((id) => !pageIds.includes(id));
};

const toggleSelectRow = (id: number) => {
  selectedRowIds.value = selectedRowIds.value.includes(id)
    ? selectedRowIds.value.filter((item) => item !== id)
    : [...selectedRowIds.value, id];
};

const selectAllFiltered = () => {
  selectedRowIds.value = filteredInspections.value.map((i) => i.id);
};

// Row Lifecycle & Canonical Confirmations (Tab 1)
const submitInspectionForApproval = (rec: GoodsInspectionRecord) => {
  if (rec.status !== 'draft') return;
  const prev = rec.status;
  const nowIso = new Date().toISOString();
  rec.status = 'submitted';
  if (rec.approvals?.[0] && rec.approvals[0].decision === 'pending') {
    rec.approvals[0].decision = 'approved';
    rec.approvals[0].decided_at = nowIso.slice(0, 16).replace('T', ' ');
    rec.approvals[0].remark = 'Submitted for QA review from directory.';
  }
  if (!rec.status_logs) rec.status_logs = [];
  rec.status_logs.push({
    id: Date.now(),
    from_status: prev,
    to_status: 'submitted',
    changed_at: nowIso,
    changed_by: rec.inspected_by || 'Receiving Inspector',
    reason: 'Submitted quality inspection for QA approval.'
  });
  toast.success(`${rec.inspection_number} submitted for QA approval.`);
};

const handleToggleInspectionState = async (rec: GoodsInspectionRecord) => {
  const ok =
    rec.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Quality Inspection',
          entityName: rec.inspection_number
        })
      : await confirmActivate({
          entityType: 'Quality Inspection',
          entityName: rec.inspection_number
        });
  if (!ok) return;
  rec.state = rec.state === 'active' ? 'inactive' : 'active';
  toast.success(
    `${rec.inspection_number} marked as ${rec.state === 'active' ? 'Active' : 'Inactive'}.`
  );
};

const handleDeleteInspection = async (rec: GoodsInspectionRecord) => {
  if (rec.status !== 'draft') {
    toast.error('Only Draft quality inspections can be deleted.');
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Quality Inspection',
    entityName: rec.inspection_number
  });
  if (!ok) return;
  goodsInspectionsStore.value = goodsInspectionsStore.value.filter((i) => i.id !== rec.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== rec.id);
  toast.success(`Deleted ${rec.inspection_number}.`);
};

const handleBulkDeactivateInspections = async () => {
  const targets = goodsInspectionsStore.value.filter((i) => selectedRowIds.value.includes(i.id));
  if (targets.length === 0) return;
  const ok = await confirmDeactivate({
    entityType: targets.length === 1 ? 'Quality Inspection' : 'Quality Inspections',
    entityName:
      targets.length === 1
        ? targets[0].inspection_number
        : `${targets.length} selected inspections`,
    count: targets.length
  });
  if (!ok) return;
  const set = new Set(targets.map((t) => t.id));
  goodsInspectionsStore.value.forEach((i) => {
    if (set.has(i.id)) i.state = 'inactive';
  });
  selectedRowIds.value = [];
  toast.success(`Deactivated ${targets.length} inspection(s).`);
};

const handleBulkDeleteInspections = async () => {
  const targets = goodsInspectionsStore.value.filter((i) => selectedRowIds.value.includes(i.id));
  if (targets.length === 0) return;
  if (targets.some((i) => i.status !== 'draft')) {
    toast.error('Only Draft quality inspections can be deleted.');
    return;
  }
  const ok = await confirmDelete({
    entityType: targets.length === 1 ? 'Quality Inspection' : 'Quality Inspections',
    entityName:
      targets.length === 1
        ? targets[0].inspection_number
        : `${targets.length} draft inspections`,
    count: targets.length
  });
  if (!ok) return;
  const delSet = new Set(targets.map((t) => t.id));
  goodsInspectionsStore.value = goodsInspectionsStore.value.filter((i) => !delSet.has(i.id));
  selectedRowIds.value = [];
  toast.success(`Deleted ${delSet.size} draft inspection(s).`);
};

const getInspectionRowActions = (rec: GoodsInspectionRecord): DropdownMenuItem[] => {
  const isDraft = rec.status === 'draft';
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/procurement/inspections/${rec.id}`)
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: !isDraft || rec.state !== 'active',
      onClick: () => router.push(`/procurement/inspections/${rec.id}/edit`)
    }
  ];

  if (isDraft && rec.state === 'active') {
    items.push({
      key: 'submit',
      label: 'Submit',
      icon: FileCheck2,
      onClick: () => submitInspectionForApproval(rec)
    });
  }

  items.push(
    {
      key: 'toggle-state',
      label: rec.state === 'active' ? 'Deactivate' : 'Activate',
      icon: rec.state === 'active' ? X : Check,
      onClick: () => handleToggleInspectionState(rec)
    },
    { key: 'div-del', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: !isDraft,
      onClick: () => handleDeleteInspection(rec)
    }
  );
  return items;
};

// ═════════════════════════════════════════════════════════════════════════════
// TAB 2: INSPECTION CHECKLISTS (`InspectionChecklist`)
// ═════════════════════════════════════════════════════════════════════════════
const clSearchQuery = ref('');
const clFilterType = ref('');
const clFilterMandatory = ref('');
const clFilterState = ref('');
const clSortKey = ref('name');
const clSortOrder = ref<'asc' | 'desc'>('asc');
const clCurrentPage = ref(1);
const clPerPage = ref(10);
const selectedChecklistIds = ref<number[]>([]);

watch([clSearchQuery, clFilterType, clFilterMandatory, clFilterState], () => {
  clCurrentPage.value = 1;
});

const checklistColumns = ref<ColumnDef[]>([
  { key: 'checklist', label: 'Checklist', visible: true, hideable: false },
  { key: 'procurement_category_name', label: 'Category Scope', visible: true },
  { key: 'inspection_type', label: 'Methodology', visible: true },
  { key: 'version_number', label: 'Version', visible: true },
  { key: 'items_count', label: 'Items', visible: true },
  { key: 'is_mandatory', label: 'Enforcement', visible: true },
  // Secondary columns (discoverable via Column Hider)
  { key: 'effective_from', label: 'Effective From', visible: false },
  { key: 'effective_to', label: 'Effective Until', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const clSortOptions: SortOption[] = [
  { key: 'name', label: 'Checklist Name' },
  { key: 'code', label: 'Template Code' },
  { key: 'version_number', label: 'Version' },
  { key: 'effective_from', label: 'Effective From' }
];

const enforcementFilterOptions = [
  { value: 'mandatory', label: 'Mandatory' },
  { value: 'optional', label: 'Optional' }
];

const clActiveFilterCount = computed(
  () => [clFilterType.value, clFilterMandatory.value, clFilterState.value].filter(Boolean).length
);

const resetChecklistFilters = () => {
  clFilterType.value = '';
  clFilterMandatory.value = '';
  clFilterState.value = '';
  clCurrentPage.value = 1;
};

const isClColVisible = (key: string) => {
  const c = checklistColumns.value.find((col) => col.key === key);
  return c ? c.visible !== false : true;
};

const visibleClColCount = computed(
  () => checklistColumns.value.filter((c) => c.visible !== false).length
);

const handleToggleChecklistColumn = (key: string) => {
  const c = checklistColumns.value.find((col) => col.key === key);
  if (c && c.hideable !== false) c.visible = c.visible === false;
};

const toggleChecklistHeaderSort = (key: string) => {
  if (clSortKey.value === key) {
    clSortOrder.value = clSortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    clSortKey.value = key;
    clSortOrder.value = 'asc';
  }
};

const filteredChecklists = computed(() => {
  let list = [...inspectionChecklistsStore.value];
  if (clSearchQuery.value.trim()) {
    const q = clSearchQuery.value.toLowerCase().trim();
    list = list.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        (c.procurement_category_name || '').toLowerCase().includes(q)
    );
  }
  if (clFilterType.value) list = list.filter((c) => c.inspection_type === clFilterType.value);
  if (clFilterMandatory.value === 'mandatory') list = list.filter((c) => c.is_mandatory);
  if (clFilterMandatory.value === 'optional') list = list.filter((c) => !c.is_mandatory);
  if (clFilterState.value) list = list.filter((c) => c.state === clFilterState.value);

  list.sort((a, b) => {
    const dir = clSortOrder.value === 'asc' ? 1 : -1;
    if (clSortKey.value === 'code') return a.code.localeCompare(b.code) * dir;
    if (clSortKey.value === 'version_number') return (a.version_number - b.version_number) * dir;
    if (clSortKey.value === 'effective_from') {
      return (a.effective_from || '').localeCompare(b.effective_from || '') * dir;
    }
    return a.name.localeCompare(b.name) * dir;
  });
  return list;
});

const paginatedChecklists = computed(() => {
  const start = (clCurrentPage.value - 1) * clPerPage.value;
  return filteredChecklists.value.slice(start, start + clPerPage.value);
});

const isAllChecklistsSelected = computed(
  () =>
    paginatedChecklists.value.length > 0 &&
    paginatedChecklists.value.every((c) => selectedChecklistIds.value.includes(c.id))
);
const isPartiallyChecklistsSelected = computed(
  () =>
    paginatedChecklists.value.some((c) => selectedChecklistIds.value.includes(c.id)) &&
    !isAllChecklistsSelected.value
);

const toggleSelectAllChecklists = (checked: boolean) => {
  const pageIds = paginatedChecklists.value.map((c) => c.id);
  selectedChecklistIds.value = checked
    ? Array.from(new Set([...selectedChecklistIds.value, ...pageIds]))
    : selectedChecklistIds.value.filter((id) => !pageIds.includes(id));
};

const toggleSelectChecklist = (id: number) => {
  selectedChecklistIds.value = selectedChecklistIds.value.includes(id)
    ? selectedChecklistIds.value.filter((item) => item !== id)
    : [...selectedChecklistIds.value, id];
};

const selectAllFilteredChecklists = () => {
  selectedChecklistIds.value = filteredChecklists.value.map((c) => c.id);
};

// Right Slide-Over Drawer for Checklist Template Inspection (Surface Escalation Law)
const showChecklistDrawer = ref(false);
const inspectedChecklist = ref<InspectionChecklistRecord | null>(null);

const openChecklistDrawer = (c: InspectionChecklistRecord) => {
  inspectedChecklist.value = c;
  showChecklistDrawer.value = true;
};

const handleCloneChecklistVersion = (c: InspectionChecklistRecord) => {
  const nextVersion = getNextChecklistVersion(c.code);
  const today = todayIso();
  inspectionChecklistsStore.value.forEach((existing) => {
    if (existing.code.toUpperCase() === c.code.toUpperCase() && !existing.effective_to) {
      existing.effective_to = today;
    }
  });
  const nextId = Math.max(0, ...inspectionChecklistsStore.value.map((x) => x.id)) + 1;
  const cloned: InspectionChecklistRecord = {
    ...c,
    id: nextId,
    uuid: `chk-uuid-${nextId}`,
    version_number: nextVersion,
    effective_from: today,
    effective_to: null,
    items: c.items.map((item, idx) => ({
      ...item,
      id: Date.now() + idx,
      inspection_checklist_id: nextId
    }))
  };
  inspectionChecklistsStore.value.unshift(cloned);
  if (inspectedChecklist.value?.id === c.id) {
    inspectedChecklist.value = cloned;
  }
  toast.success(`Created ${cloned.code} v${cloned.version_number} and closed prior version.`);
};

const handleToggleChecklistState = async (tpl: InspectionChecklistRecord) => {
  const ok =
    tpl.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Inspection Checklist',
          entityName: `${tpl.code} v${tpl.version_number}`
        })
      : await confirmActivate({
          entityType: 'Inspection Checklist',
          entityName: `${tpl.code} v${tpl.version_number}`
        });
  if (!ok) return;
  tpl.state = tpl.state === 'active' ? 'inactive' : 'active';
  toast.success(
    `${tpl.code} v${tpl.version_number} marked as ${tpl.state === 'active' ? 'Active' : 'Inactive'}.`
  );
};

const handleDeleteChecklist = async (tpl: InspectionChecklistRecord) => {
  if (isChecklistInUse(tpl.id)) {
    toast.error(`Cannot delete ${tpl.code} v${tpl.version_number}; referenced by existing inspections.`);
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Inspection Checklist',
    entityName: `${tpl.code} v${tpl.version_number}`
  });
  if (!ok) return;
  inspectionChecklistsStore.value = inspectionChecklistsStore.value.filter((x) => x.id !== tpl.id);
  selectedChecklistIds.value = selectedChecklistIds.value.filter((id) => id !== tpl.id);
  if (inspectedChecklist.value?.id === tpl.id) {
    showChecklistDrawer.value = false;
    inspectedChecklist.value = null;
  }
  toast.success(`Deleted checklist ${tpl.code} v${tpl.version_number}.`);
};

const handleBulkDeactivateChecklists = async () => {
  const targets = inspectionChecklistsStore.value.filter((c) =>
    selectedChecklistIds.value.includes(c.id)
  );
  if (targets.length === 0) return;
  const ok = await confirmDeactivate({
    entityType: targets.length === 1 ? 'Inspection Checklist' : 'Inspection Checklists',
    entityName:
      targets.length === 1
        ? `${targets[0].code} v${targets[0].version_number}`
        : `${targets.length} selected checklists`,
    count: targets.length
  });
  if (!ok) return;
  const set = new Set(targets.map((t) => t.id));
  inspectionChecklistsStore.value.forEach((c) => {
    if (set.has(c.id)) c.state = 'inactive';
  });
  selectedChecklistIds.value = [];
  toast.success(`Deactivated ${targets.length} checklist template(s).`);
};

const handleBulkDeleteChecklists = async () => {
  const targets = inspectionChecklistsStore.value.filter((c) =>
    selectedChecklistIds.value.includes(c.id)
  );
  if (targets.length === 0) return;
  const locked = targets.filter((c) => isChecklistInUse(c.id));
  if (locked.length > 0) {
    toast.error(
      `Cannot delete ${locked.map((c) => `${c.code} v${c.version_number}`).join(', ')}: referenced by existing inspections.`
    );
    return;
  }
  const ok = await confirmDelete({
    entityType: targets.length === 1 ? 'Inspection Checklist' : 'Inspection Checklists',
    entityName:
      targets.length === 1
        ? `${targets[0].code} v${targets[0].version_number}`
        : `${targets.length} selected checklists`,
    count: targets.length
  });
  if (!ok) return;
  const delSet = new Set(targets.map((t) => t.id));
  inspectionChecklistsStore.value = inspectionChecklistsStore.value.filter((c) => !delSet.has(c.id));
  selectedChecklistIds.value = [];
  toast.success(`Deleted ${delSet.size} checklist template(s).`);
};

const getChecklistRowActions = (tpl: InspectionChecklistRecord): DropdownMenuItem[] => {
  const inUse = isChecklistInUse(tpl.id);
  return [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => openChecklistDrawer(tpl)
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: inUse || tpl.state !== 'active',
      onClick: () => router.push(`/procurement/inspection-checklists/${tpl.id}/edit`)
    },
    {
      key: 'clone',
      label: 'Create Version',
      icon: Copy,
      onClick: () => handleCloneChecklistVersion(tpl)
    },
    {
      key: 'toggle-state',
      label: tpl.state === 'active' ? 'Deactivate' : 'Activate',
      icon: tpl.state === 'active' ? X : Check,
      onClick: () => handleToggleChecklistState(tpl)
    },
    { key: 'div-del', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: inUse,
      onClick: () => handleDeleteChecklist(tpl)
    }
  ];
};
</script>

<template>
  <div class="inspections-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Top White Card: 4 Operational KPIs + Primary Rounded Directory Tabs (Above-the-Metrics Rule) -->
    <section class="hub-top-card">
      <div class="metrics-grid">
        <MetricCard
          label="Total Inspections"
          :value="totalInspectionsCount"
          subtext="Logged quality checks"
          :icon="ClipboardCheck"
          :show-menu="false"
        />
        <MetricCard
          label="Cleared / Passed"
          :value="clearedInspectionsCount"
          subtext="Passed & conditional"
          :icon="CheckCircle2"
          :show-menu="false"
        />
        <MetricCard
          label="Failed Checks"
          :value="failedInspectionsCount"
          subtext="Non-conforming receipts"
          :icon="AlertTriangle"
          :show-menu="false"
        />
        <MetricCard
          label="Active Checklists"
          :value="activeChecklistsCount"
          subtext="Versioned QC templates"
          :icon="ClipboardList"
          :show-menu="false"
        />
      </div>

      <div class="hub-tabs-row">
        <BaseTabs v-model="activeTab" :tabs="directoryTabs" type="rounded" />
      </div>
    </section>

    <!-- TAB 1: QUALITY INSPECTIONS DIRECTORY TABLE -->
    <template v-if="activeTab === 'daily'">
      <AppDataTable
        title="Quality Inspections"
        subtitle="Record receipt inspections, checklist readings, committee quorum sign-offs, and line verdicts."
        v-model:searchQuery="searchQuery"
        searchPlaceholder="Search inspection..."
        :showSearch="true"
        :showFilter="true"
        :filterCount="activeFilterCount"
        :showSort="true"
        :sortOptions="sortOptions"
        v-model:currentSort="sortKey"
        v-model:sortOrder="sortOrder"
        :showColumns="true"
        :columns="columns"
        :showFullscreen="true"
        cellDensity="compact"
        headerColor="gray"
        :totalEntries="filteredInspections.length"
        v-model:currentPage="currentPage"
        v-model:perPage="perPage"
        :showPagination="true"
        @toggleColumn="handleToggleColumn"
        @resetFilter="resetFilters"
      >
        <template #actions>
          <AppButton
            variant="primary"
            size="md"
            @click="router.push('/procurement/inspections/create')"
          >
            <template #icon-left><Plus :size="15" /></template>
            Create Inspection
          </AppButton>
        </template>

        <template #filter-panel>
          <div class="filter-panel-grid">
            <FormSelect
              v-model="filterResult"
              label="Result"
              placeholder="All Results"
              :options="inspectionResultOptions"
              :clearable="true"
              :teleport="true"
            />
            <FormSelect
              v-model="filterType"
              label="Methodology"
              placeholder="All Methodologies"
              :options="inspectionTypeOptions"
              :clearable="true"
              :teleport="true"
            />
            <FormSelect
              v-model="filterStatus"
              label="Status"
              placeholder="All Statuses"
              :options="statusFilterOptions"
              :clearable="true"
              :teleport="true"
            />
            <FormSelect
              v-model="filterState"
              label="State"
              placeholder="All States"
              :options="stateFilterOptions"
              :clearable="true"
              :teleport="true"
            />
          </div>
        </template>

        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox size="sm"
                    :modelValue="isAllSelected"
                    :indeterminate="isPartiallySelected"
                    aria-label="Select all quality inspections"
                    @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                  />
              </th>
              <th class="th-row-num">#</th>
              <th v-if="isColVisible('inspection_number')" class="th-lead">
                <div class="lead-cell-wrap">

                  <button
                    type="button"
                    class="th-sort-btn"
                    @click="toggleHeaderSort('inspection_number')"
                  >
                    <span>Inspection</span>
                    <ArrowUp
                      v-if="sortKey === 'inspection_number' && sortOrder === 'asc'"
                      :size="16"
                      class="th-sort-icon"
                    />
                    <ArrowDown
                      v-else-if="sortKey === 'inspection_number' && sortOrder === 'desc'"
                      :size="16"
                      class="th-sort-icon"
                    />
                  </button>
                </div>
              </th>
              <th v-if="isColVisible('supplier_name')">
                <button
                  type="button"
                  class="th-sort-btn"
                  @click="toggleHeaderSort('supplier_name')"
                >
                  <span>Supplier</span>
                  <ArrowUp
                    v-if="sortKey === 'supplier_name' && sortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="sortKey === 'supplier_name' && sortOrder === 'desc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                </button>
              </th>
              <th v-if="isColVisible('inspection_type')">Methodology</th>
              <th v-if="isColVisible('inspected_at')">
                <button
                  type="button"
                  class="th-sort-btn"
                  @click="toggleHeaderSort('inspected_at')"
                >
                  <span>Inspected Date</span>
                  <ArrowUp
                    v-if="sortKey === 'inspected_at' && sortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="sortKey === 'inspected_at' && sortOrder === 'desc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                </button>
              </th>
              <th v-if="isColVisible('overall_result')">
                <button
                  type="button"
                  class="th-sort-btn"
                  @click="toggleHeaderSort('overall_result')"
                >
                  <span>Result</span>
                  <ArrowUp
                    v-if="sortKey === 'overall_result' && sortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="sortKey === 'overall_result' && sortOrder === 'desc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                </button>
              </th>
              <th v-if="isColVisible('status')">
                <button type="button" class="th-sort-btn" @click="toggleHeaderSort('status')">
                  <span>Status</span>
                  <ArrowUp
                    v-if="sortKey === 'status' && sortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="sortKey === 'status' && sortOrder === 'desc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                </button>
              </th>
              <th v-if="isColVisible('goods_receipt_number')">Receipt (GRN)</th>
              <th v-if="isColVisible('purchase_order_number')">Purchase Order</th>
              <th v-if="isColVisible('store_location')">Store Location</th>
              <th v-if="isColVisible('committee_name')">Committee</th>
              <th v-if="isColVisible('checklist_name')">Checklist</th>
              <th v-if="isColVisible('inspector_name')">Inspector</th>
              <th v-if="isColVisible('certificate_reference')">Certificate Ref</th>
              <th v-if="isColVisible('sample_size')">Sample Size</th>
              <th v-if="isColVisible('state')">State</th>
              <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="paginatedInspections.length === 0">
              <td :colspan="visibleColCount + 2" class="empty-row-cell">
                <div class="empty-state-box">
                  <ClipboardCheck :size="30" class="empty-state-icon" />
                  <p class="empty-state-title">No quality inspections found</p>
                  <p class="empty-state-sub">
                    Adjust your search or filters, or create a new quality inspection.
                  </p>
                </div>
              </td>
            </tr>

            <tr
              v-for="(insp, _rowIdx) in paginatedInspections"
              :key="insp.id"
              class="erp-row"
              :class="{ 'row-selected': selectedRowIds.includes(insp.id) }"
              @click="router.push(`/procurement/inspections/${insp.id}`)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox size="sm"
                    :modelValue="selectedRowIds.includes(insp.id)"
                    :aria-label="`Select ${insp.inspection_number}`"
                    @update:modelValue="toggleSelectRow(insp.id)"
                  />
              </td>
              <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
              <td v-if="isColVisible('inspection_number')" class="td-lead" @click.stop>
                <div class="lead-cell-wrap">

                  <div
                    class="lead-text-stack"
                    @click="router.push(`/procurement/inspections/${insp.id}`)"
                  >
                    <span class="cell-primary-title tabular-nums">
                      {{ insp.inspection_number }}
                    </span>
                    <span class="cell-subtext tabular-nums">
                      {{ insp.goods_receipt_number }} · {{ insp.purchase_order_number }}
                    </span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible('supplier_name')">
                <div class="supplier-inline">
                  <BaseAvatar
                    :src="getSupplierLogoUrl(insp.supplier_id, insp.supplier_name)"
                    :name="insp.supplier_name"
                    size="xs"
                    status="company"
                    :bordered="true"
                    :placeholder="!getSupplierLogoUrl(insp.supplier_id, insp.supplier_name)"
                  />
                  <span class="cell-tertiary-text cell-truncate">{{ insp.supplier_name }}</span>
                </div>
              </td>
              <td v-if="isColVisible('inspection_type')">
                <span class="cell-tertiary-text">
                  {{ formatInspectionTypeLabel(insp.inspection_type) }}
                </span>
              </td>
              <td v-if="isColVisible('inspected_at')">
                <span class="cell-tertiary-text tabular-nums">
                  {{ formatDisplayDate(insp.inspected_at) }}
                </span>
              </td>
              <td v-if="isColVisible('overall_result')">
                <BaseBadge :color="getInspectionResultBadgeColor(insp.overall_result)" size="sm">
                  {{ formatResultLabel(insp.overall_result) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('status')">
                <BaseBadge
                  clickable
                  :color="getInspectionStatusBadgeColor(insp.status)"
                  size="sm"
                  title="Click to change inspection status"
                  @click="handleOpenInspectionStatusTransition(insp)"
                >
                  {{ formatStatusLabel(insp.status) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('goods_receipt_number')">
                <span class="cell-tertiary-text tabular-nums">
                  {{ insp.goods_receipt_number }}
                </span>
              </td>
              <td v-if="isColVisible('purchase_order_number')">
                <span class="cell-tertiary-text tabular-nums">
                  {{ insp.purchase_order_number }}
                </span>
              </td>
              <td v-if="isColVisible('store_location')">
                <span class="cell-tertiary-text cell-truncate">
                  {{ getGrnLocationName(insp.goods_receipt_id) }}
                </span>
              </td>
              <td v-if="isColVisible('committee_name')">
                <span class="cell-tertiary-text cell-truncate">
                  {{ insp.committee_name || 'Individual' }}
                </span>
              </td>
              <td v-if="isColVisible('checklist_name')">
                <span class="cell-tertiary-text cell-truncate">
                  {{ insp.checklist_name || '—' }}
                </span>
              </td>
              <td v-if="isColVisible('inspector_name')">
                <span class="cell-tertiary-text cell-truncate">
                  {{ insp.inspector_name || insp.inspected_by || '—' }}
                </span>
              </td>
              <td v-if="isColVisible('certificate_reference')">
                <span class="cell-tertiary-text tabular-nums">
                  {{ insp.certificate_reference || '—' }}
                </span>
              </td>
              <td v-if="isColVisible('sample_size')">
                <span class="cell-tertiary-text tabular-nums">
                  {{ insp.sample_size ? formatNumber(insp.sample_size) : '—' }}
                </span>
              </td>
              <td v-if="isColVisible('state')">
                <BaseBadge
                  clickable
                  :color="insp.state === 'active' ? 'success' : 'gray'"
                  size="sm"
                  title="Click to change record state"
                  @click="handleOpenInspectionStateTransition(insp)"
                >
                  {{ insp.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
                <BaseDropdownMenu
                  :items="getInspectionRowActions(insp)"
                  align="right"
                  minWidth="208px"
                >
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      title="Inspection Actions"
                      aria-label="Inspection actions"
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
      </AppDataTable>

      <TableFloatingBar
        :show="selectedRowIds.length > 0"
        :selectedCount="selectedRowIds.length"
        :totalCount="filteredInspections.length"
        :showChangeStatus="false"
        :showActivate="false"
        :showDuplicate="false"
        :showEdit="false"
        :showExport="false"
        :showMore="false"
        :showDeactivate="true"
        :showDelete="true"
        @selectAll="selectAllFiltered"
        @clearSelection="selectedRowIds = []"
        @deactivate="handleBulkDeactivateInspections"
        @delete="handleBulkDeleteInspections"
      />
    </template>

    <!-- TAB 2: INSPECTION CHECKLISTS DIRECTORY TABLE -->
    <template v-else>
      <AppDataTable
        title="Inspection Checklists"
        subtitle="Manage versioned quality templates and specification thresholds applied during receipt inspections."
        v-model:searchQuery="clSearchQuery"
        searchPlaceholder="Search checklist..."
        :showSearch="true"
        :showFilter="true"
        :filterCount="clActiveFilterCount"
        :showSort="true"
        :sortOptions="clSortOptions"
        v-model:currentSort="clSortKey"
        v-model:sortOrder="clSortOrder"
        :showColumns="true"
        :columns="checklistColumns"
        :showFullscreen="true"
        cellDensity="compact"
        headerColor="gray"
        :totalEntries="filteredChecklists.length"
        v-model:currentPage="clCurrentPage"
        v-model:perPage="clPerPage"
        :showPagination="true"
        @toggleColumn="handleToggleChecklistColumn"
        @resetFilter="resetChecklistFilters"
      >
        <template #actions>
          <AppButton
            variant="primary"
            size="md"
            @click="router.push('/procurement/inspection-checklists/create')"
          >
            <template #icon-left><Plus :size="15" /></template>
            Create Checklist
          </AppButton>
        </template>

        <template #filter-panel>
          <div class="filter-panel-grid">
            <FormSelect
              v-model="clFilterType"
              label="Methodology"
              placeholder="All Methodologies"
              :options="inspectionTypeOptions"
              :clearable="true"
              :teleport="true"
            />
            <FormSelect
              v-model="clFilterMandatory"
              label="Enforcement"
              placeholder="All Templates"
              :options="enforcementFilterOptions"
              :clearable="true"
              :teleport="true"
            />
            <FormSelect
              v-model="clFilterState"
              label="State"
              placeholder="All States"
              :options="stateFilterOptions"
              :clearable="true"
              :teleport="true"
            />
          </div>
        </template>

        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox size="sm"
                    :modelValue="isAllChecklistsSelected"
                    :indeterminate="isPartiallyChecklistsSelected"
                    aria-label="Select all inspection checklists"
                    @update:modelValue="(v) => toggleSelectAllChecklists(Boolean(v))"
                  />
              </th>
              <th class="th-row-num">#</th>
              <th v-if="isClColVisible('checklist')" class="th-lead">
                <div class="lead-cell-wrap">

                  <button
                    type="button"
                    class="th-sort-btn"
                    @click="toggleChecklistHeaderSort('name')"
                  >
                    <span>Checklist</span>
                    <ArrowUp
                      v-if="clSortKey === 'name' && clSortOrder === 'asc'"
                      :size="16"
                      class="th-sort-icon"
                    />
                    <ArrowDown
                      v-else-if="clSortKey === 'name' && clSortOrder === 'desc'"
                      :size="16"
                      class="th-sort-icon"
                    />
                  </button>
                </div>
              </th>
              <th v-if="isClColVisible('procurement_category_name')">Category Scope</th>
              <th v-if="isClColVisible('inspection_type')">Methodology</th>
              <th v-if="isClColVisible('version_number')">
                <button
                  type="button"
                  class="th-sort-btn"
                  @click="toggleChecklistHeaderSort('version_number')"
                >
                  <span>Version</span>
                  <ArrowUp
                    v-if="clSortKey === 'version_number' && clSortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="clSortKey === 'version_number' && clSortOrder === 'desc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                </button>
              </th>
              <th v-if="isClColVisible('items_count')">Items</th>
              <th v-if="isClColVisible('is_mandatory')">Enforcement</th>
              <th v-if="isClColVisible('effective_from')">Effective From</th>
              <th v-if="isClColVisible('effective_to')">Effective Until</th>
              <th v-if="isClColVisible('state')">State</th>
              <th v-if="isClColVisible('actions')" class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="paginatedChecklists.length === 0">
              <td :colspan="visibleClColCount + 2" class="empty-row-cell">
                <div class="empty-state-box">
                  <ClipboardList :size="30" class="empty-state-icon" />
                  <p class="empty-state-title">No inspection checklists found</p>
                  <p class="empty-state-sub">
                    Adjust your filters or create a reusable inspection checklist template.
                  </p>
                </div>
              </td>
            </tr>

            <tr
              v-for="(tpl, _rowIdx) in paginatedChecklists"
              :key="tpl.id"
              class="erp-row"
              :class="{ 'row-selected': selectedChecklistIds.includes(tpl.id) }"
              @click="openChecklistDrawer(tpl)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox size="sm"
                    :modelValue="selectedChecklistIds.includes(tpl.id)"
                    :aria-label="`Select ${tpl.name}`"
                    @update:modelValue="toggleSelectChecklist(tpl.id)"
                  />
              </td>
              <td class="td-row-num tabular-nums">{{ ((clCurrentPage - 1) * clPerPage) + _rowIdx + 1 }}</td>
              <td v-if="isClColVisible('checklist')" class="td-lead" @click.stop>
                <div class="lead-cell-wrap">

                  <div class="lead-text-stack" @click="openChecklistDrawer(tpl)">
                    <span class="cell-primary-title">{{ tpl.name }}</span>
                    <span class="cell-subtext tabular-nums">{{ tpl.code }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isClColVisible('procurement_category_name')">
                <span class="cell-tertiary-text cell-truncate">
                  {{ tpl.procurement_category_name || 'All Categories' }}
                </span>
              </td>
              <td v-if="isClColVisible('inspection_type')">
                <span class="cell-tertiary-text">
                  {{ formatInspectionTypeLabel(tpl.inspection_type) }}
                </span>
              </td>
              <td v-if="isClColVisible('version_number')">
                <span class="cell-tertiary-text tabular-nums">v{{ tpl.version_number }}</span>
              </td>
              <td v-if="isClColVisible('items_count')">
                <span class="cell-tertiary-text tabular-nums">
                  {{ tpl.items.length }} {{ tpl.items.length === 1 ? 'item' : 'items' }}
                </span>
              </td>
              <td v-if="isClColVisible('is_mandatory')">
                <BaseBadge :color="tpl.is_mandatory ? 'indigo' : 'blue'" size="sm">
                  {{ tpl.is_mandatory ? 'Mandatory' : 'Optional' }}
                </BaseBadge>
              </td>
              <td v-if="isClColVisible('effective_from')">
                <span class="cell-tertiary-text tabular-nums">
                  {{ formatDisplayDate(tpl.effective_from) }}
                </span>
              </td>
              <td v-if="isClColVisible('effective_to')">
                <span class="cell-tertiary-text tabular-nums">
                  {{ tpl.effective_to ? formatDisplayDate(tpl.effective_to) : 'Open-ended' }}
                </span>
              </td>
              <td v-if="isClColVisible('state')" @click.stop>
                <BaseBadge
                  clickable
                  :color="tpl.state === 'active' ? 'success' : 'gray'"
                  size="sm"
                  @click="openStateModal({
                    entityType: 'Inspection Checklist',
                    entityName: `${tpl.name} (${tpl.code})`,
                    current: tpl.state,
                    onApply: (next) => { tpl.state = next; }
                  })"
                >
                  {{ tpl.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td v-if="isClColVisible('actions')" class="td-actions" @click.stop>
                <BaseDropdownMenu
                  :items="getChecklistRowActions(tpl)"
                  align="right"
                  minWidth="210px"
                >
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      title="Checklist Actions"
                      aria-label="Checklist actions"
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
      </AppDataTable>

      <TableFloatingBar
        :show="selectedChecklistIds.length > 0"
        :selectedCount="selectedChecklistIds.length"
        :totalCount="filteredChecklists.length"
        :showChangeStatus="false"
        :showActivate="false"
        :showDuplicate="false"
        :showEdit="false"
        :showExport="false"
        :showMore="false"
        :showDeactivate="true"
        :showDelete="true"
        @selectAll="selectAllFilteredChecklists"
        @clearSelection="selectedChecklistIds = []"
        @deactivate="handleBulkDeactivateChecklists"
        @delete="handleBulkDeleteChecklists"
      />
    </template>

    <!-- RIGHT SLIDE-OVER DRAWER: Checklist Template Inspector (Surface Escalation Law) -->
    <BaseDrawer
      v-model:show="showChecklistDrawer"
      position="right"
      width="700px"
      :title="inspectedChecklist ? inspectedChecklist.name : 'Inspection Checklist'"
      :subtitle="inspectedChecklist ? `${inspectedChecklist.code} · Version v${inspectedChecklist.version_number}` : ''"
    >
      <template v-if="inspectedChecklist" #badge>
        <BaseBadge :color="inspectedChecklist.state === 'active' ? 'success' : 'gray'" size="sm">
          {{ inspectedChecklist.state === 'active' ? 'Active' : 'Inactive' }}
        </BaseBadge>
      </template>

      <div v-if="inspectedChecklist" class="drawer-stack">
        <!-- Primary Child Table Immediately Visible at Top -->
        <div class="drawer-table-card">
          <div class="drawer-table-head">
            <span class="drawer-table-title">Checklist Verification Items</span>
            <span class="drawer-table-count tabular-nums">
              {{ inspectedChecklist.items.length }}
              {{ inspectedChecklist.items.length === 1 ? 'item' : 'items' }}
            </span>
          </div>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Item</th>
                  <th>Method</th>
                  <th>Pass Criteria</th>
                  <th>Rule</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in inspectedChecklist.items" :key="item.id">
                  <td class="td-lead">
                    <div class="lead-text-stack">
                      <span class="cell-primary-title">{{ item.description }}</span>
                      <span class="cell-subtext tabular-nums">{{ item.item_code }}</span>
                    </div>
                  </td>
                  <td>
                    <span class="cell-tertiary-text">{{ item.inspection_method || '—' }}</span>
                  </td>
                  <td>
                    <span class="cell-tertiary-text tabular-nums">
                      {{ formatChecklistItemRule(item) }}
                    </span>
                  </td>
                  <td>
                    <BaseBadge :color="item.is_mandatory ? 'indigo' : 'blue'" size="sm">
                      {{ item.is_mandatory ? 'Mandatory' : 'Advisory' }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Collapsed General Template Metadata (3-Column Grid) -->
        <BaseCollapsible
          title="Template Metadata & Scope"
          :default-open="false"
          surface="subtle"
          radius="md"
        >
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Category Scope</span>
              <span class="kv-value">
                {{ inspectedChecklist.procurement_category_name || 'All Categories' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Methodology</span>
              <span class="kv-value">
                {{ formatInspectionTypeLabel(inspectedChecklist.inspection_type) }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Enforcement</span>
              <span class="kv-value">
                {{ inspectedChecklist.is_mandatory ? 'Mandatory Gate' : 'Optional' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Effective From</span>
              <span class="kv-value tabular-nums">
                {{ formatDisplayDate(inspectedChecklist.effective_from) }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Effective Until</span>
              <span class="kv-value tabular-nums">
                {{
                  inspectedChecklist.effective_to
                    ? formatDisplayDate(inspectedChecklist.effective_to)
                    : 'Open-ended'
                }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Version Lock</span>
              <span class="kv-value">
                {{ isChecklistInUse(inspectedChecklist.id) ? 'In Use (Immutable)' : 'Editable' }}
              </span>
            </div>
          </div>
          <div v-if="inspectedChecklist.description" class="drawer-notes">
            <span class="kv-label">Description</span>
            <p class="drawer-prose">{{ inspectedChecklist.description }}</p>
          </div>
        </BaseCollapsible>
      </div>

      <template v-if="inspectedChecklist" #footer>
        <AppButton
          variant="secondary-gray"
          size="md"
          @click="handleCloneChecklistVersion(inspectedChecklist)"
        >
          <template #icon-left><Copy :size="14" /></template>
          Create Version
        </AppButton>
        <AppButton
          v-if="!isChecklistInUse(inspectedChecklist.id) && inspectedChecklist.state === 'active'"
          variant="primary"
          size="md"
          @click="
            showChecklistDrawer = false;
            router.push(`/procurement/inspection-checklists/${inspectedChecklist.id}/edit`);
          "
        >
          Edit Checklist
        </AppButton>
      </template>
    </BaseDrawer>
  </div>
</template>

<style scoped>
.inspections-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.hub-top-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.hub-tabs-row {
  display: flex;
  align-items: center;
}

.filter-panel-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.filter-panel-grid > * {
  flex: 1 1 200px;
  min-width: 180px;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
  font-family: var(--qmt-font-family-sans);
}

.erp-table thead th {
  text-align: left;
  height: 34px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: var(--qmt-font-weight-semibold, 600);
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-primary, #fafafa);
  padding: var(--qmt-table-head-compact-padding-y, 7px) 14px;
  white-space: nowrap;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-table tbody td {
  height: 38px;
  padding: 7px 14px;
  vertical-align: middle;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-sm, 13px);
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.erp-row {
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.erp-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.row-selected {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.drawer-table-card .th-lead,
.drawer-table-card .td-lead {
  padding-left: 24px !important;
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.lead-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  cursor: pointer;
}

/* Lead column primary = Secondary (#404040); lead subtitle & standard columns = Tertiary (#737373) */
.cell-primary-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.35;
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.35;
}

.cell-tertiary-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-truncate {
  display: inline-block;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: transparent;
  border: none;
  padding: 0;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.th-sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
}

.th-actions,
.td-actions {
  width: 80px;
  text-align: center !important;
  padding-right: 24px !important;
}

.btn-action-dots {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.btn-action-dots:hover {
  background: var(--alias-color-background-tertiary, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.empty-row-cell {
  padding: 40px 24px !important;
  text-align: center;
}

.empty-state-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.empty-state-icon {
  color: var(--alias-color-icon-tertiary, #737373);
  margin-bottom: 4px;
}

.empty-state-title {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-state-sub {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Checklist Drawer Styles */
.drawer-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.drawer-table-card {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  overflow: hidden;
}

.drawer-table-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.drawer-table-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.drawer-table-count {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.table-scroll {
  overflow-x: auto;
}

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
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

.drawer-notes {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.drawer-prose {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.5;
  color: var(--alias-color-text-tertiary, #737373);
}

@media (max-width: 1120px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid,
  .kv-grid-3 {
    grid-template-columns: 1fr;
  }
}

.supplier-inline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 220px;
}
</style>
