<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  Eye,
  Edit2,
  Send,
  Check,
  X,
  Trash2,
  MoreVertical,
  BarChart3,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowUp,
  ArrowDown
} from 'lucide-vue-next';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { formatDisplayDate, formatDisplayDateRange, todayIso } from '../../utils/dateFormat';
import {
  scorecardsStore,
  pmsCommitteesCatalog,
  getEmployeeRefById
} from './scorecardData';
import {
  progressReportsStore,
  progressReportApprovalsStore,
  progressReportStateOptions,
  reportBucketOptions,
  reportScopeOptions,
  getReportStateLabel,
  getReportStateColor,
  getReportBucketLabel,
  getReportBucketColor,
  resolveReportScope,
  getReportScopeLabel,
  getReportScopeColor,
  getReportTemplateById,
  getReportSources,
  getCompiledActualsForReport,
  getCompiledActivityTargetsForReport,
  resolveReportDisplayMeta,
  type ProgressReportRecord
} from './progressReportData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStatusModal, openStateModal } = useStatusTransitionModal();

const handleOpenReportStatusTransition = (row: ProgressReportRecord) => {
  openStatusModal({
    entityType: 'Progress Report',
    entityName: row.code,
    current: row.report_state,
    currentLabel: getReportStateLabel(row.report_state),
    currentColor: getReportStateColor(row.report_state),
    options: progressReportStateOptions.map((opt) => ({
      value: opt.value,
      label: opt.label,
      color: getReportStateColor(opt.value),
      requiresReason: opt.value === 'rejected',
      reasonLabel: 'Rejection Reason',
      reasonPlaceholder: `Explain why progress report ${row.code} is rejected...`
    })),
    onApply: (nextStatus, reason) => {
      row.report_state = nextStatus as ProgressReportRecord['report_state'];
      toast.success(
        `Progress Report ${row.code} updated to ${getReportStateLabel(row.report_state)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const handleOpenReportStateTransition = (row: ProgressReportRecord) => {
  openStateModal({
    entityType: 'Progress Report',
    entityName: row.code,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `Progress Report ${row.code} is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Progress Reports' }];

// ─── 4 Mandatory Operational KPI Cards (Bare on #FAFAFA Canvas) ──────────────

const activeReports = computed(() =>
  progressReportsStore.value.filter((r) => r.state === 'active')
);

const kpiTotalReports = computed(() => activeReports.value.length);

const kpiInReview = computed(
  () =>
    activeReports.value.filter(
      (r) => r.report_state === 'submitted' || r.report_state === 'in_review'
    ).length
);

const kpiAccepted = computed(
  () => activeReports.value.filter((r) => r.report_state === 'accepted').length
);

const kpiRejected = computed(
  () => activeReports.value.filter((r) => r.report_state === 'rejected').length
);

// ─── Directory State ─────────────────────────────────────────────────────────

const searchQuery = ref('');
const filterScorecard = ref('');
const filterBucket = ref('');
const filterScope = ref('');
const filterStatus = ref('');
const filterState = ref('');
const sortKey = ref('submitted_at');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

watch([searchQuery, filterScorecard, filterBucket, filterScope, filterStatus, filterState], () => {
  currentPage.value = 1;
});

const columns = ref<ColumnDef[]>([
  { key: 'report', label: 'Report', visible: true, hideable: false },
  { key: 'window', label: 'Window', visible: true },
  { key: 'bucket', label: 'Bucket', visible: true },
  { key: 'scope', label: 'Scope', visible: true },
  { key: 'sender', label: 'Sender', visible: true },
  { key: 'compiled', label: 'Compiled', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'committee', label: 'Committee', visible: false },
  { key: 'template', label: 'Template', visible: false },
  { key: 'submitted_at', label: 'Submitted', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'report', label: 'Report' },
  { key: 'window', label: 'Window' },
  { key: 'submitted_at', label: 'Submitted' },
  { key: 'status', label: 'Status' }
];

const toggleColumnSort = (key: string) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = key === 'submitted_at' ? 'desc' : 'asc';
  }
};

const activeFilterCount = computed(
  () =>
    [
      filterScorecard.value,
      filterBucket.value,
      filterScope.value,
      filterStatus.value,
      filterState.value
    ].filter(Boolean).length
);

const resetFilters = () => {
  filterScorecard.value = '';
  filterBucket.value = '';
  filterScope.value = '';
  filterStatus.value = '';
  filterState.value = '';
};

const scorecardFilterOptions = computed(() =>
  scorecardsStore.value
    .filter((s) => s.state === 'active')
    .map((s) => ({ value: String(s.id), label: `${s.code} — ${s.name}` }))
);

const bucketFilterOptions = [
  ...reportBucketOptions,
  { value: 'ad_hoc', label: 'Ad-Hoc' }
];

const stateFilterOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

// ─── Filtering, Sorting & Pagination ─────────────────────────────────────────

const filteredReports = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = progressReportsStore.value.filter((row) => {
    const meta = resolveReportDisplayMeta(row);
    const scope = resolveReportScope(row);

    if (filterScorecard.value && String(row.scorecard_id) !== filterScorecard.value) return false;
    if (filterBucket.value) {
      if (filterBucket.value === 'ad_hoc' && row.bucket !== null) return false;
      if (filterBucket.value !== 'ad_hoc' && row.bucket !== filterBucket.value) return false;
    }
    if (filterScope.value && scope !== filterScope.value) return false;
    if (filterStatus.value && row.report_state !== filterStatus.value) return false;
    if (filterState.value && row.state !== filterState.value) return false;

    if (q) {
      const hay = [
        row.code,
        meta.scorecardCode,
        meta.scorecardName,
        meta.subjectName,
        meta.measureName || '',
        meta.senderName,
        getReportBucketLabel(row.bucket),
        getReportScopeLabel(scope),
        getReportStateLabel(row.report_state)
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    if (sortKey.value === 'window') {
      return a.period_from.localeCompare(b.period_from) * dir;
    }
    if (sortKey.value === 'submitted_at') {
      return (a.submitted_at || a.period_to).localeCompare(b.submitted_at || b.period_to) * dir;
    }
    if (sortKey.value === 'status') {
      return a.report_state.localeCompare(b.report_state) * dir;
    }
    return a.code.localeCompare(b.code) * dir;
  });
});

const paginatedReports = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredReports.value.slice(start, start + perPage.value);
});

// ─── Selection ───────────────────────────────────────────────────────────────

const allVisibleSelected = computed(
  () =>
    paginatedReports.value.length > 0 &&
    paginatedReports.value.every((r) => selectedRowIds.value.includes(r.id))
);

const toggleSelectAllVisible = (checked: boolean) => {
  const ids = paginatedReports.value.map((r) => r.id);
  if (checked) {
    const merged = new Set([...selectedRowIds.value, ...ids]);
    selectedRowIds.value = Array.from(merged);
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

// ─── Display & Row Actions ───────────────────────────────────────────────────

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

function getCompiledSummary(report: ProgressReportRecord): string {
  const actualsCount = getCompiledActualsForReport(report).length;
  const targetsCount = getCompiledActivityTargetsForReport(report).length;
  return `${actualsCount} actuals · ${targetsCount} tasks`;
}

function getCommitteeName(committeeId: number | null): string {
  if (!committeeId) return '—';
  return pmsCommitteesCatalog.find((c) => c.id === committeeId)?.name || 'Committee';
}

function openDetail(row: ProgressReportRecord) {
  router.push(`/pms/progress-reports/${row.id}`);
}

function submitReportFromRow(row: ProgressReportRecord) {
  if (row.is_integrated) {
    const sources = getReportSources(row.id);
    if (sources.length === 0) {
      toast.warning(`Add accepted source reports to ${row.code} before submitting.`);
      router.push(`/pms/progress-reports/${row.id}/edit`);
      return;
    }
    const unaccepted = sources.filter((src) => {
      const target = progressReportsStore.value.find((p) => p.id === src.source_progress_report_id);
      return !target || target.report_state !== 'accepted';
    });
    if (unaccepted.length > 0) {
      toast.warning(
        `Cannot submit ${row.code}: ${unaccepted.length} source report(s) are not yet accepted.`
      );
      return;
    }
  }

  const stamp = todayIso();
  row.report_state = 'submitted';
  row.submitted_at = stamp;
  const meta = resolveReportDisplayMeta(row);
  const existingPending = progressReportApprovalsStore.value.some(
    (a) => a.progress_report_id === row.id && a.approval_state === 'pending'
  );
  if (!existingPending) {
    const sup = getEmployeeRefById(meta.scorecard?.supervisor_employee_id);
    progressReportApprovalsStore.value.push({
      id: Date.now(),
      entity_id: row.entity_id,
      progress_report_id: row.id,
      step_order:
        progressReportApprovalsStore.value.filter((a) => a.progress_report_id === row.id).length + 1,
      step_name: 'Closest Manager',
      approver_employee_id: sup?.id || 202,
      approver_name: sup?.name || 'Tigist Alemu',
      approver_role: sup?.title || 'Director',
      approval_state: 'pending',
      comments: null,
      seen_at: null,
      approved_at: null,
      state: 'active'
    });
  }
  row.logs.unshift({
    id: Date.now(),
    actor: meta.senderName,
    action: `submitted progress report ${row.code} for sign-off.`,
    changed_at: stamp
  });
  toast.success(`${row.code} submitted for review.`);
}

async function toggleState(row: ProgressReportRecord) {
  if (row.state === 'active') {
    const ok = await confirmDeactivate({
      entityType: 'Progress Report',
      entityName: row.code
    });
    if (!ok) return;
    row.state = 'inactive';
    toast.success(`${row.code} deactivated.`);
  } else {
    const ok = await confirmActivate({
      entityType: 'Progress Report',
      entityName: row.code
    });
    if (!ok) return;
    row.state = 'active';
    toast.success(`${row.code} activated.`);
  }
}

async function deleteRow(row: ProgressReportRecord) {
  const ok = await confirmDelete({
    entityType: 'Progress Report',
    entityName: row.code
  });
  if (!ok) return;
  progressReportsStore.value = progressReportsStore.value.filter((r) => r.id !== row.id);
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  toast.success(`${row.code} deleted.`);
}

async function handleBulkDelete() {
  const count = selectedRowIds.value.length;
  if (count === 0) return;
  const ok = await confirmDelete({
    entityType: 'Progress Report',
    count
  });
  if (!ok) return;
  const idSet = new Set(selectedRowIds.value);
  progressReportsStore.value = progressReportsStore.value.filter((r) => !idSet.has(r.id));
  selectedRowIds.value = [];
  toast.success(`${count} progress report(s) deleted.`);
}

function getRowActionItems(row: ProgressReportRecord): DropdownMenuItem[] {
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => openDetail(row)
    }
  ];

  if (row.state === 'active' && (row.report_state === 'draft' || row.report_state === 'rejected')) {
    items.push({
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/progress-reports/${row.id}/edit`)
    });
    items.push({
      key: 'submit',
      label: 'Submit',
      icon: Send,
      onClick: () => submitReportFromRow(row)
    });
  }

  items.push({ key: 'div-state', divider: true });

  items.push({
    key: 'toggle-state',
    label: row.state === 'active' ? 'Deactivate' : 'Activate',
    icon: row.state === 'active' ? X : Check,
    onClick: () => toggleState(row)
  });

  items.push({
    key: 'delete',
    label: 'Delete',
    icon: Trash2,
    destructive: true,
    onClick: () => deleteRow(row)
  });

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
        label="Total Reports"
        :value="String(kpiTotalReports)"
        subtext="Active progress reports"
        :icon="BarChart3"
        :show-menu="false"
      />
      <MetricCard
        label="In Review"
        :value="String(kpiInReview)"
        subtext="Awaiting sign-off"
        :icon="Clock"
        :show-menu="false"
      />
      <MetricCard
        label="Accepted"
        :value="String(kpiAccepted)"
        subtext="Finalized & counted"
        :icon="CheckCircle2"
        :show-menu="false"
      />
      <MetricCard
        label="Rejected"
        :value="String(kpiRejected)"
        subtext="Returned for revision"
        :icon="AlertTriangle"
        :show-menu="false"
      />
    </section>

    <!-- Single-Table Directory -->
    <AppDataTable
      title="Progress Reports"
      subtitle="Periodic and ad-hoc plan reports consolidating measure readings, action tasks, and sign-off chains."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search report..."
      :columns="columns"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :totalEntries="filteredReports.length"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton
          variant="primary"
          size="sm"
          @click="router.push('/pms/progress-reports/create')"
        >
          <template #icon-left><Plus :size="15" /></template>
          Create Report
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterScorecard"
            label="Scorecard"
            placeholder="Select Scorecard"
            :options="scorecardFilterOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterBucket"
            label="Bucket"
            placeholder="Select Bucket"
            :options="bucketFilterOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterScope"
            label="Scope"
            placeholder="Select Scope"
            :options="reportScopeOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="filterStatus"
            label="Status"
            placeholder="Select Status"
            :options="progressReportStateOptions"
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
                    @update:modelValue="(v) => toggleSelectAllVisible(Boolean(v))"
                  />
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('report')" class="th-lead sortable-th" @click="toggleColumnSort('report')">
              <div class="lead-cell-wrap">
                
                <span class="th-sort-btn">
                  <span>Report</span>
                  <ArrowUp v-if="sortKey === 'report' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'report' && sortOrder === 'desc'" :size="16" class="sort-icon" />
                </span>
              </div>
            </th>
            <th v-if="isColVisible('window')" class="sortable-th" @click="toggleColumnSort('window')">
              <span class="th-sort-btn">
                <span>Window</span>
                <ArrowUp v-if="sortKey === 'window' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'window' && sortOrder === 'desc'" :size="16" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('bucket')">Bucket</th>
            <th v-if="isColVisible('scope')">Scope</th>
            <th v-if="isColVisible('sender')">Sender</th>
            <th v-if="isColVisible('compiled')">Compiled</th>
            <th v-if="isColVisible('status')" class="sortable-th" @click="toggleColumnSort('status')">
              <span class="th-sort-btn">
                <span>Status</span>
                <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('committee')">Committee</th>
            <th v-if="isColVisible('template')">Template</th>
            <th v-if="isColVisible('submitted_at')" class="sortable-th" @click="toggleColumnSort('submitted_at')">
              <span class="th-sort-btn">
                <span>Submitted</span>
                <ArrowUp v-if="sortKey === 'submitted_at' && sortOrder === 'asc'" :size="16" class="sort-icon" />
                <ArrowDown v-else-if="sortKey === 'submitted_at' && sortOrder === 'desc'" :size="16" class="sort-icon" />
              </span>
            </th>
            <th v-if="isColVisible('state')">State</th>
            <th class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, _rowIdx) in paginatedReports"
            :key="row.id"
            class="clickable-row"
            :class="{ 'row-selected': selectedRowIds.includes(row.id) }"
            @click="openDetail(row)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox
                    size="sm"
                    :modelValue="selectedRowIds.includes(row.id)"
                    @update:modelValue="(c) => toggleRowSelection(row.id, Boolean(c))"
                  />
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('report')" class="td-lead">
              <div class="lead-cell-wrap">
                
                <div class="lead-text-stack">
                  <span class="cell-primary tabular-nums">{{ row.code }}</span>
                  <span class="cell-subtext">
                    {{ resolveReportDisplayMeta(row).scorecardName }} · {{ resolveReportDisplayMeta(row).subjectName }}
                  </span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('window')">
              <span class="tabular-nums">{{ formatDisplayDateRange(row.period_from, row.period_to) }}</span>
            </td>
            <td v-if="isColVisible('bucket')">
              <BaseBadge :color="getReportBucketColor(row.bucket)" size="sm">
                {{ getReportBucketLabel(row.bucket) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('scope')">
              <BaseBadge :color="getReportScopeColor(resolveReportScope(row))" size="sm">
                {{ getReportScopeLabel(resolveReportScope(row)) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('sender')">
              <span>{{ resolveReportDisplayMeta(row).senderName }}</span>
            </td>
            <td v-if="isColVisible('compiled')">
              <span class="tabular-nums">{{ getCompiledSummary(row) }}</span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                clickable
                :color="getReportStateColor(row.report_state)"
                size="sm"
                title="Click to change report status"
                @click="handleOpenReportStatusTransition(row)"
              >
                {{ getReportStateLabel(row.report_state) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('committee')">
              <span>{{ getCommitteeName(row.committee_id) }}</span>
            </td>
            <td v-if="isColVisible('template')">
              <span>{{ getReportTemplateById(row.performance_form_template_id)?.name || '—' }}</span>
            </td>
            <td v-if="isColVisible('submitted_at')">
              <span class="tabular-nums">
                {{ row.submitted_at ? formatDisplayDate(row.submitted_at) : '—' }}
              </span>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                clickable
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                title="Click to change record state"
                @click="handleOpenReportStateTransition(row)"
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

          <tr v-if="paginatedReports.length === 0">
            <td :colspan="columns.filter((c) => c.visible).length + 2" class="empty-table-cell">
              No progress reports match the active search or filters.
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

.tabular-nums {
  font-variant-numeric: tabular-nums;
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
</style>
