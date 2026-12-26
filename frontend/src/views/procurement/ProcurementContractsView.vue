<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Plus,
  Eye,
  Edit2,
  Trash2,
  MoreVertical,
  ToggleLeft,
  ToggleRight,
  FileText,
  ShieldCheck,
  Clock,
  BookOpen,
  RefreshCw,
  CopyPlus,
  ArrowUp,
  ArrowDown,
  PenLine
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import AppDataTable from '../../components/common/tables/AppDataTable.vue';
import { type ColumnDef, type SortOption } from '../../components/common/tables/BaseTable.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormCheckboxCard from '../../components/common/forms/FormCheckboxCard.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import { getSupplierLogoUrl } from './supplierData';
import {
  procurementContractsStore,
  procurementClausesStore,
  type ProcurementContractRecord,
  type ProcurementClauseRecord,
  type ContractAmendmentType,
  contractTypeOptions,
  contractStatusOptions,
  contractAmendmentTypeOptions,
  clauseTypeOptions,
  getContractCurrentValue,
  getAmendmentCumulativeVariancePercent,
  createContractAmendment,
  isClauseVersionUsed,
  getContractsUsingClause,
  todayIso,
  formatCurrency,
  formatDisplayDate,
  formatContractTypeLabel,
  formatContractStatusLabel,
  formatClauseTypeLabel,
  getContractStatusBadgeColor
} from './contractGuaranteeClaimData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmAction } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenContractStatusTransition = (c: ProcurementContractRecord) => {
  const reasonRequired = new Set(['suspended', 'terminated', 'expired', 'closed']);
  openStatusModal({
    entityType: 'Procurement Contract',
    entityName: `${c.title} (${c.contract_number})`,
    current: c.status,
    currentLabel: formatContractStatusLabel(c.status),
    currentColor: getContractStatusBadgeColor(c.status),
    options: contractStatusOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: getContractStatusBadgeColor(opt.value),
      requiresReason: reasonRequired.has(opt.value),
      reasonLabel: `${opt.label} Reason`,
      reasonPlaceholder: `Explain why contract ${c.contract_number} is marked ${opt.label}...`
    })),
    onApply: (nextStatus, reason) => {
      c.status = nextStatus as ProcurementContractRecord['status'];
      toast.success(
        `${c.contract_number} status updated to ${formatContractStatusLabel(c.status)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenContractStateTransition = (c: ProcurementContractRecord) => {
  openStateModal({
    entityType: 'Procurement Contract',
    entityName: `${c.title} (${c.contract_number})`,
    current: c.state,
    onApply: (nextState, reason) => {
      c.state = nextState;
      toast.success(
        `${c.contract_number} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Procurement Contracts' }];

type HubTab = 'contracts' | 'clauses';
const activeTab = ref<HubTab>(route.query.tab === 'clauses' ? 'clauses' : 'contracts');

watch(
  () => route.query.tab,
  (tab) => {
    if (tab === 'clauses' || tab === 'contracts') {
      activeTab.value = tab;
    }
  }
);

// Passive directory tabs omit count badges per Haleta ERP standard
const tabOptions: BaseTabItem<HubTab>[] = [
  { id: 'contracts', label: 'Contracts' },
  { id: 'clauses', label: 'Clause Library' }
];

// ─── KPI Metrics (Nested inside Top White Hub Card) ─────────────────────────
const activeContractRecords = computed(() =>
  procurementContractsStore.value.filter((c) => c.state === 'active')
);
const activeClauseRecords = computed(() =>
  procurementClausesStore.value.filter((cl) => cl.state === 'active')
);
const totalContractsCount = computed(
  () => activeContractRecords.value.filter((c) => c.status !== 'cancelled').length
);
const inEffectCount = computed(
  () => activeContractRecords.value.filter((c) => c.status === 'active').length
);
const inWorkflowCount = computed(
  () =>
    activeContractRecords.value.filter((c) =>
      ['draft', 'under_negotiation', 'pending_signature'].includes(c.status)
    ).length
);
const activeClausesCount = computed(() => activeClauseRecords.value.length);
const mandatoryClausesCount = computed(
  () => activeClauseRecords.value.filter((cl) => cl.is_mandatory).length
);

const stateFilterOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

// ─── TAB 1: CONTRACTS TABLE (6 Clean Default Columns; State & Secondary Hidden) ──
const searchQuery = ref('');
const filterType = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('effective_to');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedContractIds = ref<number[]>([]);

watch([searchQuery, filterType, filterStatus, filterState], () => {
  currentPage.value = 1;
});

const contractColumns = ref<ColumnDef[]>([
  { key: 'contract_number', label: 'Contract', visible: true, hideable: false },
  { key: 'supplier_name', label: 'Supplier', visible: true },
  { key: 'contract_value', label: 'Current Value', visible: true },
  { key: 'effective_to', label: 'Effective To', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'contract_type', label: 'Contract Type', visible: false },
  { key: 'contract_owner_name', label: 'Contract Owner', visible: false },
  { key: 'effective_from', label: 'Effective From', visible: false },
  { key: 'auto_renew', label: 'Auto-Renew', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const contractSortOptions: SortOption[] = [
  { key: 'effective_to', label: 'Effective To' },
  { key: 'contract_number', label: 'Contract #' },
  { key: 'supplier_name', label: 'Supplier' },
  { key: 'contract_value', label: 'Current Value' },
  { key: 'status', label: 'Status' }
];

const toggleContractSort = (key: string) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
};

const filteredContracts = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return procurementContractsStore.value.filter((c) => {
    if (filterType.value && c.contract_type !== filterType.value) return false;
    if (filterStatus.value && c.status !== filterStatus.value) return false;
    if (filterState.value && c.state !== filterState.value) return false;
    if (!q) return true;
    return (
      c.contract_number.toLowerCase().includes(q) ||
      c.title.toLowerCase().includes(q) ||
      c.supplier_name.toLowerCase().includes(q) ||
      c.contract_owner_name.toLowerCase().includes(q)
    );
  });
});

const sortedContracts = computed(() => {
  const arr = [...filteredContracts.value];
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  arr.sort((a, b) => {
    if (sortKey.value === 'contract_value') {
      return (getContractCurrentValue(a) - getContractCurrentValue(b)) * dir;
    }
    const va = String((a as unknown as Record<string, unknown>)[sortKey.value] || '');
    const vb = String((b as unknown as Record<string, unknown>)[sortKey.value] || '');
    return va.localeCompare(vb) * dir;
  });
  return arr;
});

const paginatedContracts = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return sortedContracts.value.slice(start, start + perPage.value);
});

const contractFilterCount = computed(
  () => [filterType.value, filterStatus.value, filterState.value].filter(Boolean).length
);

const resetContractFilters = () => {
  filterType.value = '';
  filterStatus.value = '';
  filterState.value = '';
  searchQuery.value = '';
  currentPage.value = 1;
};

const toggleContractCol = (key: string) => {
  const col = contractColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = col.visible === false;
};

const isContractColVisible = (key: string) => {
  const col = contractColumns.value.find((c) => c.key === key);
  return col ? col.visible !== false : true;
};

const visibleContractColCount = computed(
  () => contractColumns.value.filter((c) => c.visible !== false).length
);

const isAllContractsSelected = computed(
  () =>
    paginatedContracts.value.length > 0 &&
    paginatedContracts.value.every((r) => selectedContractIds.value.includes(r.id))
);

const isContractsIndeterminate = computed(
  () =>
    paginatedContracts.value.some((r) => selectedContractIds.value.includes(r.id)) &&
    !isAllContractsSelected.value
);

const toggleSelectAllContracts = (checked: boolean) => {
  const pageIds = paginatedContracts.value.map((r) => r.id);
  if (checked) {
    selectedContractIds.value = Array.from(new Set([...selectedContractIds.value, ...pageIds]));
  } else {
    selectedContractIds.value = selectedContractIds.value.filter((id) => !pageIds.includes(id));
  }
};

const selectAllFilteredContracts = () => {
  selectedContractIds.value = filteredContracts.value.map((r) => r.id);
};

const toggleContractRowSelect = (id: number) => {
  selectedContractIds.value = selectedContractIds.value.includes(id)
    ? selectedContractIds.value.filter((x) => x !== id)
    : [...selectedContractIds.value, id];
};

// ─── TAB 2: CLAUSE LIBRARY TABLE (6 Clean Default Columns) ──────────────────
const clauseSearch = ref('');
const filterClauseType = ref('');
const filterClauseState = ref('');
const clauseSortKey = ref('display_order');
const clauseSortOrder = ref<'asc' | 'desc'>('asc');
const clausePage = ref(1);
const clausePerPage = ref(10);
const selectedClauseIds = ref<number[]>([]);

const showClauseDrawer = ref(false);
const inspectedClause = ref<ProcurementClauseRecord | null>(null);

const openClauseDrawer = (cl: ProcurementClauseRecord) => {
  inspectedClause.value = cl;
  showClauseDrawer.value = true;
};

const inspectedClauseContracts = computed(() =>
  inspectedClause.value ? getContractsUsingClause(inspectedClause.value.id) : []
);

watch([clauseSearch, filterClauseType, filterClauseState], () => {
  clausePage.value = 1;
});

const clauseColumns = ref<ColumnDef[]>([
  { key: 'title', label: 'Clause Name', visible: true, hideable: false },
  { key: 'clause_type', label: 'Clause Type', visible: true },
  { key: 'contract_type', label: 'Contract Scope', visible: true },
  { key: 'is_mandatory', label: 'Mandatory', visible: true },
  { key: 'version_number', label: 'Version', visible: true },
  { key: 'procurement_category_name', label: 'Category Scope', visible: false },
  { key: 'effective_from', label: 'Effective From', visible: false },
  { key: 'effective_to', label: 'Effective To', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const clauseSortOptions: SortOption[] = [
  { key: 'display_order', label: 'Display Order' },
  { key: 'code', label: 'Clause Code' },
  { key: 'title', label: 'Clause Name' },
  { key: 'version_number', label: 'Version' },
  { key: 'effective_from', label: 'Effective From' }
];

const toggleClauseSort = (key: string) => {
  if (clauseSortKey.value === key) {
    clauseSortOrder.value = clauseSortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    clauseSortKey.value = key;
    clauseSortOrder.value = 'asc';
  }
};

const filteredClauses = computed(() => {
  const q = clauseSearch.value.trim().toLowerCase();
  return procurementClausesStore.value.filter((cl) => {
    if (filterClauseType.value && cl.clause_type !== filterClauseType.value) return false;
    if (filterClauseState.value && cl.state !== filterClauseState.value) return false;
    if (!q) return true;
    return cl.code.toLowerCase().includes(q) || cl.title.toLowerCase().includes(q);
  });
});

const sortedClauses = computed(() => {
  const arr = [...filteredClauses.value];
  const dir = clauseSortOrder.value === 'asc' ? 1 : -1;
  arr.sort((a, b) => {
    if (clauseSortKey.value === 'display_order' || clauseSortKey.value === 'version_number') {
      return ((a[clauseSortKey.value] ?? 0) - (b[clauseSortKey.value] ?? 0)) * dir;
    }
    const va = String((a as unknown as Record<string, unknown>)[clauseSortKey.value] || '');
    const vb = String((b as unknown as Record<string, unknown>)[clauseSortKey.value] || '');
    return va.localeCompare(vb) * dir;
  });
  return arr;
});

const paginatedClauses = computed(() => {
  const start = (clausePage.value - 1) * clausePerPage.value;
  return sortedClauses.value.slice(start, start + clausePerPage.value);
});

const clauseFilterCount = computed(
  () => [filterClauseType.value, filterClauseState.value].filter(Boolean).length
);

const resetClauseFilters = () => {
  filterClauseType.value = '';
  filterClauseState.value = '';
  clauseSearch.value = '';
  clausePage.value = 1;
};

const toggleClauseCol = (key: string) => {
  const col = clauseColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = col.visible === false;
};

const isClauseColVisible = (key: string) => {
  const col = clauseColumns.value.find((c) => c.key === key);
  return col ? col.visible !== false : true;
};

const visibleClauseColCount = computed(
  () => clauseColumns.value.filter((c) => c.visible !== false).length
);

const isAllClausesSelected = computed(
  () =>
    paginatedClauses.value.length > 0 &&
    paginatedClauses.value.every((cl) => selectedClauseIds.value.includes(cl.id))
);

const isClausesIndeterminate = computed(
  () =>
    paginatedClauses.value.some((cl) => selectedClauseIds.value.includes(cl.id)) &&
    !isAllClausesSelected.value
);

const toggleSelectAllClauses = (checked: boolean) => {
  const pageIds = paginatedClauses.value.map((cl) => cl.id);
  if (checked) {
    selectedClauseIds.value = Array.from(new Set([...selectedClauseIds.value, ...pageIds]));
  } else {
    selectedClauseIds.value = selectedClauseIds.value.filter((id) => !pageIds.includes(id));
  }
};

const selectAllFilteredClauses = () => {
  selectedClauseIds.value = filteredClauses.value.map((cl) => cl.id);
};

const toggleClauseRowSelect = (id: number) => {
  selectedClauseIds.value = selectedClauseIds.value.includes(id)
    ? selectedClauseIds.value.filter((x) => x !== id)
    : [...selectedClauseIds.value, id];
};

// ─── Raise Contract Amendment Modal ─────────────────────────────────────────
const showAmendmentModal = ref(false);
const amendmentTarget = ref<ProcurementContractRecord | null>(null);
const amendForm = ref({
  amendment_type: 'value' as ContractAmendmentType,
  value_after: 0,
  effective_from: todayIso(),
  reason: '',
  add_clause: false,
  clause_number: '',
  clause_title: '',
  clause_body: ''
});
const amendErrors = ref<{
  value_after?: string;
  effective_from?: string;
  reason?: string;
  clause_title?: string;
  clause_body?: string;
}>({});

const isEligibleForAmendment = (c: ProcurementContractRecord): boolean =>
  c.status === 'active' &&
  c.state === 'active' &&
  !(c.amendments || []).some((a) => a.state === 'active' && a.status === 'submitted');

const amendmentCurrentValue = computed(() =>
  amendmentTarget.value ? getContractCurrentValue(amendmentTarget.value) : 0
);

const previewCumulativeVariance = computed(() =>
  amendmentTarget.value
    ? getAmendmentCumulativeVariancePercent(
        amendmentTarget.value.contract_value,
        amendForm.value.value_after
      )
    : 0
);

const openAmendmentModal = (c: ProcurementContractRecord) => {
  amendmentTarget.value = c;
  amendForm.value = {
    amendment_type: 'value',
    value_after: getContractCurrentValue(c),
    effective_from: todayIso(),
    reason: '',
    add_clause: false,
    clause_number: `${(c.clauses || []).length + 1}.1`,
    clause_title: '',
    clause_body: ''
  };
  amendErrors.value = {};
  showAmendmentModal.value = true;
};

const handleSaveAmendment = () => {
  const target = amendmentTarget.value;
  if (!target) return;
  const errs: typeof amendErrors.value = {};
  if (!Number.isFinite(amendForm.value.value_after) || amendForm.value.value_after < 0) {
    errs.value_after = 'Value after amendment must be 0 or greater.';
  }
  if (!amendForm.value.effective_from) {
    errs.effective_from = 'Effective date is required.';
  }
  if (!amendForm.value.reason.trim()) {
    errs.reason = 'Amendment justification is required.';
  }
  if (amendForm.value.add_clause) {
    if (!amendForm.value.clause_title.trim()) errs.clause_title = 'Addendum clause name is required.';
    if (!amendForm.value.clause_body.trim()) errs.clause_body = 'Addendum clause body is required.';
  }
  amendErrors.value = errs;
  if (Object.keys(errs).length > 0) return;

  const res = createContractAmendment({
    contractId: target.id,
    amendmentType: amendForm.value.amendment_type,
    valueAfter: Number(amendForm.value.value_after),
    effectiveFrom: amendForm.value.effective_from,
    reason: amendForm.value.reason,
    clauseChange: amendForm.value.add_clause
      ? {
          clause_number: amendForm.value.clause_number,
          title: amendForm.value.clause_title,
          body: amendForm.value.clause_body
        }
      : null
  });
  if (!res.ok) {
    toast.error(res.error || 'Could not raise amendment.');
    return;
  }
  showAmendmentModal.value = false;
  toast.success(`Submitted Amendment #${res.amendment?.amendment_number} on ${target.contract_number}.`);
};

// ─── Row Action Handlers (Contracts & Clauses) ──────────────────────────────
const isContractDeleteLocked = (c: ProcurementContractRecord) => c.status !== 'draft';

const handleToggleContractState = async (c: ProcurementContractRecord) => {
  const deactivating = c.state === 'active';
  const confirmed = await confirmAction({
    tone: deactivating ? 'warning' : 'success',
    title: deactivating ? 'Deactivate contract?' : 'Activate contract?',
    entityType: 'Procurement Contract',
    entityName: `${c.contract_number} — ${c.title}`,
    message: deactivating
      ? 'Deactivated contracts remain archived for audit history but cannot be amended or renewed.'
      : 'This will restore the contract to active state.',
    confirmLabel: deactivating ? 'Deactivate' : 'Activate'
  });
  if (!confirmed) return;
  c.state = deactivating ? 'inactive' : 'active';
  toast.success(
    deactivating ? `${c.contract_number} marked Inactive.` : `${c.contract_number} restored to Active.`
  );
};

const handleDeleteContract = async (c: ProcurementContractRecord) => {
  if (isContractDeleteLocked(c)) {
    toast.error('Only Draft contracts can be deleted.');
    return;
  }
  const confirmed = await confirmDelete({
    entityType: 'Procurement Contract',
    entityName: `${c.contract_number} — ${c.title}`
  });
  if (!confirmed) return;
  procurementContractsStore.value = procurementContractsStore.value.filter((x) => x.id !== c.id);
  selectedContractIds.value = selectedContractIds.value.filter((id) => id !== c.id);
  toast.success(`Deleted ${c.contract_number}.`);
};

const handleBatchDeactivateContracts = async () => {
  const targets = procurementContractsStore.value.filter(
    (c) => selectedContractIds.value.includes(c.id) && c.state === 'active'
  );
  if (targets.length === 0) {
    toast.info('Selected contracts are already inactive.');
    return;
  }
  const confirmed = await confirmAction({
    tone: 'warning',
    title: `Deactivate ${targets.length} contract${targets.length === 1 ? '' : 's'}?`,
    entityType: 'Procurement Contract',
    entityName: `${targets.length} selected`,
    message: 'Deactivated contracts remain in audit history.',
    confirmLabel: 'Deactivate'
  });
  if (!confirmed) return;
  targets.forEach((c) => {
    c.state = 'inactive';
  });
  selectedContractIds.value = [];
  toast.success(`Deactivated ${targets.length} contract(s).`);
};

const handleBatchDeleteContracts = async () => {
  const locked = procurementContractsStore.value.filter(
    (c) => selectedContractIds.value.includes(c.id) && isContractDeleteLocked(c)
  );
  if (locked.length > 0) {
    toast.error('Only Draft contracts can be deleted.');
    return;
  }
  const count = selectedContractIds.value.length;
  const confirmed = await confirmDelete({
    entityType: 'Procurement Contract',
    count
  });
  if (!confirmed) return;
  procurementContractsStore.value = procurementContractsStore.value.filter(
    (c) => !selectedContractIds.value.includes(c.id)
  );
  selectedContractIds.value = [];
  toast.success(`Deleted ${count} contract(s).`);
};

const getContractRowActions = (c: ProcurementContractRecord): DropdownMenuItem[] => [
  {
    key: 'view',
    label: 'View',
    icon: Eye,
    onClick: () => router.push(`/procurement/contracts/${c.id}`)
  },
  {
    key: 'edit',
    label: 'Edit',
    icon: Edit2,
    disabled: c.status !== 'draft' || c.state !== 'active',
    onClick: () => router.push(`/procurement/contracts/${c.id}/edit`)
  },
  {
    key: 'amend',
    label: 'Create Amendment',
    icon: PenLine,
    disabled: !isEligibleForAmendment(c),
    onClick: () => openAmendmentModal(c)
  },
  {
    key: 'renew',
    label: 'Renew',
    icon: RefreshCw,
    disabled: c.state !== 'active' || !['active', 'expired'].includes(c.status),
    onClick: () => router.push(`/procurement/contracts/create?renewFrom=${c.id}`)
  },
  {
    key: 'toggle-state',
    label: c.state === 'active' ? 'Deactivate' : 'Activate',
    icon: c.state === 'active' ? ToggleLeft : ToggleRight,
    onClick: () => handleToggleContractState(c)
  },
  { key: 'div-del', label: '', divider: true },
  {
    key: 'delete',
    label: 'Delete',
    icon: Trash2,
    destructive: true,
    disabled: isContractDeleteLocked(c),
    onClick: () => handleDeleteContract(c)
  }
];

const handleToggleClauseState = async (cl: ProcurementClauseRecord) => {
  const deactivating = cl.state === 'active';
  const confirmed = await confirmAction({
    tone: deactivating ? 'warning' : 'success',
    title: deactivating ? 'Deactivate clause version?' : 'Activate clause version?',
    entityType: 'Procurement Clause',
    entityName: `${cl.code} v${cl.version_number} — ${cl.title}`,
    message: deactivating
      ? 'Deactivated clauses will no longer be auto-inserted into new contracts.'
      : 'This will restore the clause version for contract drafting.',
    confirmLabel: deactivating ? 'Deactivate' : 'Activate'
  });
  if (!confirmed) return;
  cl.state = deactivating ? 'inactive' : 'active';
  toast.success(
    deactivating
      ? `Clause ${cl.code} v${cl.version_number} marked Inactive.`
      : `Clause ${cl.code} v${cl.version_number} restored to Active.`
  );
};

const handleDeleteClause = async (cl: ProcurementClauseRecord) => {
  if (isClauseVersionUsed(cl.id)) {
    toast.error('Clause versions referenced by contracts cannot be deleted.');
    return;
  }
  const confirmed = await confirmDelete({
    entityType: 'Procurement Clause',
    entityName: `${cl.code} v${cl.version_number} — ${cl.title}`
  });
  if (!confirmed) return;
  procurementClausesStore.value = procurementClausesStore.value.filter((x) => x.id !== cl.id);
  selectedClauseIds.value = selectedClauseIds.value.filter((id) => id !== cl.id);
  toast.success(`Deleted clause ${cl.code} v${cl.version_number}.`);
};

const handleBatchDeleteClauses = async () => {
  const used = procurementClausesStore.value.filter(
    (cl) => selectedClauseIds.value.includes(cl.id) && isClauseVersionUsed(cl.id)
  );
  if (used.length > 0) {
    toast.error('Clause versions referenced by contracts cannot be deleted.');
    return;
  }
  const count = selectedClauseIds.value.length;
  const confirmed = await confirmDelete({
    entityType: 'Procurement Clause',
    count
  });
  if (!confirmed) return;
  procurementClausesStore.value = procurementClausesStore.value.filter(
    (cl) => !selectedClauseIds.value.includes(cl.id)
  );
  selectedClauseIds.value = [];
  toast.success(`Deleted ${count} clause(s).`);
};

const getClauseRowActions = (cl: ProcurementClauseRecord): DropdownMenuItem[] => {
  const used = isClauseVersionUsed(cl.id);
  return [
    {
      key: 'inspect',
      label: 'View',
      icon: Eye,
      onClick: () => openClauseDrawer(cl)
    },
    {
      key: 'edit',
      label: used ? 'Edit (Locked)' : 'Edit',
      icon: Edit2,
      disabled: used,
      onClick: () => router.push(`/procurement/clauses/${cl.id}/edit`)
    },
    {
      key: 'new-version',
      label: 'Create Version',
      icon: CopyPlus,
      onClick: () => router.push(`/procurement/clauses/create?newVersionFrom=${cl.id}`)
    },
    {
      key: 'toggle-state',
      label: cl.state === 'active' ? 'Deactivate' : 'Activate',
      icon: cl.state === 'active' ? ToggleLeft : ToggleRight,
      onClick: () => handleToggleClauseState(cl)
    },
    { key: 'div-del', label: '', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: used,
      onClick: () => handleDeleteClause(cl)
    }
  ];
};
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Above-the-Metrics Rule: Metrics + Hub Tabs nested inside Top White Card -->
    <section class="hub-top-card">
      <div class="metrics-grid">
        <MetricCard
          label="Total Contracts"
          :value="totalContractsCount"
          subtext="Active & historical agreements"
          :icon="FileText"
          :show-menu="false"
        />
        <MetricCard
          label="In Effect"
          :value="inEffectCount"
          subtext="Signed & active contracts"
          :icon="ShieldCheck"
          :show-menu="false"
        />
        <MetricCard
          label="Pending Execution"
          :value="inWorkflowCount"
          subtext="Draft, negotiation, or signing"
          :icon="Clock"
          :show-menu="false"
        />
        <MetricCard
          label="Clause Library"
          :value="activeClausesCount"
          :subtext="`${mandatoryClausesCount} mandatory legal clauses`"
          :icon="BookOpen"
          :show-menu="false"
        />
      </div>

      <div class="hub-tabs-row">
        <BaseTabs v-model="activeTab" :tabs="tabOptions" type="rounded" />
      </div>
    </section>

    <!-- TAB 1: CONTRACTS -->
    <template v-if="activeTab === 'contracts'">
      <AppDataTable
        title="Procurement Contracts"
        subtitle="Manage signed supplier agreements, track contract values and milestones, and govern amendments or renewals."
        v-model:searchQuery="searchQuery"
        searchPlaceholder="Search contract..."
        :showFilter="true"
        :filterCount="contractFilterCount"
        :showSort="true"
        :sortOptions="contractSortOptions"
        v-model:currentSort="sortKey"
        v-model:sortOrder="sortOrder"
        :showColumns="true"
        :columns="contractColumns"
        :showFullscreen="true"
        :totalEntries="sortedContracts.length"
        v-model:currentPage="currentPage"
        v-model:perPage="perPage"
        :showPagination="true"
        @toggleColumn="toggleContractCol"
        @resetFilter="resetContractFilters"
      >
        <template #actions>
          <AppButton
            variant="primary"
            size="md"
            @click="router.push('/procurement/contracts/create')"
          >
            <template #icon-left><Plus :size="15" /></template>
            Create Contract
          </AppButton>
        </template>

        <template #filter-panel>
          <div class="filter-panel-grid">
            <FormSelect
              v-model="filterType"
              label="Contract Type"
              placeholder="All Types"
              :options="contractTypeOptions"
              :clearable="true"
              :teleport="true"
            />
            <FormSelect
              v-model="filterStatus"
              label="Status"
              placeholder="All Statuses"
              :options="contractStatusOptions"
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
                    :modelValue="isAllContractsSelected"
                    :indeterminate="isContractsIndeterminate"
                    aria-label="Select all contracts"
                    @update:modelValue="(v) => toggleSelectAllContracts(Boolean(v))"
                  />
              </th>
              <th class="th-row-num">#</th>
              <th v-if="isContractColVisible('contract_number')" class="th-lead">
                <div class="lead-cell-wrap">

                  <button
                    type="button"
                    class="th-sort-btn"
                    @click="toggleContractSort('contract_number')"
                  >
                    <span>Contract</span>
                    <ArrowUp
                      v-if="sortKey === 'contract_number' && sortOrder === 'asc'"
                      :size="16"
                      class="th-sort-icon"
                    />
                    <ArrowDown
                      v-else-if="sortKey === 'contract_number' && sortOrder === 'desc'"
                      :size="16"
                      class="th-sort-icon"
                    />
                  </button>
                </div>
              </th>
              <th v-if="isContractColVisible('supplier_name')">
                <button
                  type="button"
                  class="th-sort-btn"
                  @click="toggleContractSort('supplier_name')"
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
              <th v-if="isContractColVisible('contract_value')" class="th-right">
                <button
                  type="button"
                  class="th-sort-btn th-sort-btn--right"
                  @click="toggleContractSort('contract_value')"
                >
                  <span>Current Value</span>
                  <ArrowUp
                    v-if="sortKey === 'contract_value' && sortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="sortKey === 'contract_value' && sortOrder === 'desc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                </button>
              </th>
              <th v-if="isContractColVisible('effective_to')">
                <button
                  type="button"
                  class="th-sort-btn"
                  @click="toggleContractSort('effective_to')"
                >
                  <span>Effective To</span>
                  <ArrowUp
                    v-if="sortKey === 'effective_to' && sortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="sortKey === 'effective_to' && sortOrder === 'desc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                </button>
              </th>
              <th v-if="isContractColVisible('status')">
                <button type="button" class="th-sort-btn" @click="toggleContractSort('status')">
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
              <th v-if="isContractColVisible('contract_type')">Contract Type</th>
              <th v-if="isContractColVisible('contract_owner_name')">Contract Owner</th>
              <th v-if="isContractColVisible('effective_from')">Effective From</th>
              <th v-if="isContractColVisible('auto_renew')">Auto-Renew</th>
              <th v-if="isContractColVisible('state')">State</th>
              <th v-if="isContractColVisible('actions')" class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="paginatedContracts.length === 0">
              <td :colspan="visibleContractColCount + 2" class="empty-row-cell">
                <div class="empty-state-box">
                  <FileText :size="30" class="empty-state-icon" />
                  <p class="empty-state-title">No procurement contracts found</p>
                  <p class="empty-state-sub">
                    Adjust your search or filters, or create a new supplier contract.
                  </p>
                </div>
              </td>
            </tr>

            <tr
              v-for="(c, _rowIdx) in paginatedContracts"
              :key="c.id"
              class="erp-row"
              :class="{ 'row-selected': selectedContractIds.includes(c.id) }"
              @click="router.push(`/procurement/contracts/${c.id}`)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox size="sm"
                    :modelValue="selectedContractIds.includes(c.id)"
                    :aria-label="`Select ${c.contract_number}`"
                    @update:modelValue="toggleContractRowSelect(c.id)"
                  />
              </td>
              <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
              <td v-if="isContractColVisible('contract_number')" class="td-lead" @click.stop>
                <div class="lead-cell-wrap">

                  <div
                    class="lead-text-stack"
                    @click="router.push(`/procurement/contracts/${c.id}`)"
                  >
                    <span class="cell-primary-title tabular-nums">{{ c.contract_number }}</span>
                    <span class="cell-subtext cell-truncate">{{ c.title }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isContractColVisible('supplier_name')">
                <div class="supplier-inline">
                  <BaseAvatar
                    :src="getSupplierLogoUrl(c.supplier_id, c.supplier_name)"
                    :name="c.supplier_name"
                    size="xs"
                    status="company"
                    :bordered="true"
                    :placeholder="!getSupplierLogoUrl(c.supplier_id, c.supplier_name)"
                  />
                  <span class="cell-tertiary-text cell-truncate">{{ c.supplier_name }}</span>
                </div>
              </td>
              <td v-if="isContractColVisible('contract_value')" class="td-right">
                <span class="cell-amount-text tabular-nums">
                  <MoneyValue :value="formatCurrency(getContractCurrentValue(c), c.currency_code)" />
                </span>
              </td>
              <td v-if="isContractColVisible('effective_to')">
                <span class="cell-tertiary-text tabular-nums">
                  {{ formatDisplayDate(c.effective_to) }}
                </span>
              </td>
              <td v-if="isContractColVisible('status')">
                <BaseBadge
                  clickable
                  :color="getContractStatusBadgeColor(c.status)"
                  size="sm"
                  title="Click to change contract status"
                  @click="handleOpenContractStatusTransition(c)"
                >
                  {{ formatContractStatusLabel(c.status) }}
                </BaseBadge>
              </td>
              <td v-if="isContractColVisible('contract_type')">
                <span class="cell-tertiary-text">
                  {{ formatContractTypeLabel(c.contract_type) }}
                </span>
              </td>
              <td v-if="isContractColVisible('contract_owner_name')">
                <span class="cell-tertiary-text">{{ c.contract_owner_name }}</span>
              </td>
              <td v-if="isContractColVisible('effective_from')">
                <span class="cell-tertiary-text tabular-nums">
                  {{ formatDisplayDate(c.effective_from) }}
                </span>
              </td>
              <td v-if="isContractColVisible('auto_renew')">
                <BaseBadge :color="c.auto_renew ? 'indigo' : 'blue'" size="sm">
                  {{ c.auto_renew ? 'Auto-Renew' : 'Fixed Term' }}
                </BaseBadge>
              </td>
              <td v-if="isContractColVisible('state')">
                <BaseBadge
                  clickable
                  :color="c.state === 'active' ? 'success' : 'gray'"
                  size="sm"
                  title="Click to change record state"
                  @click="handleOpenContractStateTransition(c)"
                >
                  {{ c.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td v-if="isContractColVisible('actions')" class="td-actions" @click.stop>
                <BaseDropdownMenu :items="getContractRowActions(c)" align="right" minWidth="208px">
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      title="Contract Actions"
                      aria-label="Contract actions"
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
        :show="selectedContractIds.length > 0"
        :selectedCount="selectedContractIds.length"
        :totalCount="filteredContracts.length"
        :showChangeStatus="false"
        :showActivate="false"
        :showDuplicate="false"
        :showEdit="false"
        :showExport="false"
        :showMore="false"
        :showDeactivate="true"
        :showDelete="true"
        @selectAll="selectAllFilteredContracts"
        @clearSelection="selectedContractIds = []"
        @close="selectedContractIds = []"
        @deactivate="handleBatchDeactivateContracts"
        @delete="handleBatchDeleteContracts"
      />
    </template>

    <!-- TAB 2: CLAUSE LIBRARY -->
    <template v-else>
      <AppDataTable
        title="Clause Library"
        subtitle="Standard legal clauses inserted during contract drafting. Used versions are immutable and updated via new versions."
        v-model:searchQuery="clauseSearch"
        searchPlaceholder="Search clause..."
        :showFilter="true"
        :filterCount="clauseFilterCount"
        :showSort="true"
        :sortOptions="clauseSortOptions"
        v-model:currentSort="clauseSortKey"
        v-model:sortOrder="clauseSortOrder"
        :showColumns="true"
        :columns="clauseColumns"
        :showFullscreen="true"
        :totalEntries="sortedClauses.length"
        v-model:currentPage="clausePage"
        v-model:perPage="clausePerPage"
        :showPagination="true"
        @toggleColumn="toggleClauseCol"
        @resetFilter="resetClauseFilters"
      >
        <template #actions>
          <AppButton
            variant="primary"
            size="md"
            @click="router.push('/procurement/clauses/create')"
          >
            <template #icon-left><Plus :size="15" /></template>
            Create Clause
          </AppButton>
        </template>

        <template #filter-panel>
          <div class="filter-panel-grid">
            <FormSelect
              v-model="filterClauseType"
              label="Clause Type"
              placeholder="All Clause Types"
              :options="clauseTypeOptions"
              :clearable="true"
              :teleport="true"
            />
            <FormSelect
              v-model="filterClauseState"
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
                    :modelValue="isAllClausesSelected"
                    :indeterminate="isClausesIndeterminate"
                    aria-label="Select all clauses"
                    @update:modelValue="(v) => toggleSelectAllClauses(Boolean(v))"
                  />
              </th>
              <th class="th-row-num">#</th>
              <th v-if="isClauseColVisible('title')" class="th-lead">
                <div class="lead-cell-wrap">

                  <button
                    type="button"
                    class="th-sort-btn"
                    @click="toggleClauseSort('title')"
                  >
                    <span>Clause Name</span>
                    <ArrowUp
                      v-if="clauseSortKey === 'title' && clauseSortOrder === 'asc'"
                      :size="16"
                      class="th-sort-icon"
                    />
                    <ArrowDown
                      v-else-if="clauseSortKey === 'title' && clauseSortOrder === 'desc'"
                      :size="16"
                      class="th-sort-icon"
                    />
                  </button>
                </div>
              </th>
              <th v-if="isClauseColVisible('clause_type')">Clause Type</th>
              <th v-if="isClauseColVisible('contract_type')">Contract Scope</th>
              <th v-if="isClauseColVisible('is_mandatory')">Mandatory</th>
              <th v-if="isClauseColVisible('version_number')">
                <button
                  type="button"
                  class="th-sort-btn"
                  @click="toggleClauseSort('version_number')"
                >
                  <span>Version</span>
                  <ArrowUp
                    v-if="clauseSortKey === 'version_number' && clauseSortOrder === 'asc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                  <ArrowDown
                    v-else-if="clauseSortKey === 'version_number' && clauseSortOrder === 'desc'"
                    :size="16"
                    class="th-sort-icon"
                  />
                </button>
              </th>
              <th v-if="isClauseColVisible('procurement_category_name')">Category Scope</th>
              <th v-if="isClauseColVisible('effective_from')">Effective From</th>
              <th v-if="isClauseColVisible('effective_to')">Effective To</th>
              <th v-if="isClauseColVisible('state')">State</th>
              <th v-if="isClauseColVisible('actions')" class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="paginatedClauses.length === 0">
              <td :colspan="visibleClauseColCount + 2" class="empty-row-cell">
                <div class="empty-state-box">
                  <BookOpen :size="30" class="empty-state-icon" />
                  <p class="empty-state-title">No clauses found</p>
                  <p class="empty-state-sub">
                    Adjust your filters or add a standard legal clause to the library.
                  </p>
                </div>
              </td>
            </tr>

            <tr
              v-for="(cl, _rowIdx) in paginatedClauses"
              :key="cl.id"
              class="erp-row"
              :class="{ 'row-selected': selectedClauseIds.includes(cl.id) }"
              @click="openClauseDrawer(cl)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox size="sm"
                    :modelValue="selectedClauseIds.includes(cl.id)"
                    :aria-label="`Select ${cl.code}`"
                    @update:modelValue="toggleClauseRowSelect(cl.id)"
                  />
              </td>
              <td class="td-row-num tabular-nums">{{ ((clausePage - 1) * clausePerPage) + _rowIdx + 1 }}</td>
              <td v-if="isClauseColVisible('title')" class="td-lead" @click.stop>
                <div class="lead-cell-wrap">

                  <div class="lead-text-stack" @click="openClauseDrawer(cl)">
                    <span class="cell-primary-title cell-truncate">{{ cl.title }}</span>
                    <span class="cell-subtext tabular-nums">{{ cl.code }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isClauseColVisible('clause_type')">
                <span class="cell-tertiary-text">{{ formatClauseTypeLabel(cl.clause_type) }}</span>
              </td>
              <td v-if="isClauseColVisible('contract_type')">
                <span class="cell-tertiary-text">
                  {{ cl.contract_type ? formatContractTypeLabel(cl.contract_type) : 'All Types' }}
                </span>
              </td>
              <td v-if="isClauseColVisible('is_mandatory')">
                <BaseBadge :color="cl.is_mandatory ? 'indigo' : 'blue'" size="sm">
                  {{ cl.is_mandatory ? 'Mandatory' : 'Optional' }}
                </BaseBadge>
              </td>
              <td v-if="isClauseColVisible('version_number')">
                <span class="cell-tertiary-text tabular-nums">v{{ cl.version_number }}</span>
              </td>
              <td v-if="isClauseColVisible('procurement_category_name')">
                <span class="cell-tertiary-text">
                  {{ cl.procurement_category_name || 'All Categories' }}
                </span>
              </td>
              <td v-if="isClauseColVisible('effective_from')">
                <span class="cell-tertiary-text tabular-nums">
                  {{ formatDisplayDate(cl.effective_from) }}
                </span>
              </td>
              <td v-if="isClauseColVisible('effective_to')">
                <span class="cell-tertiary-text tabular-nums">
                  {{ cl.effective_to ? formatDisplayDate(cl.effective_to) : 'No Expiry' }}
                </span>
              </td>
              <td v-if="isClauseColVisible('state')" @click.stop>
                <BaseBadge
                  clickable
                  :color="cl.state === 'active' ? 'success' : 'gray'"
                  size="sm"
                  @click="openStateModal({
                    entityType: 'Contract Clause',
                    entityName: `${cl.title} (${cl.code})`,
                    current: cl.state,
                    onApply: (next) => { cl.state = next; }
                  })"
                >
                  {{ cl.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td v-if="isClauseColVisible('actions')" class="td-actions" @click.stop>
                <BaseDropdownMenu :items="getClauseRowActions(cl)" align="right" minWidth="208px">
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      title="Clause Actions"
                      aria-label="Clause actions"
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
        :show="selectedClauseIds.length > 0"
        :selectedCount="selectedClauseIds.length"
        :totalCount="filteredClauses.length"
        :showChangeStatus="false"
        :showActivate="false"
        :showDuplicate="false"
        :showEdit="false"
        :showExport="false"
        :showMore="false"
        :showDeactivate="false"
        :showDelete="true"
        @selectAll="selectAllFilteredClauses"
        @clearSelection="selectedClauseIds = []"
        @close="selectedClauseIds = []"
        @delete="handleBatchDeleteClauses"
      />
    </template>

    <!-- Right Slide-Over Drawer: Clause Inspector -->
    <BaseDrawer
      v-model:show="showClauseDrawer"
      position="right"
      width="680px"
      :title="inspectedClause ? inspectedClause.title : 'Clause Details'"
    >
      <template v-if="inspectedClause" #badge>
        <BaseBadge :color="inspectedClause.is_mandatory ? 'indigo' : 'blue'" size="sm">
          {{ inspectedClause.is_mandatory ? 'Mandatory' : 'Optional' }}
        </BaseBadge>
      </template>

      <div v-if="inspectedClause" class="drawer-stack">
        <div class="drawer-meta-grid">
          <div class="meta-cell">
            <span class="meta-label">Clause Code &amp; Version</span>
            <span class="meta-value tabular-nums">
              {{ inspectedClause.code }} · v{{ inspectedClause.version_number }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Clause Type</span>
            <span class="meta-value">{{ formatClauseTypeLabel(inspectedClause.clause_type) }}</span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Contract Scope</span>
            <span class="meta-value">
              {{
                inspectedClause.contract_type
                  ? formatContractTypeLabel(inspectedClause.contract_type)
                  : 'All Contract Types'
              }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Category Scope</span>
            <span class="meta-value">
              {{ inspectedClause.procurement_category_name || 'All Categories' }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Effective Window</span>
            <span class="meta-value tabular-nums">
              {{ formatDisplayDate(inspectedClause.effective_from) }} →
              {{
                inspectedClause.effective_to
                  ? formatDisplayDate(inspectedClause.effective_to)
                  : 'No Expiry'
              }}
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Referenced Contracts</span>
            <span class="meta-value tabular-nums">
              {{
                inspectedClauseContracts.length === 0
                  ? 'Unused (Editable)'
                  : inspectedClauseContracts.map((c) => c.contract_number).join(', ')
              }}
            </span>
          </div>
        </div>

        <div class="prose-block">
          <span class="meta-label">Clause Body Template</span>
          <p class="prose-text">{{ inspectedClause.body }}</p>
        </div>

        <div class="drawer-footer-actions">
          <AppButton
            v-if="!isClauseVersionUsed(inspectedClause.id)"
            variant="secondary-gray"
            size="md"
            @click="router.push(`/procurement/clauses/${inspectedClause.id}/edit`)"
          >
            <template #icon-left><Edit2 :size="14" /></template>
            Edit Clause
          </AppButton>
          <AppButton
            variant="primary"
            size="md"
            @click="router.push(`/procurement/clauses/create?newVersionFrom=${inspectedClause.id}`)"
          >
            <template #icon-left><CopyPlus :size="14" /></template>
            Create Version
          </AppButton>
        </div>
      </div>
    </BaseDrawer>

    <!-- Centered Modal: Raise Contract Amendment -->
    <QuickCreateModal
      v-model:show="showAmendmentModal"
      :title="
        amendmentTarget
          ? `Create Amendment — ${amendmentTarget.contract_number}`
          : 'Raise Contract Amendment'
      "
      save-label="Submit"
      :show-expand-button="false"
      width="lg"
      @save="handleSaveAmendment"
    >
      <div v-if="amendmentTarget" class="amend-modal-stack">
        <div class="amend-summary-strip">
          <div class="meta-cell">
            <span class="meta-label">Current Contract Value</span>
            <span class="meta-value tabular-nums">
              <MoneyValue :value="formatCurrency(amendmentCurrentValue, amendmentTarget.currency_code)" />
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Original Signed Value</span>
            <span class="meta-value tabular-nums">
              <MoneyValue :value="formatCurrency(amendmentTarget.contract_value, amendmentTarget.currency_code)" />
            </span>
          </div>
          <div class="meta-cell">
            <span class="meta-label">Cumulative Variance</span>
            <span class="meta-value tabular-nums">
              {{ previewCumulativeVariance > 0 ? `+${previewCumulativeVariance}%` : `${previewCumulativeVariance}%` }}
            </span>
          </div>
        </div>

        <div class="modal-grid-2">
          <FormSelect
            v-model="amendForm.amendment_type"
            label="Amendment Type"
            placeholder="Select Type"
            :options="contractAmendmentTypeOptions"
            :required="true"
            :teleport="true"
          />
          <FormInput
            v-model="amendForm.effective_from"
            type="date"
            label="Effective From"
            :error="amendErrors.effective_from"
            :required="true"
          />
          <FormInput
            :model-value="amendForm.value_after"
            type="number"
            :min="0"
            :label="`Value After Amendment (${amendmentTarget.currency_code})`"
            :error="amendErrors.value_after"
            :required="true"
            @update:model-value="(v) => (amendForm.value_after = v === '' ? 0 : Number(v))"
          />
        </div>

        <FormTextarea
          v-model="amendForm.reason"
          label="Amendment Justification"
          :rows="3"
          :error="amendErrors.reason"
          :required="true"
        />

        <FormCheckboxCard
          v-model="amendForm.add_clause"
          :expand-when-checked="true"
          label="Attach Addendum Clause"
          description="Record an amended or newly negotiated legal clause tied to this amendment."
        >
          <div class="modal-grid-2">
            <FormInput v-model="amendForm.clause_number" label="Clause Number" />
            <FormInput
              v-model="amendForm.clause_title"
              label="Clause Name"
              :error="amendErrors.clause_title"
              :required="amendForm.add_clause"
            />
          </div>
          <FormTextarea
            v-model="amendForm.clause_body"
            label="Clause Body"
            :rows="3"
            :error="amendErrors.clause_body"
            :required="amendForm.add_clause"
          />
        </FormCheckboxCard>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.list-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  font-family: var(--qmt-font-family-sans);
}

/* Above-the-Metrics Rule: White Top Card wrapping KPIs + Hub Tabs */
.hub-top-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 20px 24px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 1120px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid {
    grid-template-columns: 1fr;
  }
}

.hub-tabs-row {
  display: flex;
  align-items: center;
}

.filter-panel-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-end;
}

.filter-panel-grid > * {
  flex: 1 1 200px;
  min-width: 180px;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table thead th {
  height: 36px;
  padding: 0 16px;
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table tbody td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
  white-space: nowrap;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.erp-row {
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.erp-row:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
}

.erp-row.row-selected {
  background: var(--alias-color-background-primary, #fafafa);
}

.th-lead,
.td-lead {
  padding-left: 24px !important;
  min-width: 260px;
}

.th-right,
.td-right {
  text-align: left !important;
}

.th-actions,
.td-actions {
  width: 80px;
  text-align: center !important;
  padding-right: 24px !important;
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

.cell-primary-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-tertiary-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-amount-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-truncate {
  display: inline-block;
  max-width: 240px;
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
  gap: 6px;
  background: transparent;
  border: none;
  padding: 0;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.th-sort-btn--right {
  justify-content: flex-end;
  width: 100%;
}

.th-sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
  flex-shrink: 0;
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-icon-secondary, #404040);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none !important;
  transition: background-color 0.15s ease;
}

.btn-action-dots:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
}

.empty-row-cell {
  padding: 44px 24px !important;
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

/* Clause Drawer & Amendment Modal */
.drawer-stack,
.amend-modal-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.drawer-meta-grid,
.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 20px;
}

.amend-summary-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding: 14px 16px;
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
}

.meta-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.meta-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.prose-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.prose-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 22px;
  color: var(--alias-color-text-secondary, #404040);
}

.drawer-footer-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.supplier-inline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 220px;
}
</style>
