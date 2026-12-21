<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus, Eye, Edit2, Check, X, Trash2, MoreVertical,
  Lock, Unlock, ShieldAlert, FileWarning, ArrowUp, ArrowDown
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import {
  procurementPeriodLocksStore,
  periodLockTypeOptions,
  periodLockStatusOptions,
  procurementDocumentTypeOptions,
  fiscalYearOptions,
  accountingPeriodCatalog,
  reopenRequestDocumentOptions,
  lockStatusBadgeColor,
  formatPeriodEnum,
  createProcurementPeriodLock,
  transitionPeriodLockStatus,
  type PeriodLockStatus,
  type PeriodLockType,
  type ProcurementPeriodLockRecord
} from './periodControlData';

const todayIso = () => new Date().toISOString().slice(0, 10);

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenPeriodLockStatusTransition = (l: ProcurementPeriodLockRecord) => {
  const reasonRequired = new Set(['temporarily_reopened', 'permanently_closed', 'locked']);
  openStatusModal({
    entityType: 'Procurement Period Lock',
    entityName: `${l.accounting_period_label || l.fiscal_year_label} (${l.entity_name})`,
    current: l.status,
    currentLabel: formatPeriodEnum(l.status),
    currentColor: lockStatusBadgeColor(l.status),
    options: periodLockStatusOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: lockStatusBadgeColor(opt.value),
      requiresReason: reasonRequired.has(opt.value),
      reasonLabel: `${opt.label} Reason`,
      reasonPlaceholder: `Enter audit justification for ${opt.label.toLowerCase()}...`
    })),
    onApply: (nextStatus, reason) => {
      const ok = transitionPeriodLockStatus(l.id, nextStatus as PeriodLockStatus, reason);
      if (ok) {
        toast.success(
          `Period lock (${l.accounting_period_label || l.fiscal_year_label}) updated to ${formatPeriodEnum(nextStatus as PeriodLockStatus)}${reason ? ` (${reason})` : ''}.`
        );
      }
    }
  });
};

const handleOpenPeriodLockStateTransition = (l: ProcurementPeriodLockRecord) => {
  openStateModal({
    entityType: 'Procurement Period Lock',
    entityName: `${l.accounting_period_label || l.fiscal_year_label} (${l.entity_name})`,
    current: l.state,
    onApply: (nextState, reason) => {
      l.state = nextState;
      toast.success(
        `Period lock (${l.accounting_period_label || l.fiscal_year_label}) is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Procurement Period Locks' }];

// ─── 4 Operational KPI Cards (Bare on #FAFAFA Canvas — No Tabs) ──────────────
const lockedCount = computed(
  () =>
    procurementPeriodLocksStore.value.filter(
      (l) => l.status === 'locked' && l.state === 'active'
    ).length
);

const reopenedCount = computed(
  () =>
    procurementPeriodLocksStore.value.filter(
      (l) => l.status === 'temporarily_reopened' && l.state === 'active'
    ).length
);

const permanentlyClosedCount = computed(
  () =>
    procurementPeriodLocksStore.value.filter(
      (l) => l.status === 'permanently_closed' && l.state === 'active'
    ).length
);

const impactedOpenDocsTotal = computed(() =>
  procurementPeriodLocksStore.value
    .filter((l) => l.state === 'active')
    .reduce((sum, l) => sum + Number(l.open_documents_count || 0), 0)
);

// ─── Search, Filter, Sort & Selection ────────────────────────────────────────
const searchQuery = ref('');
const filterFiscalYear = ref('');
const filterDocType = ref('');
const filterLockType = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('period_from');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

watch([searchQuery, filterFiscalYear, filterDocType, filterLockType, filterStatus, filterState], () => {
  currentPage.value = 1;
});

// 6 high-signal default columns; secondary columns & State hidden by default in Column Hider
const columns = ref<ColumnDef[]>([
  { key: 'scope', label: 'Document Scope', visible: true, hideable: false },
  { key: 'period_range', label: 'Period Window', visible: true },
  { key: 'lock_type', label: 'Lock Type', visible: true },
  { key: 'reopen_expires_at', label: 'Reopen Until', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'allows_backdated_receipt', label: 'Backdated Receipt', visible: false },
  { key: 'fiscal_year_label', label: 'Fiscal Year', visible: false },
  { key: 'open_documents_count', label: 'Open Docs', visible: false },
  { key: 'locked_by', label: 'Locked By', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'period_from', label: 'Period Window' },
  { key: 'document_type', label: 'Document Scope' },
  { key: 'status', label: 'Status' },
  { key: 'lock_type', label: 'Lock Type' }
];

const toggleColumnSort = (key: string) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
};

const activeFilterCount = computed(
  () =>
    [
      filterFiscalYear.value,
      filterDocType.value,
      filterLockType.value,
      filterStatus.value,
      filterState.value
    ].filter(Boolean).length
);

const resetFilters = () => {
  filterFiscalYear.value = '';
  filterDocType.value = '';
  filterLockType.value = '';
  filterStatus.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

const filteredLocks = computed(() => {
  let list = [...procurementPeriodLocksStore.value];
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim();
    list = list.filter(
      (l) =>
        l.document_type_label.toLowerCase().includes(q) ||
        (l.accounting_period_label || '').toLowerCase().includes(q) ||
        l.fiscal_year_label.toLowerCase().includes(q) ||
        l.period_from.includes(q) ||
        l.period_to.includes(q)
    );
  }
  if (filterFiscalYear.value) {
    list = list.filter((l) => String(l.fiscal_year_id) === filterFiscalYear.value);
  }
  if (filterDocType.value === '__ALL__') {
    list = list.filter((l) => l.document_type_id === null);
  } else if (filterDocType.value) {
    list = list.filter((l) => l.document_type_id === filterDocType.value);
  }
  if (filterLockType.value) list = list.filter((l) => l.lock_type === filterLockType.value);
  if (filterStatus.value) list = list.filter((l) => l.status === filterStatus.value);
  if (filterState.value) list = list.filter((l) => l.state === filterState.value);

  list.sort((a, b) => {
    const dir = sortOrder.value === 'asc' ? 1 : -1;
    if (sortKey.value === 'status') return a.status.localeCompare(b.status) * dir;
    if (sortKey.value === 'lock_type') return a.lock_type.localeCompare(b.lock_type) * dir;
    if (sortKey.value === 'document_type') {
      return a.document_type_label.localeCompare(b.document_type_label) * dir;
    }
    return a.period_from.localeCompare(b.period_from) * dir;
  });
  return list;
});

const paginatedLocks = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredLocks.value.slice(start, start + perPage.value);
});

const visibleColCount = computed(() => columns.value.filter((c) => c.visible !== false).length);

const isColVisible = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  return c ? c.visible !== false : true;
};

const handleToggleColumn = (key: string) => {
  const c = columns.value.find((col) => col.key === key);
  if (c && c.hideable !== false) c.visible = c.visible === false;
};

const isAllSelected = computed(
  () =>
    paginatedLocks.value.length > 0 &&
    paginatedLocks.value.every((l) => selectedRowIds.value.includes(l.id))
);

const isPartiallySelected = computed(
  () =>
    paginatedLocks.value.some((l) => selectedRowIds.value.includes(l.id)) &&
    !isAllSelected.value
);

const toggleSelectAll = (checked: boolean) => {
  const ids = paginatedLocks.value.map((l) => l.id);
  selectedRowIds.value = checked ? Array.from(new Set([...selectedRowIds.value, ...ids])) : [];
};

const selectAllFiltered = () => {
  selectedRowIds.value = filteredLocks.value.map((l) => l.id);
};

const toggleSelectRow = (id: number) => {
  selectedRowIds.value = selectedRowIds.value.includes(id)
    ? selectedRowIds.value.filter((i) => i !== id)
    : [...selectedRowIds.value, id];
};

// ─── QuickCreateModal (Tier 1: <= 5 Required Fields + Expand Full Form) ──────
const showQuickCreate = ref(false);
const quickForm = reactive({
  accounting_period_id: '',
  fiscal_year_id: '2026',
  document_type_id: '',
  period_from: todayIso(),
  period_to: '',
  lock_type: 'hard' as PeriodLockType,
  error: '',
  fieldErrors: { period_from: '', period_to: '' }
});

const hasQuickPeriodLock = computed(() => Boolean(quickForm.accounting_period_id));

const accountingPeriodOptions = accountingPeriodCatalog.map((p) => ({
  value: String(p.id),
  label: `${p.label} — GL ${p.gl_status === 'closed' ? 'Closed' : 'Open'}`
}));

function openQuickCreate() {
  quickForm.accounting_period_id = '';
  quickForm.fiscal_year_id = '2026';
  quickForm.document_type_id = '';
  quickForm.period_from = todayIso();
  quickForm.period_to = '';
  quickForm.lock_type = 'hard';
  quickForm.error = '';
  quickForm.fieldErrors = { period_from: '', period_to: '' };
  showQuickCreate.value = true;
}

function onQuickPeriodSelected(val: string | number | null) {
  const p = accountingPeriodCatalog.find((item) => String(item.id) === String(val || ''));
  quickForm.error = '';
  quickForm.fieldErrors = { period_from: '', period_to: '' };
  if (!p) {
    quickForm.fiscal_year_id = '2026';
    quickForm.period_from = todayIso();
    quickForm.period_to = '';
    return;
  }
  quickForm.fiscal_year_id = String(p.fiscal_year_id);
  quickForm.period_from = p.period_from;
  quickForm.period_to = p.period_to;
}

function handleQuickCreateSave() {
  quickForm.error = '';
  quickForm.fieldErrors = { period_from: '', period_to: '' };
  if (!quickForm.period_from) quickForm.fieldErrors.period_from = 'Period From is required.';
  if (!quickForm.period_to) {
    quickForm.fieldErrors.period_to = 'Period To is required.';
  } else if (quickForm.period_from && quickForm.period_to < quickForm.period_from) {
    quickForm.fieldErrors.period_to = 'Period To must be on or after Period From.';
  }
  if (quickForm.fieldErrors.period_from || quickForm.fieldErrors.period_to) return;

  const res = createProcurementPeriodLock({
    accountingPeriodId: quickForm.accounting_period_id ? Number(quickForm.accounting_period_id) : null,
    fiscalYearId: Number(quickForm.fiscal_year_id || 2026),
    documentTypeId: quickForm.document_type_id || null,
    periodFrom: quickForm.period_from,
    periodTo: quickForm.period_to,
    lockType: quickForm.lock_type,
    allowsBackdatedReceipt: false,
    notes: null
  });
  if (!res.ok) {
    quickForm.error = res.message;
    return;
  }
  toast.success(res.message);
  showQuickCreate.value = false;
  if (res.record) {
    router.push(`/procurement/period-locks/${res.record.id}`);
  }
}

function handleExpandFullForm() {
  showQuickCreate.value = false;
  router.push({
    path: '/procurement/period-locks/create',
    query: {
      accountingPeriodId: quickForm.accounting_period_id || undefined,
      documentTypeId: quickForm.document_type_id || undefined,
      periodFrom: quickForm.period_from || undefined,
      periodTo: quickForm.period_to || undefined,
      lockType: quickForm.lock_type
    }
  });
}

// ─── Quick Status Transition Modal ───────────────────────────────────────────
const transitionModal = reactive<{
  open: boolean;
  record: ProcurementPeriodLockRecord | null;
  toStatus: PeriodLockStatus;
  title: string;
  saveLabel: string;
  reason: string;
  reopenExpiresAt: string;
  reopenDocumentId: string;
  error: string;
  fieldErrors: { reason: string; reopenExpiresAt: string };
}>({
  open: false,
  record: null,
  toStatus: 'locked',
  title: 'Lock Period',
  saveLabel: 'Save',
  reason: '',
  reopenExpiresAt: '',
  reopenDocumentId: '',
  error: '',
  fieldErrors: { reason: '', reopenExpiresAt: '' }
});

function openTransitionModal(record: ProcurementPeriodLockRecord, toStatus: PeriodLockStatus) {
  transitionModal.record = record;
  transitionModal.toStatus = toStatus;
  transitionModal.reason = '';
  transitionModal.reopenExpiresAt = '';
  transitionModal.reopenDocumentId = '';
  transitionModal.error = '';
  transitionModal.fieldErrors = { reason: '', reopenExpiresAt: '' };
  if (toStatus === 'locked') {
    transitionModal.title =
      record.status === 'temporarily_reopened' ? 'Re-Lock Period Now' : 'Lock Procurement Period';
    transitionModal.saveLabel = 'Confirm Lock';
  } else if (toStatus === 'temporarily_reopened') {
    transitionModal.title = 'Temporarily Reopen Period';
    transitionModal.saveLabel = 'Approve Reopen';
  } else if (toStatus === 'permanently_closed') {
    transitionModal.title = 'Permanently Close Period';
    transitionModal.saveLabel = 'Permanently Close';
  }
  transitionModal.open = true;
}

function submitTransition() {
  if (!transitionModal.record) return;
  transitionModal.error = '';
  transitionModal.fieldErrors = { reason: '', reopenExpiresAt: '' };
  if (!transitionModal.reason.trim()) {
    transitionModal.fieldErrors.reason = 'Transition reason is required.';
  }
  if (transitionModal.toStatus === 'temporarily_reopened' && !transitionModal.reopenExpiresAt) {
    transitionModal.fieldErrors.reopenExpiresAt = 'Reopen expiry date is required.';
  }
  if (transitionModal.fieldErrors.reason || transitionModal.fieldErrors.reopenExpiresAt) return;

  const res = transitionPeriodLockStatus({
    lockId: transitionModal.record.id,
    toStatus: transitionModal.toStatus,
    reason: transitionModal.reason,
    reopenExpiresAt: transitionModal.reopenExpiresAt || null,
    reopenDocumentId: transitionModal.reopenDocumentId
      ? Number(transitionModal.reopenDocumentId)
      : null
  });
  if (!res.ok) {
    transitionModal.error = res.message;
    return;
  }
  toast.success(res.message);
  transitionModal.open = false;
}

// ─── Canonical Confirmations (useConfirmDelete) ──────────────────────────────
const isProtectedActiveLock = (l: ProcurementPeriodLockRecord) =>
  ['locked', 'temporarily_reopened', 'permanently_closed'].includes(l.status);

const handleToggleState = async (l: ProcurementPeriodLockRecord) => {
  const ok =
    l.state === 'active'
      ? await confirmDeactivate({
          entityType: 'Procurement Period Lock',
          entityName: l.document_type_label
        })
      : await confirmActivate({
          entityType: 'Procurement Period Lock',
          entityName: l.document_type_label
        });
  if (!ok) return;
  l.state = l.state === 'active' ? 'inactive' : 'active';
  if (l.state === 'inactive') {
    selectedRowIds.value = selectedRowIds.value.filter((id) => id !== l.id);
  }
  toast.success(
    `${l.document_type_label} marked as ${l.state === 'active' ? 'Active' : 'Inactive'}.`
  );
};

const handleDelete = async (l: ProcurementPeriodLockRecord) => {
  const ok = await confirmDelete({
    entityType: 'Procurement Period Lock',
    entityName: l.document_type_label
  });
  if (!ok) return;
  procurementPeriodLocksStore.value = procurementPeriodLocksStore.value.filter(
    (item) => item.id !== l.id
  );
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== l.id);
  toast.success(`Deleted period lock for ${l.document_type_label}.`);
};

const handleBulkDeactivate = async () => {
  const targets = procurementPeriodLocksStore.value.filter((l) =>
    selectedRowIds.value.includes(l.id)
  );
  const blocked = targets.filter((l) => l.state === 'active' && isProtectedActiveLock(l));
  if (blocked.length > 0) {
    toast.error('Active locked, reopened, or permanently closed periods cannot be deactivated.');
    return;
  }
  if (targets.length === 0) return;
  const ok = await confirmDeactivate({
    entityType: targets.length === 1 ? 'Procurement Period Lock' : 'Procurement Period Locks',
    entityName:
      targets.length === 1 ? targets[0].document_type_label : `${targets.length} selected period locks`,
    count: targets.length
  });
  if (!ok) return;
  const set = new Set(targets.map((t) => t.id));
  procurementPeriodLocksStore.value.forEach((item) => {
    if (set.has(item.id)) item.state = 'inactive';
  });
  selectedRowIds.value = [];
  toast.success(`Deactivated ${targets.length} period lock(s).`);
};

const handleBulkDelete = async () => {
  const targets = procurementPeriodLocksStore.value.filter((l) =>
    selectedRowIds.value.includes(l.id)
  );
  const nonOpen = targets.filter((l) => l.status !== 'open');
  if (nonOpen.length > 0) {
    toast.error('Only Open period locks can be deleted.');
    return;
  }
  if (targets.length === 0) return;
  const ok = await confirmDelete({
    entityType: targets.length === 1 ? 'Procurement Period Lock' : 'Procurement Period Locks',
    entityName:
      targets.length === 1 ? targets[0].document_type_label : `${targets.length} open period locks`,
    count: targets.length
  });
  if (!ok) return;
  const delSet = new Set(targets.map((t) => t.id));
  procurementPeriodLocksStore.value = procurementPeriodLocksStore.value.filter(
    (item) => !delSet.has(item.id)
  );
  selectedRowIds.value = [];
  toast.success(`Deleted ${delSet.size} open period lock(s).`);
};

const getRowActionItems = (l: ProcurementPeriodLockRecord): DropdownMenuItem[] => {
  const isActive = l.state === 'active';
  const protectedLock = isProtectedActiveLock(l);
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => router.push(`/procurement/period-locks/${l.id}`)
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: !isActive || l.status === 'permanently_closed',
      onClick: () => router.push(`/procurement/period-locks/${l.id}/edit`)
    }
  ];

  if (isActive && (l.status === 'open' || l.status === 'closing')) {
    items.push({
      key: 'lock',
      label: 'Lock',
      icon: Lock,
      onClick: () => openTransitionModal(l, 'locked')
    });
  }
  if (isActive && l.status === 'locked') {
    items.push(
      {
        key: 'reopen',
        label: 'Reopen',
        icon: Unlock,
        onClick: () => openTransitionModal(l, 'temporarily_reopened')
      },
      {
        key: 'perm-close',
        label: 'Close Permanently',
        icon: ShieldAlert,
        destructive: true,
        onClick: () => openTransitionModal(l, 'permanently_closed')
      }
    );
  }
  if (isActive && l.status === 'temporarily_reopened') {
    items.push({
      key: 'relock',
      label: 'Re-Lock',
      icon: Lock,
      onClick: () => openTransitionModal(l, 'locked')
    });
  }

  items.push(
    { key: 'div-state', divider: true },
    {
      key: 'toggle-state',
      label: isActive ? 'Deactivate' : 'Activate',
      icon: isActive ? X : Check,
      disabled: isActive && protectedLock,
      onClick: () => handleToggleState(l)
    },
    { key: 'div-delete', divider: true },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: l.status !== 'open',
      onClick: () => handleDelete(l)
    }
  );
  return items;
};
</script>

<template>
  <div class="period-locks-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- 4 Operational KPI Cards (Bare on #FAFAFA Canvas directly under Breadcrumb) -->
    <div class="metrics-grid">
      <MetricCard
        label="Locked Periods"
        :value="lockedCount"
        subtext="Active cutoffs blocking backdating"
        :icon="Lock"
        :show-menu="false"
      />
      <MetricCard
        label="Temporarily Reopened"
        :value="reopenedCount"
        subtext="Time-boxed reopen windows active"
        :icon="Unlock"
        :show-menu="false"
      />
      <MetricCard
        label="Permanently Closed"
        :value="permanentlyClosedCount"
        subtext="Finalized after Accounting GL close"
        :icon="ShieldAlert"
        :show-menu="false"
      />
      <MetricCard
        label="Open Docs Impacted"
        :value="impactedOpenDocsTotal"
        subtext="Unposted documents in lock windows"
        :icon="FileWarning"
        :show-menu="false"
      />
    </div>

    <!-- Full-Bleed QMT Directory Table -->
    <AppDataTable
      title="Procurement Period Locks"
      subtitle="Control posting cutoffs per procurement document type or globally, with time-boxed temporary reopens."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search period lock..."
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
      :totalEntries="filteredLocks.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="true"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="sm" @click="openQuickCreate">
          <template #icon-left><Plus :size="15" /></template>
          Create Period Lock
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterFiscalYear"
            label="Fiscal Year"
            placeholder="Select Fiscal Year"
            :options="[{ value: '', label: 'All Fiscal Years' }, ...fiscalYearOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterDocType"
            label="Document Type"
            placeholder="Select Scope"
            :options="[
              { value: '', label: 'All Scopes' },
              { value: '__ALL__', label: 'All Document Types (Global)' },
              ...procurementDocumentTypeOptions
            ]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterLockType"
            label="Lock Type"
            placeholder="Select Lock Type"
            :options="[{ value: '', label: 'All Lock Types' }, ...periodLockTypeOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="Select Status"
            :options="[{ value: '', label: 'All Statuses' }, ...periodLockStatusOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterState"
            label="State"
            placeholder="Select State"
            :options="[
              { value: '', label: 'All States' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' }
            ]"
            :teleport="true"
            clearable
          />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="outline" size="sm" @click="resetFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox
                  :modelValue="isAllSelected"
                  :indeterminate="isPartiallySelected"
                  aria-label="Select all period locks"
                  @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('scope')" class="th-lead">
              <div class="lead-cell-wrap">

                <button type="button" class="th-sort-btn" @click="toggleColumnSort('document_type')">
                  <span>Document Scope</span>
                  <ArrowUp v-if="sortKey === 'document_type' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'document_type' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </div>
            </th>
            <th v-if="isColVisible('period_range')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('period_from')">
                <span>Period Window</span>
                <ArrowUp v-if="sortKey === 'period_from' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'period_from' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('lock_type')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('lock_type')">
                <span>Lock Type</span>
                <ArrowUp v-if="sortKey === 'lock_type' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'lock_type' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('reopen_expires_at')">Reopen Until</th>
            <th v-if="isColVisible('status')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('status')">
                <span>Status</span>
                <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('allows_backdated_receipt')">Backdated Receipt</th>
            <th v-if="isColVisible('fiscal_year_label')">Fiscal Year</th>
            <th v-if="isColVisible('open_documents_count')" class="th-right">Open Docs</th>
            <th v-if="isColVisible('locked_by')">Locked By</th>
            <th v-if="isColVisible('state')">State</th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedLocks.length === 0">
            <td :colspan="visibleColCount + 2" class="empty-row-cell">
              <div class="empty-state-box">
                <Lock :size="30" class="empty-state-icon" />
                <p class="empty-state-title">No procurement period locks found</p>
                <p class="empty-state-sub">
                  Adjust your search or filters, or create a new procurement period lock.
                </p>
              </div>
            </td>
          </tr>

          <tr
            v-for="(l, _rowIdx) in paginatedLocks"
            :key="l.id"
            class="erp-row"
            :class="{ 'row-selected': selectedRowIds.includes(l.id) }"
            @click="router.push(`/procurement/period-locks/${l.id}`)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox
                  :modelValue="selectedRowIds.includes(l.id)"
                  :aria-label="`Select ${l.document_type_label}`"
                  @update:modelValue="toggleSelectRow(l.id)"
                />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('scope')" class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <div class="lead-text-stack" @click="router.push(`/procurement/period-locks/${l.id}`)">
                  <span class="cell-primary-title">{{ l.document_type_label }}</span>
                  <span class="cell-subtext">{{ l.accounting_period_label || l.fiscal_year_label }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('period_range')">
              <span class="cell-secondary-text">
                {{ formatDisplayDateRange(l.period_from, l.period_to) }}
              </span>
            </td>
            <td v-if="isColVisible('lock_type')">
              <span class="tertiary-plain-text">
                {{ l.lock_type === 'hard' ? 'Hard Block' : 'Soft Warn' }}
              </span>
            </td>
            <td v-if="isColVisible('reopen_expires_at')">
              <span class="tertiary-plain-text">
                {{ l.reopen_expires_at ? formatDisplayDate(l.reopen_expires_at) : '—' }}
              </span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="lockStatusBadgeColor(l.status)"
                size="sm"
                title="Click to change lock status"
                @click="handleOpenPeriodLockStatusTransition(l)"
              >
                {{ formatPeriodEnum(l.status) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('allows_backdated_receipt')">
              <span class="tertiary-plain-text">
                {{ l.allows_backdated_receipt ? 'Allowed' : 'Blocked' }}
              </span>
            </td>
            <td v-if="isColVisible('fiscal_year_label')">
              <span class="tertiary-plain-text">{{ l.fiscal_year_label }}</span>
            </td>
            <td v-if="isColVisible('open_documents_count')" class="td-right">
              <span class="cell-secondary-text">{{ l.open_documents_count }}</span>
            </td>
            <td v-if="isColVisible('locked_by')">
              <span class="tertiary-plain-text">{{ l.locked_by || '—' }}</span>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="l.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenPeriodLockStateTransition(l)"
              >
                {{ l.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActionItems(l)" align="right" minWidth="204px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    title="Period Lock Actions"
                    aria-label="Period lock actions"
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
      :totalCount="filteredLocks.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showDeactivate="true"
      :showDelete="true"
      @selectAll="selectAllFiltered"
      @deactivate="handleBulkDeactivate"
      @delete="handleBulkDelete"
      @clear="selectedRowIds = []"
    />

    <!-- QuickCreateModal (4 Essential Fields + Expand Full Form, Plain "Save") -->
    <QuickCreateModal
      v-model:show="showQuickCreate"
      title="Create Period Lock"
      save-label="Save"
      :show-expand-button="true"
      width="md"
      @save="handleQuickCreateSave"
      @expand="handleExpandFullForm"
    >
      <div class="modal-form-stack">
        <BaseAlert
          v-if="quickForm.error"
          type="subtle"
          status="error"
          title="Cannot Create Period Lock"
          :description="quickForm.error"
        />
        <div class="modal-grid-2">
          <FormSelect
            v-model="quickForm.accounting_period_id"
            label="Accounting Period"
            placeholder="Select Period"
            :options="[{ value: '', label: 'Custom Date Window' }, ...accountingPeriodOptions]"
            :teleport="true"
            @update:model-value="onQuickPeriodSelected"
          />
          <FormSelect
            v-model="quickForm.document_type_id"
            label="Document Type Scope"
            placeholder="Select Scope"
            :options="[
              { value: '', label: 'All Procurement Document Types' },
              ...procurementDocumentTypeOptions
            ]"
            :searchable="true"
            :teleport="true"
          />
          <FormInput
            v-model="quickForm.period_from"
            label="Period From"
            type="date"
            :disabled="hasQuickPeriodLock"
            :error="quickForm.fieldErrors.period_from"
            required
            @update:model-value="quickForm.fieldErrors.period_from = ''; quickForm.error = ''"
          />
          <FormInput
            v-model="quickForm.period_to"
            label="Period To"
            type="date"
            :disabled="hasQuickPeriodLock"
            :error="quickForm.fieldErrors.period_to"
            required
            @update:model-value="quickForm.fieldErrors.period_to = ''; quickForm.error = ''"
          />
          <FormSelect
            v-model="quickForm.lock_type"
            label="Lock Type"
            placeholder="Select Lock Type"
            :options="periodLockTypeOptions"
            :teleport="true"
            required
          />
        </div>
      </div>
    </QuickCreateModal>

    <!-- Status Transition Modal -->
    <QuickCreateModal
      v-model:show="transitionModal.open"
      :title="transitionModal.title"
      :save-label="transitionModal.saveLabel"
      :show-expand-button="false"
      width="lg"
      @save="submitTransition"
      @cancel="transitionModal.open = false"
    >
      <div class="modal-form-stack">
        <BaseAlert
          v-if="transitionModal.toStatus === 'permanently_closed'"
          type="subtle"
          status="error"
          title="Irreversible Action"
          description="Permanently closing this period disables all future temporary reopens and edits."
        />
        <BaseAlert
          v-else-if="transitionModal.toStatus === 'temporarily_reopened'"
          type="subtle"
          status="warning"
          title="Time-Boxed Reopen Window"
          description="Specify when the system job should automatically re-lock this period and optionally link the approved reopen request."
        />
        <BaseAlert
          v-if="transitionModal.error"
          type="subtle"
          status="error"
          title="Cannot Change Status"
          :description="transitionModal.error"
        />

        <div class="modal-grid-2">
          <FormInput
            :model-value="transitionModal.record ? transitionModal.record.document_type_label : ''"
            label="Document Scope"
            disabled
          />
          <FormInput
            :model-value="
              transitionModal.record
                ? formatDisplayDateRange(transitionModal.record.period_from, transitionModal.record.period_to)
                : ''
            "
            label="Period Window"
            disabled
          />
          <FormInput
            v-if="transitionModal.toStatus === 'temporarily_reopened'"
            v-model="transitionModal.reopenExpiresAt"
            label="Reopen Expires At"
            type="date"
            required
            :error="transitionModal.fieldErrors.reopenExpiresAt"
            @update:model-value="transitionModal.fieldErrors.reopenExpiresAt = ''; transitionModal.error = ''"
          />
          <FormSelect
            v-if="transitionModal.toStatus === 'temporarily_reopened'"
            v-model="transitionModal.reopenDocumentId"
            label="Approved Reopen Request"
            placeholder="Select Document"
            :options="[{ value: '', label: 'None' }, ...reopenRequestDocumentOptions]"
            :searchable="true"
            :teleport="true"
          />
        </div>

        <FormTextarea
          v-model="transitionModal.reason"
          label="Transition Reason"
          :rows="3"
          required
          :error="transitionModal.fieldErrors.reason"
          @update:model-value="transitionModal.fieldErrors.reason = ''; transitionModal.error = ''"
        />
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.period-locks-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.filter-panel-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.filter-panel-footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table thead th {
  height: 36px;
  padding: 8px 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  text-align: left;
  white-space: nowrap;
}

.erp-table thead th.th-lead {
  padding-left: 20px;
  min-width: 210px;
}

.erp-table thead th.th-right {
  text-align: left;
}

.erp-table thead th.th-actions {
  text-align: center;
  padding-right: 16px;
  width: 64px;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.th-sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
  flex-shrink: 0;
}

.erp-row {
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.erp-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-row.row-selected {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-table tbody td {
  padding: 12px;
  vertical-align: middle;
}

.erp-table tbody td.td-lead {
  padding-left: 20px;
}

.erp-table tbody td.td-right {
  text-align: left;
}

.erp-table tbody td.td-actions {
  text-align: center;
  padding-right: 16px;
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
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
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.35;
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-secondary-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.tertiary-plain-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none !important;
  box-shadow: none !important;
  -webkit-tap-highlight-color: transparent !important;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.empty-row-cell {
  padding: 48px 24px !important;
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
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-state-sub {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 1120px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .filter-panel-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid,
  .filter-panel-grid,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
