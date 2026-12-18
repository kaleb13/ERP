<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Eye,
  Edit2,
  CheckCircle2,
  Check,
  X,
  Trash2,
  MoreVertical,
  PieChart,
  Clock,
  Award,
  ArrowUp,
  ArrowDown
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/AppDataTable.vue';
import BaseAlert from '../../components/BaseAlert.vue';
import BaseAvatar from '../../components/BaseAvatar.vue';
import BaseBadge from '../../components/BaseBadge.vue';
import BaseCollapsible from '../../components/BaseCollapsible.vue';
import BaseDrawer from '../../components/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/FormCheckbox.vue';
import FormInput from '../../components/FormInput.vue';
import FormSelect from '../../components/FormSelect.vue';
import FormTextarea from '../../components/FormTextarea.vue';
import MetricCard from '../../components/MetricCard.vue';
import QuickCreateModal from '../../components/QuickCreateModal.vue';
import TableFloatingBar from '../../components/TableFloatingBar.vue';
import { formatDisplayDate, formatDisplayDateRange, todayIso } from '../../utils/dateFormat';
import { pmsEntitiesCatalog, performancePeriodsStore, getEntityById } from './performancePeriodData';
import {
  scorecardsStore,
  pmsOrgUnitsCatalog,
  pmsTeamsCatalog,
  pmsEmployeesCatalog,
  getEmployeeRefById,
  getOrgUnitRefById,
  getPeriodRefById
} from './scorecardData';
import { performanceReviewEmployeesStore } from './performanceReviewData';
import {
  performanceMonthlyResultsStore,
  monthlyResultStatusOptions,
  isMonthlyResultConfirmed,
  getMonthlyConfirmationMeta,
  getLinkedReview,
  getContributingRatedReviews,
  computeDerivedMonthlyScore,
  getEmployeePeriodTrend,
  getUnitMonthRank,
  type PerformanceMonthlyResultRecord
} from './monthlyResultData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenMonthlyStatusTransition = (row: PerformanceMonthlyResultRecord) => {
  const meta = getMonthlyConfirmationMeta(row);
  const emp = getEmployeeRefById(row.employee_id)?.name || `Result #${row.id}`;
  openStatusModal({
    entityType: 'Monthly Result Confirmation',
    entityName: `${emp} (${row.month_start})`,
    current: meta.status,
    currentLabel: meta.label,
    currentColor: meta.color,
    options: [
      { value: 'draft', label: 'Draft', color: 'warning', requiresReason: true, reasonLabel: 'Revert Reason', reasonPlaceholder: 'Explain why this monthly confirmation is reverted to Draft...' },
      { value: 'confirmed', label: 'Confirmed', color: 'success' }
    ],
    onApply: (nextStatus, reason) => {
      if (nextStatus === 'confirmed') {
        row.approved_at = todayIso();
        row.approved_by_employee_id = 1;
      } else {
        row.approved_at = null;
        row.approved_by_employee_id = null;
      }
      toast.success(
        `Monthly result for ${emp} updated to ${nextStatus === 'confirmed' ? 'Confirmed' : 'Draft'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenMonthlyStateTransition = (row: PerformanceMonthlyResultRecord) => {
  const emp = getEmployeeRefById(row.employee_id)?.name || `Result #${row.id}`;
  openStateModal({
    entityType: 'Monthly Result',
    entityName: `${emp} (${row.month_start})`,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `Monthly result record is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Monthly Results' }];

// ─── 4 Mandatory Operational KPIs (Bare on #FAFAFA Canvas) ───────────────────

const activeResults = computed(() =>
  performanceMonthlyResultsStore.value.filter((r) => r.state === 'active')
);

const kpiTotalResults = computed(() => activeResults.value.length);

const kpiConfirmedCount = computed(
  () => activeResults.value.filter((r) => isMonthlyResultConfirmed(r)).length
);

const kpiPendingCount = computed(() => kpiTotalResults.value - kpiConfirmedCount.value);

const kpiAverageScore = computed(() => {
  const scored = activeResults.value.filter((r) => r.score !== null);
  if (scored.length === 0) return '—';
  const mean = scored.reduce((s, r) => s + Number(r.score || 0), 0) / scored.length;
  return `${mean.toFixed(1)}%`;
});

// ─── Directory State ─────────────────────────────────────────────────────────

const searchQuery = ref('');
const filterPeriod = ref('');
const filterUnit = ref('');
const filterTeam = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('month_start');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

watch([searchQuery, filterPeriod, filterUnit, filterTeam, filterStatus, filterState], () => {
  currentPage.value = 1;
});

const columns = ref<ColumnDef[]>([
  { key: 'employee', label: 'Employee', visible: true, hideable: false },
  { key: 'month', label: 'Month', visible: true },
  { key: 'period', label: 'Period', visible: true },
  { key: 'score', label: 'Score', visible: true },
  { key: 'rank', label: 'Unit Rank', visible: true },
  { key: 'sitting', label: 'Confirmation', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'team', label: 'Team', visible: false },
  { key: 'scorecard', label: 'Scorecard', visible: false },
  { key: 'approved_at', label: 'Confirmed On', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'employee', label: 'Employee' },
  { key: 'month_start', label: 'Month' },
  { key: 'score', label: 'Score' },
  { key: 'status', label: 'Status' }
];

const toggleColumnSort = (key: string) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = key === 'month_start' || key === 'score' ? 'desc' : 'asc';
  }
};

const activeFilterCount = computed(
  () =>
    [
      filterPeriod.value,
      filterUnit.value,
      filterTeam.value,
      filterStatus.value,
      filterState.value
    ].filter(Boolean).length
);

const resetFilters = () => {
  filterPeriod.value = '';
  filterUnit.value = '';
  filterTeam.value = '';
  filterStatus.value = '';
  filterState.value = '';
};

const periodFilterOptions = computed(() =>
  performancePeriodsStore.value
    .filter((p) => p.state === 'active')
    .map((p) => ({ value: String(p.id), label: `${p.code} — ${p.name}` }))
);

const unitFilterOptions = computed(() =>
  pmsOrgUnitsCatalog.map((u) => ({ value: String(u.id), label: u.name }))
);

const teamFilterOptions = computed(() =>
  pmsTeamsCatalog.map((t) => ({ value: String(t.id), label: t.name }))
);

const stateFilterOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

// ─── Filtering, Sorting & Pagination ─────────────────────────────────────────

const filteredResults = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = performanceMonthlyResultsStore.value.filter((row) => {
    const meta = getMonthlyConfirmationMeta(row);
    if (filterPeriod.value && String(row.performance_period_id) !== filterPeriod.value) return false;
    if (filterUnit.value && String(row.organization_unit_id) !== filterUnit.value) return false;
    if (filterTeam.value && String(row.performance_team_id || '') !== filterTeam.value) return false;
    if (filterStatus.value && meta.status !== filterStatus.value) return false;
    if (filterState.value && row.state !== filterState.value) return false;

    if (q) {
      const emp = getEmployeeRefById(row.employee_id);
      const ou = getOrgUnitRefById(row.organization_unit_id);
      const period = getPeriodRefById(row.performance_period_id);
      const hay = [
        emp?.name || '',
        emp?.code || '',
        ou?.name || '',
        period?.code || '',
        meta.confirmedByText,
        meta.label
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    if (sortKey.value === 'month_start') {
      return a.month_start.localeCompare(b.month_start) * dir;
    }
    if (sortKey.value === 'score') {
      return (Number(a.score || 0) - Number(b.score || 0)) * dir;
    }
    if (sortKey.value === 'status') {
      return (
        getMonthlyConfirmationMeta(a).status.localeCompare(getMonthlyConfirmationMeta(b).status) *
        dir
      );
    }
    const empA = getEmployeeRefById(a.employee_id)?.name || '';
    const empB = getEmployeeRefById(b.employee_id)?.name || '';
    return empA.localeCompare(empB) * dir;
  });
});

const paginatedResults = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredResults.value.slice(start, start + perPage.value);
});

// ─── Selection ───────────────────────────────────────────────────────────────

const allVisibleSelected = computed(
  () =>
    paginatedResults.value.length > 0 &&
    paginatedResults.value.every((r) => selectedRowIds.value.includes(r.id))
);

const toggleSelectAllVisible = (checked: boolean) => {
  const ids = paginatedResults.value.map((r) => r.id);
  if (checked) {
    selectedRowIds.value = Array.from(new Set([...selectedRowIds.value, ...ids]));
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((id) => !ids.includes(id));
  }
};

const toggleRowSelection = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedRowIds.value.includes(id)) selectedRowIds.value = [...selectedRowIds.value, id];
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((x) => x !== id);
  }
};

// ─── Tier 1 QuickCreateModal (5 Required Fields) ────────────────────────────

const quickModalOpen = ref(false);
const quickForm = reactive({
  entity_id: '',
  performance_period_id: '',
  employee_id: '',
  organization_unit_id: '',
  month_start: ''
});
const quickErrors = reactive<Record<string, string>>({});

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const modalPeriodOptions = computed(() => {
  const entId = Number(quickForm.entity_id);
  const list = entId
    ? performancePeriodsStore.value.filter((p) => p.state === 'active' && p.entity_id === entId)
    : performancePeriodsStore.value.filter((p) => p.state === 'active');
  return list.map((p) => ({ value: String(p.id), label: `${p.code} — ${p.name}` }));
});

const modalEmployeeOptions = computed(() => {
  const entId = Number(quickForm.entity_id);
  const list = entId
    ? pmsEmployeesCatalog.filter((e) => e.entity_id === entId)
    : pmsEmployeesCatalog;
  return list.map((e) => ({ value: String(e.id), label: `${e.name} (${e.title})` }));
});

const modalUnitOptions = computed(() => {
  const entId = Number(quickForm.entity_id);
  const list = entId
    ? pmsOrgUnitsCatalog.filter((u) => u.entity_id === entId)
    : pmsOrgUnitsCatalog;
  return list.map((u) => ({ value: String(u.id), label: u.name }));
});

function openQuickCreateModal() {
  quickForm.entity_id = '';
  quickForm.performance_period_id = '';
  quickForm.employee_id = '';
  quickForm.organization_unit_id = '';
  quickForm.month_start = '';
  Object.keys(quickErrors).forEach((k) => delete quickErrors[k]);
  quickModalOpen.value = true;
}

function onQuickEmployeeChanged() {
  delete quickErrors.employee_id;
  const emp = pmsEmployeesCatalog.find((e) => String(e.id) === quickForm.employee_id);
  if (!emp) return;
  quickForm.entity_id = String(emp.entity_id);
  quickForm.organization_unit_id = String(emp.organization_unit_id);
  delete quickErrors.entity_id;
  delete quickErrors.organization_unit_id;
}

function onQuickPeriodChanged() {
  delete quickErrors.performance_period_id;
  const p = getPeriodRefById(Number(quickForm.performance_period_id));
  if (p) {
    quickForm.entity_id = String(p.entity_id);
    delete quickErrors.entity_id;
  }
}

function saveQuickCreate() {
  Object.keys(quickErrors).forEach((k) => delete quickErrors[k]);
  if (!quickForm.entity_id) quickErrors.entity_id = 'Select an entity.';
  if (!quickForm.performance_period_id) quickErrors.performance_period_id = 'Select a period.';
  if (!quickForm.employee_id) quickErrors.employee_id = 'Select an employee.';
  if (!quickForm.organization_unit_id) quickErrors.organization_unit_id = 'Select a unit.';
  if (!quickForm.month_start) quickErrors.month_start = 'Select a month.';

  if (Object.keys(quickErrors).length > 0) return;

  const empId = Number(quickForm.employee_id);
  const periodId = Number(quickForm.performance_period_id);
  const dup = performanceMonthlyResultsStore.value.find(
    (r) =>
      r.state === 'active' &&
      r.performance_period_id === periodId &&
      r.employee_id === empId &&
      r.month_start === quickForm.month_start
  );
  if (dup) {
    quickErrors.month_start = 'A monthly result already exists for this employee and month.';
    return;
  }

  const sc = scorecardsStore.value.find((s) => s.state === 'active' && s.employee_id === empId);
  const revEmp = performanceReviewEmployeesStore.value.find((e) => e.employee_id === empId);
  const teamMatch = pmsTeamsCatalog.find(
    (t) => t.organization_unit_id === Number(quickForm.organization_unit_id)
  );
  const derivedScore = computeDerivedMonthlyScore(empId, quickForm.month_start);

  const newId =
    performanceMonthlyResultsStore.value.reduce((max, r) => (r.id > max ? r.id : max), 8) + 1;
  const created: PerformanceMonthlyResultRecord = {
    id: newId,
    entity_id: Number(quickForm.entity_id),
    performance_period_id: periodId,
    employee_id: empId,
    scorecard_id: sc?.id || revEmp?.scorecard_id || null,
    organization_unit_id: Number(quickForm.organization_unit_id),
    performance_team_id: teamMatch?.id || null,
    month_start: quickForm.month_start,
    score: derivedScore,
    supervisor_comment: null,
    performance_review_id: null,
    approved_by_employee_id: null,
    approved_at: null,
    state: 'active'
  };

  performanceMonthlyResultsStore.value.unshift(created);
  quickModalOpen.value = false;
  toast.success('Monthly result created.');
  openDrawer(created);
}

function expandQuickCreateToFullForm() {
  quickModalOpen.value = false;
  router.push({
    path: '/pms/monthly-results/create',
    query: {
      entity_id: quickForm.entity_id || undefined,
      performance_period_id: quickForm.performance_period_id || undefined,
      employee_id: quickForm.employee_id || undefined,
      organization_unit_id: quickForm.organization_unit_id || undefined,
      month_start: quickForm.month_start || undefined
    }
  });
}

// ─── Right Slide-Over Drawer (Trend + Contributing Weekly Scores + Confirm) ─

const showDrawer = ref(false);
const selectedResultId = ref<number | null>(null);
const drawerScoreInput = ref('');
const drawerCommentInput = ref('');

const selectedRow = computed<PerformanceMonthlyResultRecord | null>(() =>
  selectedResultId.value !== null
    ? performanceMonthlyResultsStore.value.find((r) => r.id === selectedResultId.value) || null
    : null
);

function openDrawer(row: PerformanceMonthlyResultRecord) {
  selectedResultId.value = row.id;
  drawerScoreInput.value = row.score !== null ? String(row.score) : '';
  drawerCommentInput.value = row.supervisor_comment || '';
  showDrawer.value = true;
}

const drawerEmp = computed(() =>
  selectedRow.value ? getEmployeeRefById(selectedRow.value.employee_id) : null
);
const drawerUnit = computed(() =>
  selectedRow.value ? getOrgUnitRefById(selectedRow.value.organization_unit_id) : null
);
const drawerPeriod = computed(() =>
  selectedRow.value ? getPeriodRefById(selectedRow.value.performance_period_id) : null
);
const drawerEntity = computed(() =>
  selectedRow.value ? getEntityById(selectedRow.value.entity_id) : null
);
const drawerTeam = computed(() =>
  selectedRow.value?.performance_team_id
    ? pmsTeamsCatalog.find((t) => t.id === selectedRow.value?.performance_team_id) || null
    : null
);
const drawerScorecard = computed(() =>
  selectedRow.value?.scorecard_id
    ? scorecardsStore.value.find((s) => s.id === selectedRow.value?.scorecard_id) || null
    : null
);
const drawerSitting = computed(() =>
  selectedRow.value ? getLinkedReview(selectedRow.value.performance_review_id) : null
);
const drawerMeta = computed(() =>
  selectedRow.value ? getMonthlyConfirmationMeta(selectedRow.value) : null
);
const isDrawerConfirmed = computed(() =>
  selectedRow.value ? isMonthlyResultConfirmed(selectedRow.value) : false
);

const drawerContributingReviews = computed(() =>
  selectedRow.value
    ? getContributingRatedReviews(selectedRow.value.employee_id, selectedRow.value.month_start)
    : []
);

const drawerPeriodTrend = computed(() =>
  selectedRow.value
    ? getEmployeePeriodTrend(selectedRow.value.employee_id, selectedRow.value.performance_period_id)
    : { rows: [], derivedAverage: null }
);

const drawerRank = computed(() =>
  selectedRow.value ? getUnitMonthRank(selectedRow.value) : null
);

function handleConfirmFromDrawer() {
  if (!selectedRow.value || isDrawerConfirmed.value) return;
  const numScore = drawerScoreInput.value.trim() !== '' ? Number(drawerScoreInput.value) : null;
  if (numScore === null || Number.isNaN(numScore) || numScore < 0 || numScore > 100) {
    toast.warning('Enter a valid monthly score between 0 and 100 before confirming.');
    return;
  }
  selectedRow.value.score = Number(numScore.toFixed(2));
  selectedRow.value.supervisor_comment = drawerCommentInput.value.trim() || null;
  selectedRow.value.approved_by_employee_id = 202;
  selectedRow.value.approved_at = todayIso();
  toast.success(`Confirmed ${drawerEmp.value?.name || 'employee'} monthly result (${selectedRow.value.score.toFixed(1)}%).`);
}

function confirmFromRow(row: PerformanceMonthlyResultRecord) {
  if (isMonthlyResultConfirmed(row)) return;
  if (row.score === null) {
    openDrawer(row);
    toast.info('Key a valid monthly score before confirming.');
    return;
  }
  row.approved_by_employee_id = 202;
  row.approved_at = todayIso();
  toast.success(`Confirmed ${getEmployeeRefById(row.employee_id)?.name || 'employee'} result.`);
}

// ─── Row Display & Row Kebab Actions ─────────────────────────────────────────

function isColVisible(key: string): boolean {
  const col = columns.value.find((c) => c.key === key);
  return Boolean(col && col.visible);
}

function handleToggleColumn(key: string) {
  const col = columns.value.find((c) => c.key === key);
  if (col) {
    col.visible = !col.visible;
  }
}

function getTeamName(id: number | null): string {
  if (!id) return '—';
  return pmsTeamsCatalog.find((t) => t.id === id)?.name || '—';
}

function getScorecardCode(id: number | null): string {
  if (!id) return '—';
  return scorecardsStore.value.find((s) => s.id === id)?.code || '—';
}

async function toggleState(row: PerformanceMonthlyResultRecord) {
  const empName = getEmployeeRefById(row.employee_id)?.name || 'Monthly Result';
  const label = `${empName} (${formatDisplayDate(row.month_start)})`;
  if (row.state === 'active') {
    const ok = await confirmDeactivate({ entityType: 'Monthly Result', entityName: label });
    if (!ok) return;
    row.state = 'inactive';
    toast.success(`${empName} monthly result deactivated.`);
  } else {
    const ok = await confirmActivate({ entityType: 'Monthly Result', entityName: label });
    if (!ok) return;
    row.state = 'active';
    toast.success(`${empName} monthly result activated.`);
  }
}

async function deleteRow(row: PerformanceMonthlyResultRecord) {
  if (isMonthlyResultConfirmed(row)) {
    toast.warning('Confirmed monthly results are read-only and cannot be deleted.');
    return;
  }
  const empName = getEmployeeRefById(row.employee_id)?.name || 'Monthly Result';
  const ok = await confirmDelete({
    entityType: 'Monthly Result',
    entityName: `${empName} (${formatDisplayDate(row.month_start)})`
  });
  if (!ok) return;
  performanceMonthlyResultsStore.value = performanceMonthlyResultsStore.value.filter(
    (r) => r.id !== row.id
  );
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  if (selectedResultId.value === row.id) showDrawer.value = false;
  toast.success('Monthly result deleted.');
}

async function handleBulkDelete() {
  const draftIds = selectedRowIds.value.filter((id) => {
    const r = performanceMonthlyResultsStore.value.find((x) => x.id === id);
    return r && !isMonthlyResultConfirmed(r);
  });
  if (draftIds.length === 0) {
    toast.warning('Confirmed monthly results are read-only and cannot be deleted.');
    return;
  }
  const ok = await confirmDelete({ entityType: 'Monthly Result', count: draftIds.length });
  if (!ok) return;
  const set = new Set(draftIds);
  performanceMonthlyResultsStore.value = performanceMonthlyResultsStore.value.filter(
    (r) => !set.has(r.id)
  );
  selectedRowIds.value = [];
  toast.success(`${draftIds.length} draft monthly result(s) deleted.`);
}

function getRowActionItems(row: PerformanceMonthlyResultRecord): DropdownMenuItem[] {
  const confirmed = isMonthlyResultConfirmed(row);
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => openDrawer(row)
    }
  ];

  if (!confirmed && row.state === 'active') {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/monthly-results/${row.id}/edit`)
    });
    items.push({
      key: 'confirm',
      label: 'Confirm',
      icon: CheckCircle2,
      onClick: () => confirmFromRow(row)
    });
  }

  items.push({ key: 'div-state', divider: true });

  items.push({
    key: 'toggle-state',
    label: row.state === 'active' ? 'Deactivate' : 'Activate',
    icon: row.state === 'active' ? X : Check,
    onClick: () => toggleState(row)
  });

  if (!confirmed) {
    items.push({
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      onClick: () => deleteRow(row)
    });
  }

  return items;
}
</script>

<template>
  <div class="list-page">
    <!-- Transparent Canvas Breadcrumb -->
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- 4 Mandatory Operational KPIs Bare on #FAFAFA Canvas -->
    <section class="metrics-grid">
      <MetricCard
        label="Total Results"
        :value="String(kpiTotalResults)"
        subtext="Active monthly records"
        :icon="PieChart"
        :show-menu="false"
      />
      <MetricCard
        label="Confirmed"
        :value="String(kpiConfirmedCount)"
        subtext="Signed & read-only"
        :icon="CheckCircle2"
        :show-menu="false"
      />
      <MetricCard
        label="Pending"
        :value="String(kpiPendingCount)"
        subtext="Awaiting confirmation"
        :icon="Clock"
        :show-menu="false"
      />
      <MetricCard
        label="Average Score"
        :value="kpiAverageScore"
        subtext="Mean across scored months"
        :icon="Award"
        :show-menu="false"
      />
    </section>

    <!-- Single-Table Directory -->
    <AppDataTable
      title="Monthly Results"
      subtitle="Per-employee monthly scores averaged from rated team reviews, unit rankings, and confirmation sign-off."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search result..."
      :columns="columns"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :totalEntries="filteredResults.length"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="sm" @click="openQuickCreateModal">
          <template #icon-left><Plus :size="15" /></template>
          Create Result
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterPeriod"
            label="Period"
            placeholder="Select Period"
            :options="periodFilterOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterUnit"
            label="Unit"
            placeholder="Select Unit"
            :options="unitFilterOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterTeam"
            label="Team"
            placeholder="Select Team"
            :options="teamFilterOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="Select Status"
            :options="monthlyResultStatusOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterState"
            label="State"
            placeholder="Select State"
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
              <FormCheckbox
                    size="sm"
                    :modelValue="allVisibleSelected"
                    @update:modelValue="toggleSelectAllVisible"
                  />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('employee')" class="th-lead sortable-th" @click="toggleColumnSort('employee')">
              <div class="lead-cell-wrap">
                
                <span class="th-sort-btn">
                  <span>Employee</span>
                  <ArrowUp v-if="sortKey === 'employee' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'employee' && sortOrder === 'desc'" :size="16" class="sort-icon" />
                </span>
              </div>
            </th>
            <th v-if="isColVisible('month')" class="sortable-th" @click="toggleColumnSort('month_start')">
              <span class="th-sort-btn">
                <span>Month</span>
                <ArrowUp v-if="sortKey === 'month_start' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'month_start' && sortOrder === 'desc'" :size="16" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('period')">Period</th>
            <th v-if="isColVisible('score')" class="sortable-th" @click="toggleColumnSort('score')">
              <span class="th-sort-btn">
                <span>Score</span>
                <ArrowUp v-if="sortKey === 'score' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'score' && sortOrder === 'desc'" :size="16" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('rank')">Unit Rank</th>
            <th v-if="isColVisible('sitting')">Confirmation</th>
            <th v-if="isColVisible('status')" class="sortable-th" @click="toggleColumnSort('status')">
              <span class="th-sort-btn">
                <span>Status</span>
                <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('team')">Team</th>
            <th v-if="isColVisible('scorecard')">Scorecard</th>
            <th v-if="isColVisible('approved_at')">Confirmed On</th>
            <th v-if="isColVisible('state')">State</th>
            <th class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, _rowIdx) in paginatedResults"
            :key="row.id"
            class="clickable-row"
            @click="openDrawer(row)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox
                    size="sm"
                    :modelValue="selectedRowIds.includes(row.id)"
                    @update:modelValue="(c) => toggleRowSelection(row.id, c)"
                  />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('employee')" class="td-lead">
              <div class="lead-cell-wrap">
                
                <BaseAvatar
                  :src="getEmployeeRefById(row.employee_id)?.avatar"
                  :name="getEmployeeRefById(row.employee_id)?.name || 'Employee'"
                  size="sm"
                />
                <div class="lead-text-stack">
                  <span class="cell-primary">{{ getEmployeeRefById(row.employee_id)?.name || 'Employee' }}</span>
                  <span class="cell-subtext">
                    {{ getEmployeeRefById(row.employee_id)?.code || '—' }} · {{ getOrgUnitRefById(row.organization_unit_id)?.name || 'Unit' }}
                  </span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('month')">
              <span class="tabular-nums">{{ formatDisplayDate(row.month_start) }}</span>
            </td>
            <td v-if="isColVisible('period')">
              <span class="tabular-nums">{{ getPeriodRefById(row.performance_period_id)?.code || '—' }}</span>
            </td>
            <td v-if="isColVisible('score')">
              <span class="tabular-nums">{{ row.score !== null ? `${row.score.toFixed(1)}%` : '—' }}</span>
            </td>
            <td v-if="isColVisible('rank')">
              <span class="tabular-nums">
                {{
                  getUnitMonthRank(row)
                    ? `#${getUnitMonthRank(row)!.rank} of ${getUnitMonthRank(row)!.total}`
                    : '—'
                }}
              </span>
            </td>
            <td v-if="isColVisible('sitting')">
              <span>{{ getMonthlyConfirmationMeta(row).confirmedByText }}</span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="getMonthlyConfirmationMeta(row).color"
                size="sm"
                title="Click to change confirmation status"
                @click="handleOpenMonthlyStatusTransition(row)"
              >
                {{ getMonthlyConfirmationMeta(row).label }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('team')">
              <span>{{ getTeamName(row.performance_team_id) }}</span>
            </td>
            <td v-if="isColVisible('scorecard')">
              <span class="tabular-nums">{{ getScorecardCode(row.scorecard_id) }}</span>
            </td>
            <td v-if="isColVisible('approved_at')">
              <span class="tabular-nums">
                {{
                  getMonthlyConfirmationMeta(row).confirmedDate
                    ? formatDisplayDate(getMonthlyConfirmationMeta(row).confirmedDate!)
                    : '—'
                }}
              </span>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenMonthlyStateTransition(row)"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActionItems(row)" align="right">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    aria-label="Row actions"
                    @click="toggle"
                  >
                    <MoreVertical :size="18" />
                  </button>
                </template>
              </BaseDropdownMenu>
            </td>
          </tr>

          <tr v-if="paginatedResults.length === 0">
            <td :colspan="columns.filter((c) => c.visible).length + 2" class="empty-table-cell">
              No monthly results match the active search or filters.
            </td>
          </tr>
        </tbody>
      </table>
    </AppDataTable>

    <TableFloatingBar
      :show="selectedRowIds.length > 0"
      :selectedCount="selectedRowIds.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @delete="handleBulkDelete"
      @close="selectedRowIds = []"
    />

    <!-- TIER 1 TOP-ANCHORED QUICK CREATE MODAL (5 Required Fields, Expandable) -->
    <QuickCreateModal
      v-model:show="quickModalOpen"
      title="Create Result"
      save-label="Save"
      :show-expand-button="true"
      width="md"
      @save="saveQuickCreate"
      @expand="expandQuickCreateToFullForm"
      @cancel="quickModalOpen = false"
    >
      <div class="modal-form-stack">
        <div class="modal-grid-2">
          <FormSelect
            v-model="quickForm.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            :error="quickErrors.entity_id"
            required
            :teleport="true"
          />
          <FormSelect
            v-model="quickForm.performance_period_id"
            label="Period"
            placeholder="Select Period"
            :options="modalPeriodOptions"
            :error="quickErrors.performance_period_id"
            required
            :teleport="true"
            @update:model-value="onQuickPeriodChanged"
          />
          <FormSelect
            v-model="quickForm.employee_id"
            label="Employee"
            placeholder="Select Employee"
            :options="modalEmployeeOptions"
            :error="quickErrors.employee_id"
            required
            :teleport="true"
            @update:model-value="onQuickEmployeeChanged"
          />
          <FormSelect
            v-model="quickForm.organization_unit_id"
            label="Unit"
            placeholder="Select Unit"
            :options="modalUnitOptions"
            :error="quickErrors.organization_unit_id"
            required
            :teleport="true"
          />
          <FormInput
            v-model="quickForm.month_start"
            type="date"
            label="Month"
            :error="quickErrors.month_start"
            required
          />
        </div>
      </div>
    </QuickCreateModal>

    <!-- RIGHT SLIDE-OVER EMPLOYEE TREND & CONFIRMATION DRAWER -->
    <BaseDrawer
      v-model:show="showDrawer"
      position="right"
      width="680px"
      :title="drawerEmp?.name || 'Monthly Result'"
      :subtitle="selectedRow ? `${formatDisplayDate(selectedRow.month_start)} · ${drawerUnit?.name || ''}` : ''"
    >
      <template v-if="drawerMeta" #badge>
        <BaseBadge :color="drawerMeta.color" size="sm">
          {{ drawerMeta.label }}
        </BaseBadge>
      </template>

      <div v-if="selectedRow" class="drawer-stack">
        <!-- 3-Box Snapshot Strip -->
        <div class="summary-boxes-3">
          <div class="summary-box">
            <span class="kv-label">Month Score</span>
            <span class="summary-box-val tabular-nums">
              {{ selectedRow.score !== null ? `${selectedRow.score.toFixed(1)}%` : '—' }}
            </span>
          </div>
          <div class="summary-box">
            <span class="kv-label">Period Average</span>
            <span class="summary-box-val tabular-nums">
              {{
                drawerPeriodTrend.derivedAverage !== null
                  ? `${drawerPeriodTrend.derivedAverage.toFixed(1)}%`
                  : '—'
              }}
            </span>
          </div>
          <div class="summary-box">
            <span class="kv-label">Unit Rank</span>
            <span class="summary-box-val tabular-nums">
              {{ drawerRank ? `#${drawerRank.rank} of ${drawerRank.total}` : '—' }}
            </span>
          </div>
        </div>

        <!-- Inline Supervisor Confirmation or Read-Only Notice -->
        <section class="detail-card">
          <BaseAlert
            v-if="isDrawerConfirmed"
            type="subtle"
            status="success"
            title="Confirmed & Read-Only"
            :description="
              drawerMeta?.confirmedDate
                ? `Confirmed on ${formatDisplayDate(drawerMeta.confirmedDate)} via ${drawerMeta.confirmedByText}.`
                : 'Confirmed monthly results and their contributing weekly ratings cannot be edited.'
            "
          >
            <template #title-badge>
              <BaseBadge color="success" size="sm">Locked</BaseBadge>
            </template>
          </BaseAlert>

          <template v-if="isDrawerConfirmed">
            <div class="kv-item">
              <span class="kv-label">Supervisor Comment</span>
              <p class="kv-paragraph">{{ selectedRow.supervisor_comment || '—' }}</p>
            </div>
          </template>

          <template v-else>
            <div class="modal-grid-2">
              <FormInput
                v-model="drawerScoreInput"
                type="number"
                label="Score"
                :min="0"
                :max="100"
              />
            </div>
            <FormTextarea
              v-model="drawerCommentInput"
              label="Supervisor Comment"
              :rows="2"
            />
            <div class="drawer-confirm-actions">
              <AppButton variant="primary" size="sm" @click="handleConfirmFromDrawer">
                <template #icon-left><CheckCircle2 :size="14" /></template>
                Confirm Result
              </AppButton>
            </div>
          </template>
        </section>

        <!-- Primary Table 1: Contributing Rated Weekly Reviews -->
        <section class="detail-card flush-table-card">
          <div class="table-card-header">
            <h3 class="section-title">Contributing Weekly Scores</h3>
            <span class="table-count-note tabular-nums">{{ drawerContributingReviews.length }} rated</span>
          </div>

          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Review</th>
                <th>Window</th>
                <th>Tasks</th>
                <th>Score</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in drawerContributingReviews"
                :key="item.entry.id"
                class="clickable-row"
                @click="router.push(`/pms/reviews/${item.review.id}`)"
              >
                <td class="td-lead">
                  <div class="lead-text-stack">
                    <span class="cell-primary tabular-nums">{{ item.review.code }}</span>
                    <span class="cell-subtext">{{ item.entry.supervisor_comment || 'Rated weekly sitting' }}</span>
                  </div>
                </td>
                <td class="tabular-nums">
                  {{ formatDisplayDateRange(item.review.covers_from, item.review.covers_to) }}
                </td>
                <td class="tabular-nums">
                  {{
                    item.entry.planned_task_count !== null
                      ? `${item.entry.completed_task_count ?? 0} / ${item.entry.planned_task_count}`
                      : '—'
                  }}
                </td>
                <td class="tabular-nums">{{ item.entry.period_score?.toFixed(1) }}%</td>
              </tr>
              <tr v-if="drawerContributingReviews.length === 0">
                <td colspan="4" class="empty-table-cell">
                  No rated weekly team reviews recorded inside this month.
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <!-- Primary Table 2: Employee Period Monthly Trend -->
        <section class="detail-card flush-table-card">
          <div class="table-card-header">
            <h3 class="section-title">Period Monthly Trend</h3>
            <span class="table-count-note tabular-nums">{{ drawerPeriod?.code || 'Period' }}</span>
          </div>

          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Month</th>
                <th>Score</th>
                <th>Confirmation</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="m in drawerPeriodTrend.rows"
                :key="m.id"
                class="clickable-row"
                @click="openDrawer(m)"
              >
                <td class="td-lead">
                  <span class="cell-primary tabular-nums">{{ formatDisplayDate(m.month_start) }}</span>
                </td>
                <td class="tabular-nums">{{ m.score !== null ? `${m.score.toFixed(1)}%` : '—' }}</td>
                <td>{{ getMonthlyConfirmationMeta(m).confirmedByText }}</td>
                <td>
                  <BaseBadge :color="getMonthlyConfirmationMeta(m).color" size="sm">
                    {{ getMonthlyConfirmationMeta(m).label }}
                  </BaseBadge>
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <!-- Collapsed Metadata Card (Zero #header-right text) -->
        <BaseCollapsible title="Details" :default-open="false" radius="md">
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Entity</span>
              <span class="kv-value">{{ drawerEntity?.name || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Period</span>
              <span class="kv-value">{{ drawerPeriod?.code || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Team</span>
              <span class="kv-value">{{ drawerTeam?.name || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Scorecard</span>
              <router-link
                v-if="drawerScorecard"
                :to="`/pms/scorecards/${drawerScorecard.id}`"
                class="inline-entity-link"
              >
                {{ drawerScorecard.code }}
              </router-link>
              <span v-else class="kv-value">—</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Review Sitting</span>
              <router-link
                v-if="drawerSitting"
                :to="`/pms/reviews/${drawerSitting.id}`"
                class="inline-entity-link"
              >
                {{ drawerSitting.code }}
              </router-link>
              <span v-else class="kv-value">—</span>
            </div>
          </div>
        </BaseCollapsible>
      </div>
    </BaseDrawer>
  </div>
</template>

<style scoped>
.list-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.filter-panel-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 16px;
  width: 100%;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  height: 36px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  text-align: left;
  white-space: nowrap;
}

.erp-table th.th-lead {
  width: 280px;
  padding-left: 24px;
}

.erp-table th.th-actions {
  width: 80px;
  text-align: center;
  padding-right: 24px;
}

.sortable-th {
  cursor: pointer;
  user-select: none;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
  flex-shrink: 0;
}

.erp-table tbody td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
  text-align: left;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
}

.erp-table tbody td.td-actions {
  text-align: center;
  padding-right: 24px;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.clickable-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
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
}

.cell-primary {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
}

.empty-table-cell {
  text-align: center !important;
  padding: 36px 24px !important;
  color: var(--alias-color-text-tertiary, #737373) !important;
}

.drawer-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.summary-boxes-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.summary-box {
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.summary-box-val {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.detail-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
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
  flex-wrap: wrap;
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.table-count-note {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.drawer-confirm-actions {
  display: flex;
  justify-content: flex-end;
}

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kv-label {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.kv-paragraph {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
}

.inline-entity-link {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
  text-decoration: none;
}

.inline-entity-link:hover {
  text-decoration: underline;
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

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1120px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid,
  .summary-boxes-3,
  .kv-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
