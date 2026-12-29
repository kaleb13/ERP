<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { MoreVertical, Lock, Unlock, ShieldAlert, Printer, Filter, Copy, Check } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import {
  procurementPeriodLocksStore,
  reopenRequestDocumentOptions,
  lockTypeBadgeColor,
  lockStatusBadgeColor,
  formatPeriodEnum,
  resolveAffectedDocumentNames,
  transitionPeriodLockStatus,
  type PeriodLockStatus,
  type ProcurementPeriodLockLogRecord
} from './periodControlData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const lockId = computed(() => Number(route.params.id));
const lock = computed(
  () => procurementPeriodLocksStore.value.find((l) => l.id === lockId.value) || null
);

watch(lockId, () => {
  transitionModal.open = false;
});

onMounted(() => {
  if (route.query.print === '1' && lock.value) {
    setTimeout(() => window.print(), 250);
  }
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Procurement Period Locks', to: '/procurement/period-locks' },
  { label: lock.value ? lock.value.document_type_label : 'Period Lock' }
]);

const isActiveRecord = computed(() => Boolean(lock.value && lock.value.state === 'active'));

// Operational lifecycle CTA on breadcrumb bar (Re-Lock Now lives inside the active warning BaseAlert banner)
const primaryNextAction = computed<{
  label: string;
  icon: typeof Lock;
  onClick: () => void;
} | null>(() => {
  if (!isActiveRecord.value || !lock.value) return null;
  if (lock.value.status === 'open' || lock.value.status === 'closing') {
    return {
      label: 'Lock Period',
      icon: Lock,
      onClick: () => openTransitionModal('locked')
    };
  }
  if (lock.value.status === 'locked') {
    return {
      label: 'Temporarily Reopen',
      icon: Unlock,
      onClick: () => openTransitionModal('temporarily_reopened')
    };
  }
  return null;
});

// Secondary lifecycle & print actions only (zero floating CRUD Edit buttons on detail pages)
const moreMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!lock.value) return [];
  const items: DropdownMenuItem[] = [];
  if (isActiveRecord.value && lock.value.status === 'locked') {
    items.push({
      key: 'perm-close',
      label: 'Permanently Close',
      icon: ShieldAlert,
      destructive: true,
      onClick: () => openTransitionModal('permanently_closed')
    });
  }
  items.push({
    key: 'print',
    label: 'Print Period Lock',
    icon: Printer,
    onClick: () => window.print()
  });
  return items;
});

const getEntryAffectedDocs = (entry: ProcurementPeriodLockLogRecord): string[] => {
  if (!lock.value) return [];
  return resolveAffectedDocumentNames(
    lock.value.document_type_id,
    entry.affected_document_count,
    entry.affected_documents
  );
};

const formatAffectedDocs = (docs: string[]): string => {
  if (docs.length === 0) return 'None';
  if (docs.length <= 2) return docs.join(', ');
  return `${docs.slice(0, 2).join(', ')} +${docs.length - 2}`;
};

const openDocsPreview = computed(() => {
  if (!lock.value) return '0';
  const docs = resolveAffectedDocumentNames(
    lock.value.document_type_id,
    lock.value.open_documents_count,
    lock.value.affected_documents
  );
  if (docs.length === 0) return '0 open documents';
  return `${lock.value.open_documents_count} (${formatAffectedDocs(docs)})`;
});

// ─── Shared Status Transition Modal ──────────────────────────────────────────
const transitionModal = reactive<{
  open: boolean;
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
  toStatus: 'locked',
  title: 'Lock Period',
  saveLabel: 'Submit',
  reason: '',
  reopenExpiresAt: '',
  reopenDocumentId: '',
  error: '',
  fieldErrors: { reason: '', reopenExpiresAt: '' }
});

function openTransitionModal(toStatus: PeriodLockStatus) {
  transitionModal.toStatus = toStatus;
  transitionModal.reason = '';
  transitionModal.reopenExpiresAt = '';
  transitionModal.reopenDocumentId = '';
  transitionModal.error = '';
  transitionModal.fieldErrors = { reason: '', reopenExpiresAt: '' };

  if (toStatus === 'locked') {
    transitionModal.title =
      lock.value?.status === 'temporarily_reopened'
        ? 'Re-Lock Period Now'
        : 'Lock Procurement Period';
    transitionModal.saveLabel = 'Submit';
  } else if (toStatus === 'temporarily_reopened') {
    transitionModal.title = 'Temporarily Reopen Period';
    transitionModal.saveLabel = 'Submit';
  } else if (toStatus === 'permanently_closed') {
    transitionModal.title = 'Permanently Close Period';
    transitionModal.saveLabel = 'Submit';
  }
  transitionModal.open = true;
}

function submitTransition() {
  if (!lock.value) return;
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
    lockId: lock.value.id,
    toStatus: transitionModal.toStatus,
    reason: transitionModal.reason,
    reopenExpiresAt: transitionModal.reopenExpiresAt || null,
    reopenDocumentId: transitionModal.reopenDocumentId
      ? Number(transitionModal.reopenDocumentId)
      : null
  });
  if (res.ok) {
    toast.success(res.message);
    transitionModal.open = false;
  } else {
    transitionModal.error = res.message;
  }
}

// ─── Canonical Activity Log (Figma 10679:31692) ─────────────────────────────
const activityFilter = ref<'all' | 'locked' | 'reopened' | 'closed'>('all');

const activityFilterItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'all',
    label: 'All Activity',
    icon: activityFilter.value === 'all' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'all';
    }
  },
  {
    key: 'locked',
    label: 'Lock Events',
    icon: activityFilter.value === 'locked' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'locked';
    }
  },
  {
    key: 'reopened',
    label: 'Reopen Events',
    icon: activityFilter.value === 'reopened' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'reopened';
    }
  },
  {
    key: 'closed',
    label: 'Permanent Closures',
    icon: activityFilter.value === 'closed' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'closed';
    }
  }
]);

const activityMoreItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'copy-log',
    label: 'Copy Activity Log',
    icon: Copy,
    onClick: () => {
      const summary = filteredActivityEntries.value
        .map((e) => `${e.text} — ${formatDisplayDate(e.date)}`)
        .join('\n');
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(summary).catch(() => {});
      }
      toast.info('Activity log copied to clipboard.');
    }
  }
]);

interface ActivityTimelineEntry {
  id: string;
  category: 'locked' | 'reopened' | 'closed';
  text: string;
  date: string;
}

const activityEntries = computed<ActivityTimelineEntry[]>(() => {
  if (!lock.value) return [];
  const list: ActivityTimelineEntry[] = lock.value.logs.map((entry) => {
    const cat: 'locked' | 'reopened' | 'closed' =
      entry.to_status === 'temporarily_reopened'
        ? 'reopened'
        : entry.to_status === 'permanently_closed'
          ? 'closed'
          : 'locked';
    const fromLabel = entry.from_status ? formatPeriodEnum(entry.from_status) : 'New';
    const toLabel = formatPeriodEnum(entry.to_status);
    return {
      id: `log-${entry.id}`,
      category: cat,
      text: `${entry.changed_by} transitioned period from ${fromLabel} to ${toLabel} (${entry.reason}).`,
      date: entry.changed_at
    };
  });
  return list;
});

const filteredActivityEntries = computed(() => {
  if (activityFilter.value === 'all') return activityEntries.value;
  return activityEntries.value.filter((e) => e.category === activityFilter.value);
});
</script>

<template>
  <div v-if="lock" class="detail-page">
    <!-- Transparent Top Breadcrumb Bar with Sealed Single Status Badge -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="lockStatusBadgeColor(lock.status)" size="sm">
            {{ formatPeriodEnum(lock.status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div class="top-actions">
        <BaseDropdownMenu :items="moreMenuItems" align="right" minWidth="200px">
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="md" aria-label="More actions" @click="toggle">
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
        <AppButton
          v-if="primaryNextAction"
          variant="primary"
          size="md"
          @click="primaryNextAction.onClick"
        >
          <template #icon-left>
            <component :is="primaryNextAction.icon" :size="15" />
          </template>
          {{ primaryNextAction.label }}
        </AppButton>
      </div>
    </div>

    <!-- CARD 1: Minimalist Period Lock Summary & In-Card Contextual Alert -->
    <section class="detail-card">
      <div class="hero-block">
        <div class="hero-title-row">
          <h1 class="hero-title">{{ lock.document_type_label }}</h1>
          <BaseBadge :color="lockTypeBadgeColor(lock.lock_type)" size="sm">
            {{ lock.lock_type === 'hard' ? 'Hard Block' : 'Soft Warn' }}
          </BaseBadge>
        </div>
        <div class="hero-meta-row">
          <span>{{ lock.entity_name }}</span>
          <span>{{ lock.fiscal_year_label }}</span>
          <span>{{ lock.accounting_period_label || 'Custom Calendar Window' }}</span>
          <span v-if="lock.accounting_period_gl_status">
            GL {{ lock.accounting_period_gl_status === 'closed' ? 'Closed' : 'Open' }}
          </span>
        </div>
      </div>

      <!-- Nested Actionable Alert Banner (Re-Lock CTA placed directly in Alert #button) -->
      <BaseAlert
        v-if="lock.status === 'temporarily_reopened'"
        type="subtle"
        status="warning"
        title="Time-Boxed Reopen Active"
        :description="`This period is temporarily reopened and will automatically re-lock on ${lock.reopen_expires_at ? formatDisplayDate(lock.reopen_expires_at) : 'expiry'}.`"
      >
        <template v-if="lock.reopen_expires_at" #title-badge>
          <BaseBadge color="warning" size="sm">
            Expires {{ formatDisplayDate(lock.reopen_expires_at) }}
          </BaseBadge>
        </template>
        <template v-if="isActiveRecord" #button>
          <AppButton variant="secondary-gray" size="md" @click="openTransitionModal('locked')">
            <template #icon-left><Lock :size="14" /></template>
            Re-Lock Now
          </AppButton>
        </template>
      </BaseAlert>

      <BaseAlert
        v-else-if="lock.status === 'permanently_closed'"
        type="subtle"
        status="error"
        title="Permanently Closed Period"
        description="This period has been permanently closed in alignment with the Accounting GL close. Further posting or reopening is blocked."
      >
        <template #title-badge>
          <BaseBadge color="error" size="sm">Irreversible</BaseBadge>
        </template>
      </BaseAlert>

      <div class="kv-grid-3">
        <div class="kv-item">
          <span class="kv-label">Period Window</span>
          <span class="kv-value kv-strong">
            {{ formatDisplayDateRange(lock.period_from, lock.period_to) }}
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Enforcement Behavior</span>
          <span class="kv-value">
            {{ lock.lock_type === 'hard' ? 'Blocks document submission' : 'Warns & requires override reason' }}
          </span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Open Documents</span>
          <span class="kv-value tabular-nums">{{ openDocsPreview }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Backdated Receipts</span>
          <span class="kv-value">{{ lock.allows_backdated_receipt ? 'Allowed' : 'Blocked' }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Locked At</span>
          <span class="kv-value">{{ lock.locked_at ? formatDisplayDate(lock.locked_at) : 'Not yet locked' }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Locked By</span>
          <span class="kv-value">{{ lock.locked_by || '—' }}</span>
        </div>
      </div>
    </section>

    <!-- CARD 2: Edge-to-Edge Lock & Reopen History Table (Borderless Header) -->
    <section class="detail-card flush-table-card">
      <div class="table-card-header">
        <h2 class="section-title">Lock &amp; Reopen History</h2>
        <span class="table-count-note">
          {{ lock.logs.length }} {{ lock.logs.length === 1 ? 'transition' : 'transitions' }}
        </span>
      </div>

      <div class="table-scroll-x">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Changed At</th>
              <th>Transition</th>
              <th>Reason</th>
              <th>Affected Docs</th>
              <th>Changed By</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="lock.logs.length === 0">
              <td colspan="5" class="empty-table-cell">
                No lock or reopen transitions recorded yet.
              </td>
            </tr>
            <tr v-for="entry in lock.logs" :key="entry.id">
              <td class="td-lead cell-nowrap">
                <span class="cell-primary">{{ formatDisplayDate(entry.changed_at) }}</span>
              </td>
              <td class="cell-nowrap">
                <span class="transition-from">
                  {{ entry.from_status ? formatPeriodEnum(entry.from_status) : 'New' }} →
                </span>
                <BaseBadge :color="lockStatusBadgeColor(entry.to_status)" size="sm">
                  {{ formatPeriodEnum(entry.to_status) }}
                </BaseBadge>
              </td>
              <td>
                <div class="cell-stack">
                  <span class="cell-primary">{{ entry.reason }}</span>
                  <span v-if="entry.document_code" class="cell-sub tabular-nums">
                    {{ entry.document_code }}
                  </span>
                </div>
              </td>
              <td class="cell-nowrap">
                <span class="cell-muted tabular-nums">
                  {{ formatAffectedDocs(getEntryAffectedDocs(entry)) }}
                </span>
              </td>
              <td class="cell-nowrap">
                <span class="cell-muted">{{ entry.changed_by }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- CARD 3: Collapsed-by-Default User-Facing Lock Notice -->
    <BaseCollapsible title="User-Facing Lock Notice" :default-open="false" radius="md">
      <p class="prose-block">
        {{ lock.notes || 'No custom warning remarks configured for this period lock.' }}
      </p>
    </BaseCollapsible>

    <!-- CANONICAL TRANSPARENT-CANVAS ACTIVITY LOG (Figma 10679:31692) -->
    <section class="activity-section">
      <div class="activity-header">
        <h2 class="activity-title">Activity Log</h2>
        <div class="activity-actions">
          <BaseDropdownMenu :items="activityFilterItems" align="right" minWidth="190px">
            <template #trigger="{ toggle }">
              <AppButton
                variant="secondary-gray"
                size="md"
                :iconOnly="true"
                aria-label="Filter activity log"
                @click="toggle"
              >
                <Filter :size="16" />
              </AppButton>
            </template>
          </BaseDropdownMenu>
          <BaseDropdownMenu :items="activityMoreItems" align="right" minWidth="190px">
            <template #trigger="{ toggle }">
              <AppButton
                variant="secondary-gray"
                size="md"
                :iconOnly="true"
                aria-label="Activity log options"
                @click="toggle"
              >
                <MoreVertical :size="16" />
              </AppButton>
            </template>
          </BaseDropdownMenu>
        </div>
      </div>

      <div v-if="filteredActivityEntries.length === 0" class="activity-empty">
        No activity entries match the selected filter.
      </div>
      <div v-else class="activity-timeline">
        <div
          v-for="(entry, idx) in filteredActivityEntries"
          :key="entry.id"
          class="activity-row"
        >
          <div class="activity-track">
            <span
              class="activity-dot"
              :class="{ 'activity-dot--current': idx === 0 }"
            ></span>
            <span
              v-if="idx < filteredActivityEntries.length - 1"
              class="activity-connector"
            ></span>
          </div>
          <p class="activity-text">
            {{ entry.text }} — {{ formatDisplayDate(entry.date) }}
          </p>
        </div>
      </div>
    </section>

    <!-- Shared Transition Modal -->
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
          <FormInput :model-value="lock.document_type_label" label="Document Scope" disabled />
          <FormInput
            :model-value="formatDisplayDateRange(lock.period_from, lock.period_to)"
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

  <div v-else class="detail-page">
    <AppBreadcrumb
      :items="[{ label: 'Procurement Period Locks', to: '/procurement/period-locks' }, { label: 'Not Found' }]"
      :noMargin="true"
    />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="error"
        title="Period Lock Not Found"
        description="The requested procurement period lock does not exist or was removed."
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
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.detail-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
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
}

.table-count-note {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-block {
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

.hero-meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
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
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.kv-strong {
  font-weight: 600;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  height: 36px;
  background: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  text-align: left;
  padding: 8px 16px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table th.th-lead {
  padding-left: 24px;
}

.erp-table td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.erp-table td.td-lead {
  padding-left: 24px;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.cell-nowrap {
  white-space: nowrap;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-muted {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.transition-from {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  margin-right: 4px;
}

.empty-table-cell {
  padding: 32px 24px !important;
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
}

.prose-block {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.55;
  color: var(--alias-color-text-secondary, #404040);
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

/* Canonical Transparent-Canvas Activity Log (Figma 10679:31692) */
.activity-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 4px;
  background: transparent;
}

.activity-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.activity-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.activity-empty {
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
  gap: 14px;
}

.activity-track {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 12px;
  flex-shrink: 0;
  padding-top: 10px;
}

.activity-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.activity-dot--current {
  background: var(--alias-color-icon-secondary, #404040);
}

.activity-connector {
  width: 1px;
  flex: 1;
  min-height: 20px;
  margin-top: 8px;
  margin-bottom: 8px;
  background: var(--alias-color-border-subtle, #e5e5e5);
}

.activity-text {
  margin: 0;
  padding: 2px 0 18px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.5;
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-row:last-child .activity-text {
  padding-bottom: 0;
}

@media (max-width: 900px) {
  .kv-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
