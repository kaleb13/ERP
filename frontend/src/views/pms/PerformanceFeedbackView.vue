<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  MessageSquare,
  ThumbsUp,
  Lightbulb,
  MailOpen,
  MoreVertical,
  Eye,
  CheckCheck,
  Power,
  Trash2,
  Lock
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import AppDataTable, { type ColumnDef } from '../../components/common/tables/AppDataTable.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { formatDisplayDate } from '../../utils/dateFormat';
import {
  performanceFeedbackStore,
  performanceFeedbackRecipientsStore,
  performancePeriodsStore,
  feedbackTypeOptions,
  feedbackAudienceOptions,
  feedbackVisibilityOptions,
  feedbackReadStatusOptions,
  formatFeedbackTypeLabel,
  getFeedbackTypeBadgeColor,
  formatAudienceLabel,
  getAudienceBadgeColor,
  resolveAudienceTargetLabel,
  getFeedbackRecipients,
  getFeedbackReadSummary,
  getObjectiveRefById,
  getPeriodLabelById,
  getEntityLabelById,
  type PerformanceFeedbackRecord,
  type FeedbackType,
  type FeedbackAudienceType,
  type FeedbackReadStatus
} from './performanceFeedbackData';
import { getEmployeeRefById, getOrgUnitRefById } from './scorecardData';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();
const { openStateModal } = useStatusTransitionModal();

const handleOpenFeedbackStateTransition = (row: PerformanceFeedbackRecord) => {
  openStateModal({
    entityType: 'Performance Feedback',
    entityName: row.subject || `Feedback #${row.id}`,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `Feedback record is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
};

const searchQuery = ref('');
const periodFilter = ref<number | ''>('');
const typeFilter = ref<FeedbackType | ''>('');
const audienceFilter = ref<FeedbackAudienceType | ''>('');
const visibilityFilter = ref<'public' | 'private' | ''>('');
const readStatusFilter = ref<FeedbackReadStatus | ''>('');
const stateFilter = ref<'active' | 'inactive' | ''>('');

const sortKey = ref('occurred_at');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);
const inspectedId = ref<number | null>(null);

const columns = ref<ColumnDef[]>([
  { key: 'subject', label: 'Feedback', visible: true, sortable: true, hideable: false },
  { key: 'feedback_type', label: 'Type', visible: true, sortable: true },
  { key: 'from_employee', label: 'Sender', visible: true, sortable: true },
  { key: 'audience', label: 'Audience', visible: true, sortable: true },
  { key: 'target', label: 'Target', visible: true, sortable: true },
  { key: 'period', label: 'Period', visible: true, sortable: true },
  { key: 'visibility', label: 'Visibility', visible: true, sortable: true },
  { key: 'read_status', label: 'Receipts', visible: true, sortable: false },
  { key: 'occurred_at', label: 'Date', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

function handleToggleColumn(colKey: string) {
  const col = columns.value.find((c) => c.key === colKey);
  if (col && col.hideable !== false) {
    col.visible = col.visible === false;
  }
}

const sortOptions = [
  { key: 'occurred_at', label: 'Date' },
  { key: 'subject', label: 'Feedback' },
  { key: 'feedback_type', label: 'Type' },
  { key: 'from_employee', label: 'Sender' },
  { key: 'audience', label: 'Audience' }
];

const periodOptions = computed(() =>
  performancePeriodsStore.value.map((p) => ({
    value: p.id,
    label: p.name
  }))
);

const stateOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

const visibleColumnKeys = computed(() =>
  new Set(columns.value.filter((c) => c.visible).map((c) => c.key))
);

const activeFilterCount = computed(() => {
  let count = 0;
  if (periodFilter.value !== '') count += 1;
  if (typeFilter.value !== '') count += 1;
  if (audienceFilter.value !== '') count += 1;
  if (visibilityFilter.value !== '') count += 1;
  if (readStatusFilter.value !== '') count += 1;
  if (stateFilter.value !== '') count += 1;
  return count;
});

function resetFilters() {
  searchQuery.value = '';
  periodFilter.value = '';
  typeFilter.value = '';
  audienceFilter.value = '';
  visibilityFilter.value = '';
  readStatusFilter.value = '';
  stateFilter.value = '';
  currentPage.value = 1;
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function sanitizeMessageHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/on\w+="[^"]*"/gi, '')
    .replace(/on\w+='[^']*'/gi, '');
}

const totalCount = computed(() => performanceFeedbackStore.value.length);
const praiseCount = computed(
  () => performanceFeedbackStore.value.filter((r) => r.feedback_type === 'praise').length
);
const coachingCount = computed(
  () => performanceFeedbackStore.value.filter((r) => r.feedback_type === 'coaching').length
);
const unreadReceiptCount = computed(
  () => performanceFeedbackRecipientsStore.value.filter((r) => r.read_at === null && r.state === 'active').length
);

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = performanceFeedbackStore.value.filter((row) => {
    if (periodFilter.value !== '' && row.performance_period_id !== periodFilter.value) return false;
    if (typeFilter.value !== '' && row.feedback_type !== typeFilter.value) return false;
    if (audienceFilter.value !== '' && row.audience !== audienceFilter.value) return false;
    if (visibilityFilter.value === 'private' && !row.is_private) return false;
    if (visibilityFilter.value === 'public' && row.is_private) return false;
    if (readStatusFilter.value !== '' && getFeedbackReadSummary(row.id).status !== readStatusFilter.value) {
      return false;
    }
    if (stateFilter.value !== '' && row.state !== stateFilter.value) return false;

    if (q) {
      const sender = getEmployeeRefById(row.from_employee_id)?.name ?? '';
      const target = resolveAudienceTargetLabel(row);
      const period = getPeriodLabelById(row.performance_period_id);
      const haystack = [
        row.subject ?? '',
        stripHtml(row.message),
        sender,
        target,
        period,
        formatFeedbackTypeLabel(row.feedback_type),
        formatAudienceLabel(row.audience)
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...list].sort((a, b) => {
    const dir = sortOrder.value === 'asc' ? 1 : -1;
    let va = '';
    let vb = '';
    switch (sortKey.value) {
      case 'subject':
        va = a.subject || formatFeedbackTypeLabel(a.feedback_type);
        vb = b.subject || formatFeedbackTypeLabel(b.feedback_type);
        break;
      case 'feedback_type':
        va = a.feedback_type;
        vb = b.feedback_type;
        break;
      case 'from_employee':
        va = getEmployeeRefById(a.from_employee_id)?.name ?? '';
        vb = getEmployeeRefById(b.from_employee_id)?.name ?? '';
        break;
      case 'audience':
        va = a.audience;
        vb = b.audience;
        break;
      case 'target':
        va = resolveAudienceTargetLabel(a);
        vb = resolveAudienceTargetLabel(b);
        break;
      case 'period':
        va = getPeriodLabelById(a.performance_period_id);
        vb = getPeriodLabelById(b.performance_period_id);
        break;
      case 'visibility':
        va = a.is_private ? 'Private' : 'Shared';
        vb = b.is_private ? 'Private' : 'Shared';
        break;
      case 'state':
        va = a.state;
        vb = b.state;
        break;
      default:
        va = a.occurred_at;
        vb = b.occurred_at;
    }
    return va.localeCompare(vb) * dir;
  });

  return sorted;
});

const paginatedRows = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredRows.value.slice(start, start + perPage.value);
});

const allPageSelected = computed({
  get() {
    const rows = paginatedRows.value;
    return rows.length > 0 && rows.every((r) => selectedRowIds.value.includes(r.id));
  },
  set(checked: boolean) {
    const pageIds = paginatedRows.value.map((r) => r.id);
    if (checked) {
      const merged = new Set([...selectedRowIds.value, ...pageIds]);
      selectedRowIds.value = [...merged];
    } else {
      selectedRowIds.value = selectedRowIds.value.filter((id) => !pageIds.includes(id));
    }
  }
});

const somePageSelected = computed(() => {
  const rows = paginatedRows.value;
  const count = rows.filter((r) => selectedRowIds.value.includes(r.id)).length;
  return count > 0 && count < rows.length;
});

function toggleRowSelection(id: number, checked: boolean) {
  if (checked) {
    if (!selectedRowIds.value.includes(id)) selectedRowIds.value = [...selectedRowIds.value, id];
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((x) => x !== id);
  }
}

const inspectedFeedback = computed(() =>
  inspectedId.value === null
    ? null
    : performanceFeedbackStore.value.find((r) => r.id === inspectedId.value) ?? null
);

const inspectedRecipients = computed(() =>
  inspectedFeedback.value ? getFeedbackRecipients(inspectedFeedback.value.id) : []
);

const inspectedReadSummary = computed(() =>
  inspectedFeedback.value ? getFeedbackReadSummary(inspectedFeedback.value.id) : null
);

const inspectedObjective = computed(() =>
  inspectedFeedback.value ? getObjectiveRefById(inspectedFeedback.value.scorecard_objective_id) : undefined
);

function openDrawer(row: PerformanceFeedbackRecord) {
  inspectedId.value = row.id;
}

function closeDrawer() {
  inspectedId.value = null;
}

function nowTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

function markRecipientRead(recipientId: number) {
  const rec = performanceFeedbackRecipientsStore.value.find((r) => r.id === recipientId);
  if (!rec || rec.read_at) return;
  rec.read_at = nowTimestamp();
  const emp = getEmployeeRefById(rec.employee_id);
  toast.success(`Marked read for ${emp?.name ?? 'recipient'}.`);
}

function markAllRead(feedbackId: number) {
  const ts = nowTimestamp();
  let updated = 0;
  for (const r of performanceFeedbackRecipientsStore.value) {
    if (r.performance_feedback_id === feedbackId && r.read_at === null) {
      r.read_at = ts;
      updated += 1;
    }
  }
  if (updated > 0) {
    toast.success(`Marked ${updated} recipient receipt${updated === 1 ? '' : 's'} as read.`);
  }
}

async function toggleFeedbackState(row: PerformanceFeedbackRecord) {
  const title = row.subject || formatFeedbackTypeLabel(row.feedback_type);
  if (row.state === 'active') {
    const ok = await confirmDeactivate({ entityType: 'Performance Feedback', entityName: title });
    if (!ok) return;
    row.state = 'inactive';
    toast.info(`Deactivated "${title}".`);
  } else {
    const ok = await confirmActivate({ entityType: 'Performance Feedback', entityName: title });
    if (!ok) return;
    row.state = 'active';
    toast.success(`Activated "${title}".`);
  }
}

async function deleteFeedback(row: PerformanceFeedbackRecord) {
  const title = row.subject || formatFeedbackTypeLabel(row.feedback_type);
  const ok = await confirmDelete({ entityType: 'Performance Feedback', entityName: title });
  if (!ok) return;
  performanceFeedbackStore.value = performanceFeedbackStore.value.filter((r) => r.id !== row.id);
  performanceFeedbackRecipientsStore.value = performanceFeedbackRecipientsStore.value.filter(
    (rec) => rec.performance_feedback_id !== row.id
  );
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  if (inspectedId.value === row.id) inspectedId.value = null;
  toast.success(`Deleted "${title}".`);
}

async function handleBulkDelete() {
  if (selectedRowIds.value.length === 0) return;
  const count = selectedRowIds.value.length;
  const ok = await confirmDelete({ entityType: 'Performance Feedback', count });
  if (!ok) return;
  const delSet = new Set(selectedRowIds.value);
  performanceFeedbackStore.value = performanceFeedbackStore.value.filter((r) => !delSet.has(r.id));
  performanceFeedbackRecipientsStore.value = performanceFeedbackRecipientsStore.value.filter(
    (rec) => !delSet.has(rec.performance_feedback_id)
  );
  if (inspectedId.value !== null && delSet.has(inspectedId.value)) inspectedId.value = null;
  selectedRowIds.value = [];
  toast.success(`Deleted ${count} feedback record${count === 1 ? '' : 's'}.`);
}

function getRowMenuActions(row: PerformanceFeedbackRecord): DropdownMenuItem[] {
  const summary = getFeedbackReadSummary(row.id);
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => openDrawer(row)
    }
  ];
  if (summary.unread > 0) {
    items.push({
      key: 'mark-read',
      label: 'Mark All Read',
      icon: CheckCheck,
      onClick: () => markAllRead(row.id)
    });
  }
  items.push(
    { key: 'div-state', divider: true },
    {
      key: 'toggle-state',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: Power,
      onClick: () => toggleFeedbackState(row)
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      onClick: () => deleteFeedback(row)
    }
  );
  return items;
}
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="[{ label: 'Performance Feedback' }]" :noMargin="true" />

    <div class="metrics-grid">
      <MetricCard
        label="Total Feedback"
        :value="totalCount"
        subtext="Active & archived notes"
        :icon="MessageSquare"
        :show-menu="false"
      />
      <MetricCard
        label="Praise"
        :value="praiseCount"
        subtext="Recognition records"
        :icon="ThumbsUp"
        :show-menu="false"
      />
      <MetricCard
        label="Coaching"
        :value="coachingCount"
        subtext="Guidance & follow-ups"
        :icon="Lightbulb"
        :show-menu="false"
      />
      <MetricCard
        label="Unread Receipts"
        :value="unreadReceiptCount"
        subtext="Pending acknowledgments"
        :icon="MailOpen"
        :show-menu="false"
      />
    </div>

    <AppDataTable
      title="Performance Feedback"
      subtitle="Continuous recognition, coaching notes, corrective guidance, and recipient read tracking."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search feedback..."
      :columns="columns"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :totalEntries="filteredRows.length"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      cellDensity="compact"
      headerColor="gray"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton
          variant="primary"
          size="md"
          @click="router.push('/pms/feedback/create')"
        >
          <template #icon-left><Plus :size="15" /></template>
          Create Feedback
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="periodFilter"
            label="Period"
            placeholder="Select Period"
            :options="[{ value: '', label: 'All Periods' }, ...periodOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="typeFilter"
            label="Type"
            placeholder="Select Type"
            :options="[{ value: '', label: 'All Types' }, ...feedbackTypeOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="audienceFilter"
            label="Audience"
            placeholder="Select Audience"
            :options="[{ value: '', label: 'All Audiences' }, ...feedbackAudienceOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="visibilityFilter"
            label="Visibility"
            placeholder="Select Visibility"
            :options="[{ value: '', label: 'All Visibilities' }, ...feedbackVisibilityOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="readStatusFilter"
            label="Status"
            placeholder="Select Status"
            :options="[{ value: '', label: 'All Statuses' }, ...feedbackReadStatusOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="stateFilter"
            label="State"
            placeholder="Select State"
            :options="[{ value: '', label: 'All States' }, ...stateOptions]"
            :clearable="true"
            :teleport="true"
          />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="outline" size="md" @click="resetFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <div class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox size="sm"
                  v-model="allPageSelected"
                  :indeterminate="somePageSelected"
                  aria-label="Select all feedback rows on page"
                  @click.stop
                />
              </th>
              <th class="th-row-num">#</th>
              <th v-if="visibleColumnKeys.has('subject')" class="th-lead">Feedback</th>
              <th v-if="visibleColumnKeys.has('feedback_type')">Type</th>
              <th v-if="visibleColumnKeys.has('from_employee')">Sender</th>
              <th v-if="visibleColumnKeys.has('audience')">Audience</th>
              <th v-if="visibleColumnKeys.has('target')">Target</th>
              <th v-if="visibleColumnKeys.has('period')">Period</th>
              <th v-if="visibleColumnKeys.has('visibility')">Visibility</th>
              <th v-if="visibleColumnKeys.has('read_status')">Receipts</th>
              <th v-if="visibleColumnKeys.has('occurred_at')">Date</th>
              <th v-if="visibleColumnKeys.has('state')">State</th>
              <th v-if="visibleColumnKeys.has('actions')" class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="paginatedRows.length === 0">
              <td :colspan="columns.filter((c) => c.visible !== false).length + 2" class="empty-cell">
                No performance feedback matches the active filters.
              </td>
            </tr>
            <tr
              v-for="(row, rowIdx) in paginatedRows"
              :key="row.id"
              class="clickable-row"
              :class="{ 'row-selected': selectedRowIds.includes(row.id) }"
              @click="openDrawer(row)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox size="sm"
                  :model-value="selectedRowIds.includes(row.id)"
                  :aria-label="`Select feedback ${row.id}`"
                  @update:model-value="(val) => toggleRowSelection(row.id, Boolean(val))"
                />
              </td>
              <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + rowIdx + 1 }}</td>
              <td v-if="visibleColumnKeys.has('subject')" class="td-lead cell-identity">
                <div class="lead-text-stack">
                  <div class="cell-primary">{{ row.subject || formatFeedbackTypeLabel(row.feedback_type) }}</div>
                  <div class="cell-sub">{{ stripHtml(row.message) }}</div>
                </div>
              </td>
              <td v-if="visibleColumnKeys.has('feedback_type')">
                <BaseBadge
                  :color="getFeedbackTypeBadgeColor(row.feedback_type)"
                  size="sm"
                  rounded="pill"
                >
                  {{ formatFeedbackTypeLabel(row.feedback_type) }}
                </BaseBadge>
              </td>
              <td v-if="visibleColumnKeys.has('from_employee')">
                {{ getEmployeeRefById(row.from_employee_id)?.name ?? `Employee #${row.from_employee_id}` }}
              </td>
              <td v-if="visibleColumnKeys.has('audience')">
                <BaseBadge
                  :color="getAudienceBadgeColor(row.audience)"
                  size="sm"
                  rounded="pill"
                >
                  {{ formatAudienceLabel(row.audience) }}
                </BaseBadge>
              </td>
              <td v-if="visibleColumnKeys.has('target')">
                {{ resolveAudienceTargetLabel(row) }}
              </td>
              <td v-if="visibleColumnKeys.has('period')">
                {{ getPeriodLabelById(row.performance_period_id) }}
              </td>
              <td v-if="visibleColumnKeys.has('visibility')">
                <BaseBadge
                  :color="row.is_private ? 'purple' : 'blue'"
                  size="sm"
                  rounded="pill"
                >
                  {{ row.is_private ? 'Private' : 'Shared' }}
                </BaseBadge>
              </td>
              <td v-if="visibleColumnKeys.has('read_status')">
                <BaseBadge
                  :color="getFeedbackReadSummary(row.id).color"
                  size="sm"
                  rounded="pill"
                >
                  {{ getFeedbackReadSummary(row.id).label }}
                </BaseBadge>
              </td>
              <td v-if="visibleColumnKeys.has('occurred_at')">
                {{ formatDisplayDate(row.occurred_at) }}
              </td>
              <td v-if="visibleColumnKeys.has('state')">
                <BaseBadge
                  clickable
                  :color="row.state === 'active' ? 'success' : 'gray'"
                  size="sm"
                  rounded="pill"
                  title="Click to change record state"
                  @click="handleOpenFeedbackStateTransition(row)"
                >
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td v-if="visibleColumnKeys.has('actions')" class="td-actions" @click.stop>
                <BaseDropdownMenu :items="getRowMenuActions(row)" align="right" minWidth="180px">
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      aria-label="Feedback actions"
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
      </div>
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

    <BaseDrawer
      :show="Boolean(inspectedFeedback)"
      position="right"
      width="680px"
      :title="inspectedFeedback ? (inspectedFeedback.subject || formatFeedbackTypeLabel(inspectedFeedback.feedback_type)) : ''"
      @close="closeDrawer"
    >
      <template v-if="inspectedFeedback" #badge>
        <BaseBadge
          :color="getFeedbackTypeBadgeColor(inspectedFeedback.feedback_type)"
          size="sm"
          rounded="pill"
        >
          {{ formatFeedbackTypeLabel(inspectedFeedback.feedback_type) }}
        </BaseBadge>
      </template>

      <div v-if="inspectedFeedback" class="drawer-stack">
        <BaseAlert
          v-if="inspectedFeedback.is_private"
          type="subtle"
          status="warning"
          title="Private Feedback"
          description="Restricted to the sender, named recipients, and HR administrators."
        >
          <template #icon>
            <Lock :size="16" />
          </template>
        </BaseAlert>

        <section class="drawer-section">
          <div class="section-header-row">
            <h3 class="section-heading">Message</h3>
            <span class="meta-date">{{ formatDisplayDate(inspectedFeedback.occurred_at) }}</span>
          </div>
          <div
            class="message-body"
            v-html="sanitizeMessageHtml(inspectedFeedback.message)"
          ></div>

          <div v-if="inspectedObjective" class="objective-link-row">
            <span class="objective-label">Linked Objective:</span>
            <router-link
              :to="`/pms/scorecards/${inspectedObjective.scorecard_id}`"
              class="objective-link"
              @click="closeDrawer"
            >
              {{ inspectedObjective.name }}
            </router-link>
          </div>
        </section>

        <section class="drawer-section drawer-section-table">
          <div class="section-header-row section-header-padded">
            <div class="section-title-group">
              <h3 class="section-heading">Recipients</h3>
              <BaseBadge
                v-if="inspectedReadSummary"
                :color="inspectedReadSummary.color"
                size="sm"
                rounded="pill"
              >
                {{ inspectedReadSummary.label }}
              </BaseBadge>
            </div>
            <AppButton
              v-if="inspectedReadSummary && inspectedReadSummary.unread > 0"
              variant="secondary-gray"
              size="md"
              :icon="CheckCheck"
              @click="markAllRead(inspectedFeedback.id)"
            >
              Mark All Read
            </AppButton>
          </div>

          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Organization Unit</th>
                  <th>Read Status</th>
                  <th class="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="inspectedRecipients.length === 0">
                  <td colspan="4" class="empty-cell">No recipient receipts recorded.</td>
                </tr>
                <tr v-for="rec in inspectedRecipients" :key="rec.id">
                  <td>
                    {{ getEmployeeRefById(rec.employee_id)?.name ?? `Employee #${rec.employee_id}` }}
                  </td>
                  <td>
                    {{
                      getOrgUnitRefById(getEmployeeRefById(rec.employee_id)?.organization_unit_id)?.name ?? '—'
                    }}
                  </td>
                  <td>
                    <BaseBadge
                      :color="rec.read_at ? 'success' : 'warning'"
                      size="sm"
                      rounded="pill"
                    >
                      {{ rec.read_at ? `Read ${formatDisplayDate(rec.read_at.slice(0, 10))}` : 'Unread' }}
                    </BaseBadge>
                  </td>
                  <td class="td-actions">
                    <AppButton
                      v-if="!rec.read_at"
                      variant="secondary-gray"
                      size="md"
                      @click="markRecipientRead(rec.id)"
                    >
                      Mark Read
                    </AppButton>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <BaseCollapsible title="Details" :default-open="false" radius="md">
          <div class="details-grid">
            <div class="detail-item">
              <span class="detail-label">Entity</span>
              <span class="detail-value">{{ getEntityLabelById(inspectedFeedback.entity_id) }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Period</span>
              <span class="detail-value">{{ getPeriodLabelById(inspectedFeedback.performance_period_id) }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Sender</span>
              <span class="detail-value">
                {{ getEmployeeRefById(inspectedFeedback.from_employee_id)?.name ?? '—' }}
              </span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Audience</span>
              <span class="detail-value">{{ formatAudienceLabel(inspectedFeedback.audience) }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Target</span>
              <span class="detail-value">{{ resolveAudienceTargetLabel(inspectedFeedback) }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Visibility</span>
              <span class="detail-value">{{ inspectedFeedback.is_private ? 'Private' : 'Shared' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Date</span>
              <span class="detail-value">{{ formatDisplayDate(inspectedFeedback.occurred_at) }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">State</span>
              <span class="detail-value">{{ inspectedFeedback.state === 'active' ? 'Active' : 'Inactive' }}</span>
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
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 1100px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid {
    grid-template-columns: 1fr;
  }
}

.filter-panel-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.filter-panel-footer {
  display: flex;
  justify-content: flex-end;
  padding-top: 10px;
}

.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-family: var(--qmt-font-family-sans);
}

.erp-table th {
  height: 36px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-primary, #fafafa);
  white-space: nowrap;
  letter-spacing: 0;
}

.erp-table td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
  letter-spacing: 0;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.clickable-row:hover td {
  background: var(--alias-color-background-primary, #fafafa);
}

.th-lead,
.td-lead {
  padding-left: 24px;
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.lead-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.th-actions,
.td-actions {
  width: 80px;
  text-align: center;
  padding-right: 24px;
  white-space: nowrap;
}

.cell-identity {
  max-width: 300px;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cell-sub {
  margin-top: 2px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.empty-cell {
  text-align: left;
  padding: 32px 24px;
  color: var(--alias-color-text-tertiary, #737373) !important;
  font-size: var(--qmt-font-size-sm, 13px);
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
}

.btn-action-dots:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.drawer-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.drawer-section {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 16px;
}

.drawer-section-table {
  padding: 16px 0 0;
  overflow: hidden;
}

.section-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.section-header-padded {
  padding: 0 16px;
}

.section-title-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.section-heading {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  letter-spacing: 0;
}

.meta-date {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.message-body {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.55;
  color: var(--alias-color-text-secondary, #404040);
}

.message-body :deep(p) {
  margin: 0 0 8px;
}

.message-body :deep(p:last-child) {
  margin-bottom: 0;
}

.objective-link-row {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--qmt-font-size-sm, 13px);
}

.objective-label {
  color: var(--alias-color-text-tertiary, #737373);
}

.objective-link {
  color: var(--alias-color-text-brand, #0b529c);
  font-weight: 500;
  text-decoration: none;
}

.objective-link:hover {
  text-decoration: underline;
}

.details-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}
</style>
