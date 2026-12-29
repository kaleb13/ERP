<script setup lang="ts">
import FormToggle from '../../../components/common/forms/FormToggle.vue';
import { computed, reactive, ref, watch } from 'vue';
import {
  Plus,
  Send,
  PlugZap,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MoreVertical,
  Eye,
  Edit2,
  RefreshCw,
  Download,
  Check,
  X,
  ArrowUp,
  ArrowDown
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../../components/common/tables/AppDataTable.vue';
import BaseAlert from '../../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../../components/common/ui/BaseBadge.vue';
import BaseDrawer from '../../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../../components/common/navigation/BaseTabs.vue';
import FormCheckbox from '../../../components/common/forms/FormCheckbox.vue';
import FormEntitySelect from '../../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../../components/common/forms/FormInput.vue';
import FormSelect from '../../../components/common/forms/FormSelect.vue';
import MetricCard from '../../../components/common/ui/MetricCard.vue';
import QuickCreateModal from '../../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../../composables/useToast';
import { useStatusTransitionModal } from '../../../composables/useStatusTransitionModal';
import { formatDisplayDate } from '../../../utils/dateFormat';
import {
  getD1EmployeeName,
  getD1EntityName,
  getD1EntityOptions,
  humanizeCode,
  nextNumericId,
  stateFilterOptions
} from './d1Shared';
import {
  integrationEndpointsStore,
  integrationMessagesStore,
  integrationTargetOptions,
  integrationDirectionOptions,
  integrationMsgStateOptions,
  integrationSourceRefOptions,
  getEndpointCode,
  getIntegrationMsgColor,
  type IntegrationDirection,
  type IntegrationEndpointRecord,
  type IntegrationMessageRecord,
  type IntegrationMsgState,
  type IntegrationTarget
} from './governanceData';

const { toast } = useToast();
const { openStateModal, openStatusModal } = useStatusTransitionModal();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Integrations' }];

const activeTab = ref<'endpoints' | 'messages'>('endpoints');
const searchQuery = ref('');
const sortKey = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);

// Filters
const epEntityFilter = ref('');
const epTargetFilter = ref('');
const epDirFilter = ref('');
const epActiveFilter = ref('');
const epStateFilter = ref('');
const msgEntityFilter = ref('');
const msgEndpointFilter = ref('');
const msgStateFilter = ref('');
const msgSourceFilter = ref('');

watch(activeTab, () => {
  searchQuery.value = '';
  currentPage.value = 1;
  sortKey.value = activeTab.value === 'endpoints' ? 'name' : 'attempt';
  sortOrder.value = activeTab.value === 'endpoints' ? 'asc' : 'desc';
});

watch(
  [searchQuery, epEntityFilter, epTargetFilter, epDirFilter, epActiveFilter, epStateFilter, msgEntityFilter, msgEndpointFilter, msgStateFilter, msgSourceFilter],
  () => {
    currentPage.value = 1;
  }
);

const endpointOptions = computed(() =>
  integrationEndpointsStore.value.map((e) => ({ value: String(e.id), label: `${e.name} (${e.code})` }))
);
const boolOptions = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' }
];

const epColumns = ref<ColumnDef[]>([
  { key: 'name', label: 'Endpoint Name', visible: true, sortable: true, hideable: false },
  { key: 'entity', label: 'Entity', visible: true, sortable: false },
  { key: 'target', label: 'Target', visible: true, sortable: true },
  { key: 'direction', label: 'Direction', visible: true, sortable: true },
  { key: 'map_v', label: 'Map Ver', visible: true, sortable: false },
  { key: 'active', label: 'Active', visible: true, sortable: false },
  { key: 'manual', label: 'Manual Export', visible: true, sortable: false },
  { key: 'tested', label: 'Last Tested', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const msgColumns = ref<ColumnDef[]>([
  { key: 'key', label: 'Message Key', visible: true, sortable: true, hideable: false },
  { key: 'endpoint', label: 'Endpoint', visible: true, sortable: false },
  { key: 'source', label: 'Source Record', visible: true, sortable: false },
  { key: 'employee', label: 'Employee', visible: true, sortable: false },
  { key: 'attempts', label: 'Attempts', visible: true, sortable: true },
  { key: 'attempt', label: 'Last Attempt', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const activeColumns = computed(() => (activeTab.value === 'endpoints' ? epColumns.value : msgColumns.value));
const isColVisible = (key: string) => activeColumns.value.find((c) => c.key === key)?.visible ?? true;
const visibleColCount = computed(() => activeColumns.value.filter((c) => c.visible).length);

const activeSortOptions = computed<SortOption[]>(() =>
  activeTab.value === 'endpoints'
    ? [
        { key: 'name', label: 'Endpoint Name' },
        { key: 'target', label: 'Target System' },
        { key: 'direction', label: 'Direction' },
        { key: 'tested', label: 'Last Tested' },
        { key: 'state', label: 'State' }
      ]
    : [
        { key: 'attempt', label: 'Last Attempt' },
        { key: 'key', label: 'Message Key' },
        { key: 'attempts', label: 'Attempts' },
        { key: 'status', label: 'Status' }
      ]
);

const activeFilterCount = computed(() =>
  activeTab.value === 'endpoints'
    ? [epEntityFilter.value, epTargetFilter.value, epDirFilter.value, epActiveFilter.value, epStateFilter.value].filter(Boolean).length
    : [msgEntityFilter.value, msgEndpointFilter.value, msgStateFilter.value, msgSourceFilter.value].filter(Boolean).length
);

const activeEndpointsCount = computed(() => integrationEndpointsStore.value.filter((e) => e.is_active).length);
const ackCount = computed(() => integrationMessagesStore.value.filter((m) => m.message_state === 'acknowledged').length);
const queuedCount = computed(() => integrationMessagesStore.value.filter((m) => m.message_state === 'queued' || m.message_state === 'retrying').length);
const failedCount = computed(() => integrationMessagesStore.value.filter((m) => m.message_state === 'failed').length);

const tabs = computed<BaseTabItem<typeof activeTab.value>[]>(() => [
  { id: 'endpoints', label: 'Endpoints', icon: PlugZap, count: integrationEndpointsStore.value.length },
  { id: 'messages', label: 'Message Queue', icon: Send, count: integrationMessagesStore.value.length }
]);

const filteredEndpoints = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return integrationEndpointsStore.value
    .filter((e) => {
      if (epEntityFilter.value && String(e.entity_id) !== epEntityFilter.value) return false;
      if (epTargetFilter.value && e.target !== epTargetFilter.value) return false;
      if (epDirFilter.value && e.direction !== epDirFilter.value) return false;
      if (epActiveFilter.value === 'yes' && !e.is_active) return false;
      if (epActiveFilter.value === 'no' && e.is_active) return false;
      if (epStateFilter.value && e.state !== epStateFilter.value) return false;
      if (q && !`${e.name} ${e.code} ${e.target} ${e.auth_reference}`.toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'target') return a.target.localeCompare(b.target) * dir;
      if (sortKey.value === 'direction') return a.direction.localeCompare(b.direction) * dir;
      if (sortKey.value === 'tested') return (a.last_tested_at || '').localeCompare(b.last_tested_at || '') * dir;
      if (sortKey.value === 'state') return a.state.localeCompare(b.state) * dir;
      return a.name.localeCompare(b.name) * dir;
    });
});

const filteredMessages = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return integrationMessagesStore.value
    .filter((m) => {
      if (msgEntityFilter.value && String(m.entity_id) !== msgEntityFilter.value) return false;
      if (msgEndpointFilter.value && String(m.performance_integration_endpoint_id) !== msgEndpointFilter.value) return false;
      if (msgStateFilter.value && m.message_state !== msgStateFilter.value) return false;
      if (msgSourceFilter.value && (m.source_ref_type || '') !== msgSourceFilter.value) return false;
      if (q && !`${m.idempotency_key} ${getEndpointCode(m.performance_integration_endpoint_id)} ${getD1EmployeeName(m.employee_id)} ${m.error_message}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'key') return a.idempotency_key.localeCompare(b.idempotency_key) * dir;
      if (sortKey.value === 'attempts') return (a.attempt_count - b.attempt_count) * dir;
      if (sortKey.value === 'status') return a.message_state.localeCompare(b.message_state) * dir;
      return (a.last_attempt_at || '').localeCompare(b.last_attempt_at || '') * dir;
    });
});

const pagedEndpoints = computed(() =>
  filteredEndpoints.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);
const pagedMessages = computed(() =>
  filteredMessages.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);

function handleSort(key: string) {
  if (sortKey.value === key) sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
}

function handleToggleColumn(key: string) {
  const col = activeColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) col.visible = !col.visible;
}

function resetFilters() {
  searchQuery.value = '';
  epEntityFilter.value = '';
  epTargetFilter.value = '';
  epDirFilter.value = '';
  epActiveFilter.value = '';
  epStateFilter.value = '';
  msgEntityFilter.value = '';
  msgEndpointFilter.value = '';
  msgStateFilter.value = '';
  msgSourceFilter.value = '';
}

function testEndpoint(row: IntegrationEndpointRecord) {
  row.last_tested_at = new Date().toISOString().slice(0, 10);
  toast.success(`Connection test succeeded for "${row.name}".`);
}

function toggleEndpointActive(row: IntegrationEndpointRecord) {
  if (!row.is_active && !row.last_tested_at) {
    toast.warning('Run a connection test before activating this endpoint.');
    return;
  }
  row.is_active = !row.is_active;
  toast.success(`"${row.name}" is now ${row.is_active ? 'Active' : 'Paused'}.`);
}

function retryMessage(row: IntegrationMessageRecord) {
  const today = new Date().toISOString().slice(0, 10);
  row.message_state = 'retrying';
  row.attempt_count += 1;
  row.last_attempt_at = today;
  row.next_attempt_at = today;
  toast.success(`Queued retry for "${row.idempotency_key}".`);
}

function manualExportMessage(row: IntegrationMessageRecord) {
  row.message_state = 'manual_export';
  row.exported_at = new Date().toISOString().slice(0, 10);
  row.exported_by_employee_id = 201;
  toast.success(`Exported "${row.idempotency_key}" manually.`);
}

function cancelMessage(row: IntegrationMessageRecord) {
  row.message_state = 'cancelled';
  row.next_attempt_at = null;
  toast.success(`Cancelled message "${row.idempotency_key}".`);
}

function canManualExport(row: IntegrationMessageRecord): boolean {
  const ep = integrationEndpointsStore.value.find((e) => e.id === row.performance_integration_endpoint_id);
  return Boolean(ep?.allow_manual_export);
}

function handleEndpointStateToggle(row: IntegrationEndpointRecord) {
  openStateModal({
    entityType: 'Endpoint',
    entityName: row.name,
    current: row.state,
    onApply: (next) => {
      row.state = next;
      toast.success(`"${row.name}" is now ${next === 'active' ? 'Active' : 'Inactive'}.`);
    }
  });
}

// Drawers & modal
const drawerEndpoint = ref<IntegrationEndpointRecord | null>(null);
const isEpDrawerOpen = computed({
  get: () => drawerEndpoint.value !== null,
  set: (v: boolean) => { if (!v) drawerEndpoint.value = null; }
});
const drawerMessage = ref<IntegrationMessageRecord | null>(null);
const isMsgDrawerOpen = computed({
  get: () => drawerMessage.value !== null,
  set: (v: boolean) => { if (!v) drawerMessage.value = null; }
});

const showModal = ref(false);
const editingId = ref<number | null>(null);
const modalError = ref('');
const form = reactive({
  entity_id: '',
  name: '',
  target: '' as IntegrationTarget | '',
  direction: '' as IntegrationDirection | '',
  endpoint_url: '',
  auth_reference: '',
  mapping_version: '1',
  retry_limit: '',
  retry_backoff_seconds: '',
  allow_manual_export: true
});

function openCreate() {
  editingId.value = null;
  modalError.value = '';
  Object.assign(form, {
    entity_id: '',
    name: '',
    target: '',
    direction: '',
    endpoint_url: '',
    auth_reference: '',
    mapping_version: '1',
    retry_limit: '',
    retry_backoff_seconds: '',
    allow_manual_export: true
  });
  showModal.value = true;
}

function openEdit(row: IntegrationEndpointRecord) {
  editingId.value = row.id;
  modalError.value = '';
  Object.assign(form, {
    entity_id: String(row.entity_id),
    name: row.name,
    target: row.target,
    direction: row.direction,
    endpoint_url: row.endpoint_url,
    auth_reference: row.auth_reference,
    mapping_version: String(row.mapping_version),
    retry_limit: row.retry_limit !== null ? String(row.retry_limit) : '',
    retry_backoff_seconds: row.retry_backoff_seconds !== null ? String(row.retry_backoff_seconds) : '',
    allow_manual_export: row.allow_manual_export
  });
  showModal.value = true;
}

function saveModal() {
  modalError.value = '';
  if (!form.entity_id || !form.name.trim()) {
    modalError.value = 'Entity and endpoint name are required.';
    return;
  }
  if (!form.target || !form.direction) {
    modalError.value = 'Target system and direction are required.';
    return;
  }
  const existing = editingId.value ? integrationEndpointsStore.value.find((e) => e.id === editingId.value) : null;
  const nextId = existing ? existing.id : nextNumericId(integrationEndpointsStore.value);
  const autoCode =
    existing?.code ||
    `${form.target.toUpperCase()}_${form.name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 6) || nextId}`;

  const payload: IntegrationEndpointRecord = {
    id: nextId,
    code: autoCode,
    name: form.name.trim(),
    entity_id: Number(form.entity_id),
    target: form.target as IntegrationTarget,
    direction: form.direction as IntegrationDirection,
    endpoint_url: form.endpoint_url.trim(),
    auth_reference: form.auth_reference.trim(),
    mapping_version: Number(form.mapping_version || 1),
    is_active: existing?.is_active ?? false,
    allow_manual_export: form.allow_manual_export,
    retry_limit: form.retry_limit !== '' ? Number(form.retry_limit) : null,
    retry_backoff_seconds: form.retry_backoff_seconds !== '' ? Number(form.retry_backoff_seconds) : null,
    last_success_at: existing?.last_success_at ?? null,
    last_failure_at: existing?.last_failure_at ?? null,
    last_tested_at: existing?.last_tested_at ?? null,
    state: existing?.state ?? 'active'
  };

  if (existing) {
    const idx = integrationEndpointsStore.value.findIndex((e) => e.id === existing.id);
    if (idx !== -1) integrationEndpointsStore.value[idx] = payload;
    if (drawerEndpoint.value?.id === existing.id) drawerEndpoint.value = payload;
    toast.success(`Updated endpoint "${payload.name}".`);
  } else {
    integrationEndpointsStore.value.unshift(payload);
    toast.success(`Created paused endpoint "${payload.name}". Run a test before activating.`);
  }
  showModal.value = false;
}

function getEndpointActions(row: IntegrationEndpointRecord): DropdownMenuItem[] {
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => { drawerEndpoint.value = row; } },
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => openEdit(row) },
    { key: 'test', label: 'Test Connection', icon: RefreshCw, onClick: () => testEndpoint(row) },
    { key: 'div-s', divider: true },
    { key: 'toggle', label: row.is_active ? 'Pause' : 'Activate', icon: row.is_active ? X : Check, onClick: () => toggleEndpointActive(row) }
  ];
}

/** Same moves as the row menu: retry a failed message, or cancel one that has not gone out. */
function openMessageStatusMenu(row: IntegrationMessageRecord) {
  const current = row.message_state;
  const next: IntegrationMsgState[] = [
    ...(current === 'failed' ? (['retrying'] as const) : []),
    ...((current === 'failed' || current === 'queued') && canManualExport(row) ? (['manual_export'] as const) : []),
    ...(current === 'queued' || current === 'retrying' ? (['cancelled'] as const) : [])
  ];
  if (next.length === 0) {
    toast.info(`This message is ${humanizeCode(current)}. Its status cannot be changed here.`);
    return;
  }
  openStatusModal({
    entityType: 'Integration Message',
    entityName: row.idempotency_key,
    current,
    options: [current, ...next].map((value) => ({ value, label: humanizeCode(value), color: getIntegrationMsgColor(value) })),
    onApply: (value) => {
      if (value === 'retrying') retryMessage(row);
      else if (value === 'manual_export') manualExportMessage(row);
      else if (value === 'cancelled') cancelMessage(row);
    }
  });
}

function getMessageActions(row: IntegrationMessageRecord): DropdownMenuItem[] {
  const items: DropdownMenuItem[] = [
    { key: 'view', label: 'View', icon: Eye, onClick: () => { drawerMessage.value = row; } }
  ];
  if (row.message_state === 'failed') {
    items.push({ key: 'retry', label: 'Retry Delivery', icon: RefreshCw, onClick: () => retryMessage(row) });
  }
  if ((row.message_state === 'failed' || row.message_state === 'queued') && canManualExport(row)) {
    items.push({ key: 'export', label: 'Manual Export', icon: Download, onClick: () => manualExportMessage(row) });
  }
  if (row.message_state === 'queued' || row.message_state === 'retrying') {
    items.push({ key: 'div-c', divider: true }, { key: 'cancel', label: 'Cancel', icon: X, destructive: true, onClick: () => cancelMessage(row) });
  }
  return items;
}
</script>

<template>
  <div class="d1-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Tabbed hub WITH metrics -> wrapped together in one white top card -->
    <section class="d1-card">
      <div class="d1-metrics-grid">
        <MetricCard label="Active Endpoints" :value="activeEndpointsCount" subtext="Live system links" :icon="PlugZap" iconTone="brand" :trailing-icon="true" :show-menu="false" />
        <MetricCard label="Acknowledged" :value="ackCount" subtext="Confirmed exchanges" :icon="CheckCircle2" iconTone="success" :trailing-icon="true" :show-menu="false" />
        <MetricCard label="Queued / Retrying" :value="queuedCount" subtext="In transit" :icon="Clock" iconTone="warning" :trailing-icon="true" :show-menu="false" />
        <MetricCard
          label="Failed Messages"
          :value="failedCount"
          subtext="Retry or export manually"
          :icon="AlertTriangle"
          :iconTone="failedCount > 0 ? 'error' : 'success'"
          :trailing-icon="true"
          :show-menu="false"
        />
      </div>

      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" :showCount="true" />
    </section>

    <BaseAlert
      v-if="failedCount > 0"
      type="subtle"
      status="error"
      title="Failed integration deliveries"
      :description="`${failedCount} message(s) exhausted automatic retries. Retry delivery or export manually where allowed.`"
    >
      <template #title-badge>
        <BaseBadge color="error" size="sm">{{ failedCount }} Failed</BaseBadge>
      </template>
    </BaseAlert>

    <AppDataTable
      :title="activeTab === 'endpoints' ? 'Integration Endpoints' : 'Message Queue Monitor'"
      :subtitle="activeTab === 'endpoints' ? 'External connections using secret-store key references only (no stored credentials).' : 'Inbound and outbound exchanges with idempotency keys, retries, and manual export tracking.'"
      :searchPlaceholder="activeTab === 'endpoints' ? 'Search endpoint...' : 'Search message...'"
      :searchQuery="searchQuery"
      @update:searchQuery="searchQuery = $event"
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="activeSortOptions"
      :currentSort="sortKey"
      :sortOrder="sortOrder"
      @update:currentSort="sortKey = $event"
      @update:sortOrder="sortOrder = $event"
      :columns="activeColumns"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
      :totalEntries="activeTab === 'endpoints' ? filteredEndpoints.length : filteredMessages.length"
      :currentPage="currentPage"
      :perPage="perPage"
      @update:currentPage="currentPage = $event"
      @update:perPage="perPage = $event"
    >
      <template #actions>
        <AppButton v-if="activeTab === 'endpoints'" variant="primary" size="md" @click="openCreate">
          <template #icon-left><Plus :size="15" /></template>
          Create Endpoint
        </AppButton>
      </template>

      <template #filter-panel>
        <div v-if="activeTab === 'endpoints'" class="d1-filter-grid">
          <FormEntitySelect v-model="epEntityFilter" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :ignore-permission-lock="true" :teleport="true" clearable />
          <FormSelect v-model="epTargetFilter" label="Target" placeholder="Select Target" :options="integrationTargetOptions" :teleport="true" clearable />
          <FormSelect v-model="epDirFilter" label="Direction" placeholder="Select Direction" :options="integrationDirectionOptions" :teleport="true" clearable />
          <FormSelect v-model="epActiveFilter" label="Active" placeholder="Select Option" :options="boolOptions" :teleport="true" clearable />
          <FormSelect v-model="epStateFilter" label="State" placeholder="Select State" :options="stateFilterOptions" :teleport="true" clearable />
        </div>
        <div v-else class="d1-filter-grid">
          <FormEntitySelect v-model="msgEntityFilter" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :ignore-permission-lock="true" :teleport="true" clearable />
          <FormSelect v-model="msgEndpointFilter" label="Endpoint" placeholder="Select Endpoint" :options="endpointOptions" :teleport="true" clearable />
          <FormSelect v-model="msgStateFilter" label="Status" placeholder="Select Status" :options="integrationMsgStateOptions" :teleport="true" clearable />
          <FormSelect v-model="msgSourceFilter" label="Source Record" placeholder="Select Source" :options="integrationSourceRefOptions" :teleport="true" clearable />
        </div>
      </template>

      <!-- ENDPOINTS TABLE -->
      <div v-if="activeTab === 'endpoints'" class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('name')">
                <span class="d1-th-inner">
                  Endpoint Name
                  <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('entity')">Entity</th>
              <th v-if="isColVisible('target')" class="d1-th-sortable" @click="handleSort('target')">
                <span class="d1-th-inner">
                  Target
                  <ArrowUp v-if="sortKey === 'target' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'target' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('direction')" class="d1-th-sortable" @click="handleSort('direction')">
                <span class="d1-th-inner">
                  Direction
                  <ArrowUp v-if="sortKey === 'direction' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'direction' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('map_v')">Map Ver</th>
              <th v-if="isColVisible('active')">Active</th>
              <th v-if="isColVisible('manual')">Manual Export</th>
              <th v-if="isColVisible('tested')" class="d1-th-sortable" @click="handleSort('tested')">
                <span class="d1-th-inner">
                  Last Tested
                  <ArrowUp v-if="sortKey === 'tested' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'tested' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('state')" class="d1-th-sortable" @click="handleSort('state')">
                <span class="d1-th-inner">
                  State
                  <ArrowUp v-if="sortKey === 'state' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'state' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th class="d1-th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!pagedEndpoints.length"><td :colspan="visibleColCount" class="d1-empty-row">No endpoints match the current filters.</td></tr>
            <tr v-for="row in pagedEndpoints" :key="row.id" class="d1-row-clickable" @click="drawerEndpoint = row">
              <td class="d1-td-lead">
                <div class="d1-cell-stack">
                  <span class="d1-cell-primary d1-cell-primary--link">{{ row.name }}</span>
                  <span class="d1-cell-sub">{{ row.code }}</span>
                </div>
              </td>
              <td v-if="isColVisible('entity')">{{ getD1EntityName(row.entity_id) }}</td>
              <td v-if="isColVisible('target')"><BaseBadge color="indigo" size="sm">{{ humanizeCode(row.target) }}</BaseBadge></td>
              <td v-if="isColVisible('direction')"><BaseBadge :color="row.direction === 'inbound' ? 'blue' : 'purple'" size="sm">{{ humanizeCode(row.direction) }}</BaseBadge></td>
              <td v-if="isColVisible('map_v')" class="d1-tabular">v{{ row.mapping_version }}</td>
              <td v-if="isColVisible('active')">
                <FormToggle :model-value="Boolean(row.is_active)" size="sm" disabled :label="row.is_active ? 'Yes' : 'No'" :aria-label="`Active for ${row.code}`" />
              </td>
              <td v-if="isColVisible('manual')">
                <FormToggle :model-value="Boolean(row.allow_manual_export)" size="sm" disabled :label="row.allow_manual_export ? 'Yes' : 'No'" :aria-label="`Manual export for ${row.code}`" />
              </td>
              <td v-if="isColVisible('tested')" class="d1-tabular">{{ row.last_tested_at ? formatDisplayDate(row.last_tested_at) : 'Untested' }}</td>
              <td v-if="isColVisible('state')" @click.stop>
                <BaseBadge clickable :color="row.state === 'active' ? 'success' : 'gray'" size="sm" @click="handleEndpointStateToggle(row)">
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="getEndpointActions(row)" align="right">
                  <template #trigger="{ toggle }">
                    <button type="button" class="d1-btn-dots" aria-label="Row actions" @click.stop="toggle">
                      <MoreVertical :size="18" />
                    </button>
                  </template>
                </BaseDropdownMenu>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- MESSAGES TABLE -->
      <div v-else class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('key')">
                <span class="d1-th-inner">
                  Message Key
                  <ArrowUp v-if="sortKey === 'key' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'key' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('endpoint')">Endpoint</th>
              <th v-if="isColVisible('source')">Source Record</th>
              <th v-if="isColVisible('employee')">Employee</th>
              <th v-if="isColVisible('attempts')" class="d1-th-sortable" @click="handleSort('attempts')">
                <span class="d1-th-inner">
                  Attempts
                  <ArrowUp v-if="sortKey === 'attempts' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'attempts' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('attempt')" class="d1-th-sortable" @click="handleSort('attempt')">
                <span class="d1-th-inner">
                  Last Attempt
                  <ArrowUp v-if="sortKey === 'attempt' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'attempt' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('status')" class="d1-th-sortable" @click="handleSort('status')">
                <span class="d1-th-inner">
                  Status
                  <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th class="d1-th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!pagedMessages.length"><td :colspan="visibleColCount" class="d1-empty-row">No integration messages match the current filters.</td></tr>
            <tr v-for="row in pagedMessages" :key="row.id" class="d1-row-clickable" @click="drawerMessage = row">
              <td class="d1-td-lead">
                <div class="d1-cell-stack">
                  <span class="d1-cell-primary d1-cell-primary--link">{{ row.idempotency_key }}</span>
                  <span v-if="row.response_code" class="d1-cell-sub">{{ row.response_code }}</span>
                </div>
              </td>
              <td v-if="isColVisible('endpoint')">{{ getEndpointCode(row.performance_integration_endpoint_id) }}</td>
              <td v-if="isColVisible('source')">{{ row.source_ref_type ? `${row.source_ref_type} #${row.source_ref_id}` : '—' }}</td>
              <td v-if="isColVisible('employee')">{{ getD1EmployeeName(row.employee_id) }}</td>
              <td v-if="isColVisible('attempts')" class="d1-tabular">{{ row.attempt_count }}</td>
              <td v-if="isColVisible('attempt')" class="d1-tabular">{{ row.last_attempt_at ? formatDisplayDate(row.last_attempt_at) : '—' }}</td>
              <td v-if="isColVisible('status')"><BaseBadge clickable title="Click to change status" :color="getIntegrationMsgColor(row.message_state)" size="sm" :dot="true" @click.stop="openMessageStatusMenu(row)">{{ humanizeCode(row.message_state) }}</BaseBadge></td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="getMessageActions(row)" align="right">
                  <template #trigger="{ toggle }">
                    <button type="button" class="d1-btn-dots" aria-label="Row actions" @click.stop="toggle">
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

    <!-- ENDPOINT DRAWER -->
    <BaseDrawer v-model:show="isEpDrawerOpen" position="right" width="640px" :title="drawerEndpoint?.name || ''">
      <div v-if="drawerEndpoint" class="d1-drawer-stack">
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Entity</span><span class="d1-kv-value">{{ getD1EntityName(drawerEndpoint.entity_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Target</span><BaseBadge color="indigo" size="sm">{{ humanizeCode(drawerEndpoint.target) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Direction</span><BaseBadge :color="drawerEndpoint.direction === 'inbound' ? 'blue' : 'purple'" size="sm">{{ humanizeCode(drawerEndpoint.direction) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Mapping Version</span><span class="d1-kv-value d1-tabular">v{{ drawerEndpoint.mapping_version }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Retry Limit</span><span class="d1-kv-value d1-tabular">{{ drawerEndpoint.retry_limit ?? '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Backoff (sec)</span><span class="d1-kv-value d1-tabular">{{ drawerEndpoint.retry_backoff_seconds ?? '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Last Tested</span><span class="d1-kv-value d1-tabular">{{ drawerEndpoint.last_tested_at ? formatDisplayDate(drawerEndpoint.last_tested_at) : 'Untested' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Last Success</span><span class="d1-kv-value d1-tabular">{{ drawerEndpoint.last_success_at ? formatDisplayDate(drawerEndpoint.last_success_at) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Last Failure</span><span class="d1-kv-value d1-tabular">{{ drawerEndpoint.last_failure_at ? formatDisplayDate(drawerEndpoint.last_failure_at) : '—' }}</span></div>
          <div class="d1-kv-item d1-span-full"><span class="d1-kv-label">Endpoint URL</span><span class="d1-kv-value">{{ drawerEndpoint.endpoint_url || 'Manual export only' }}</span></div>
          <div class="d1-kv-item d1-span-full"><span class="d1-kv-label">Secret-Store Key Reference</span><span class="d1-kv-value">{{ drawerEndpoint.auth_reference || '—' }}</span></div>
        </div>
      </div>
      <template #footer>
        <div v-if="drawerEndpoint" class="d1-drawer-footer">
          <AppButton variant="secondary-gray" size="md" @click="testEndpoint(drawerEndpoint)">Test Connection</AppButton>
          <AppButton variant="primary" size="md" @click="openEdit(drawerEndpoint)">Edit</AppButton>
        </div>
      </template>
    </BaseDrawer>

    <!-- MESSAGE DRAWER -->
    <BaseDrawer v-model:show="isMsgDrawerOpen" position="right" width="640px" :title="drawerMessage?.idempotency_key || ''">
      <div v-if="drawerMessage" class="d1-drawer-stack">
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Endpoint</span><span class="d1-kv-value">{{ getEndpointCode(drawerMessage.performance_integration_endpoint_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Status</span><BaseBadge :color="getIntegrationMsgColor(drawerMessage.message_state)" size="sm" :dot="true">{{ humanizeCode(drawerMessage.message_state) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Attempts</span><span class="d1-kv-value d1-tabular">{{ drawerMessage.attempt_count }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Source Record</span><span class="d1-kv-value">{{ drawerMessage.source_ref_type ? `${drawerMessage.source_ref_type} #${drawerMessage.source_ref_id}` : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Employee</span><span class="d1-kv-value">{{ getD1EmployeeName(drawerMessage.employee_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Response Code</span><span class="d1-kv-value d1-tabular">{{ drawerMessage.response_code || '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Acknowledged At</span><span class="d1-kv-value d1-tabular">{{ drawerMessage.acknowledged_at ? formatDisplayDate(drawerMessage.acknowledged_at) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Exported At</span><span class="d1-kv-value d1-tabular">{{ drawerMessage.exported_at ? formatDisplayDate(drawerMessage.exported_at) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Exported By</span><span class="d1-kv-value">{{ getD1EmployeeName(drawerMessage.exported_by_employee_id) }}</span></div>
        </div>
        <div v-if="drawerMessage.error_message" class="d1-subcard">
          <span class="d1-kv-label">Error Detail</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerMessage.error_message }}</p>
        </div>
      </div>
      <template #footer>
        <div v-if="drawerMessage" class="d1-drawer-footer">
          <AppButton v-if="(drawerMessage.message_state === 'failed' || drawerMessage.message_state === 'queued') && canManualExport(drawerMessage)" variant="secondary-gray" size="md" @click="manualExportMessage(drawerMessage)">Manual Export</AppButton>
          <AppButton v-if="drawerMessage.message_state === 'failed'" variant="primary" size="md" @click="retryMessage(drawerMessage)">Retry Delivery</AppButton>
        </div>
      </template>
    </BaseDrawer>

    <!-- CREATE / EDIT ENDPOINT MODAL (No password/token inputs — secret-store reference only!) -->
    <QuickCreateModal
      v-model:show="showModal"
      :title="editingId ? 'Edit Endpoint' : 'Create Endpoint'"
      width="md"
      :show-expand-button="false"
      @save="saveModal"
      @cancel="showModal = false"
    >
      <div class="d1-modal-stack">
        <BaseAlert v-if="modalError" type="subtle" status="error" :title="modalError" />
        <div class="d1-modal-grid">
          <FormEntitySelect v-model="form.entity_id" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :ignore-permission-lock="true" :teleport="true" required />
          <FormInput v-model="form.name" label="Endpoint Name" required />
          <FormSelect v-model="form.target" label="Target System" placeholder="Select Target" :options="integrationTargetOptions" :teleport="true" required />
          <FormSelect v-model="form.direction" label="Direction" placeholder="Select Direction" :options="integrationDirectionOptions" :teleport="true" required />
          <FormInput v-model="form.endpoint_url" label="Endpoint URL" class="d1-span-2" />
          <FormInput v-model="form.auth_reference" label="Secret-Store Key Reference" class="d1-span-2" />
          <FormInput v-model="form.mapping_version" type="number" label="Mapping Version" />
          <FormInput v-model="form.retry_limit" type="number" label="Retry Limit" />
          <FormInput v-model="form.retry_backoff_seconds" type="number" label="Retry Backoff (Seconds)" />
          <FormCheckbox v-model="form.allow_manual_export" label="Allow Manual Export" description="Permit signed PDF or CSV fallback" />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
