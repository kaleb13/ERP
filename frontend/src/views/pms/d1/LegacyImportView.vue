<script setup lang="ts">
import FormToggle from '../../../components/common/forms/FormToggle.vue';
import { computed, reactive, ref, watch } from 'vue';
import {
  Plus,
  FileSpreadsheet,
  Columns,
  ListChecks,
  CheckCircle2,
  Scale,
  AlertTriangle,
  MoreVertical,
  Eye,
  Edit2,
  Check,
  X,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  RotateCcw,
  ShieldCheck,
  Ban,
  Wrench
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
import { performancePeriodsStore } from '../performancePeriodData';
import { performanceFormTemplatesStore } from '../monitoringSetupData';
import { pmsTeamsCatalog } from '../scorecardData';
import {
  d1EmployeesCatalog,
  d1UnitsCatalog,
  getD1EmployeeName,
  getD1EntityName,
  getD1EntityOptions,
  getD1UnitName,
  getShareStatusColor,
  getShareStatusLabel,
  humanizeCode,
  lookupShareStatusOptions,
  nextNumericId,
  stateFilterOptions,
  type LookupShareStatus
} from './d1Shared';
import {
  importBatchesStore,
  importBatchStateOptions,
  importMappingsStore,
  importRowsStore,
  importRowStateOptions,
  legacyRecordTypeOptions,
  getBatchCode,
  getBatchName,
  getImportBatchColor,
  getImportRowColor,
  getMappingName,
  type ImportBatchState,
  type LegacyImportBatchRecord,
  type LegacyImportMappingRecord,
  type LegacyImportRowRecord,
  type LegacyRecordType
} from './governanceData';

const { toast } = useToast();
const { openStateModal } = useStatusTransitionModal();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Legacy Import' }];

const activeTab = ref<'batches' | 'mappings' | 'rows'>('batches');
const searchQuery = ref('');
const sortKey = ref('uploaded');
const sortOrder = ref<'asc' | 'desc'>('desc');
const currentPage = ref(1);
const perPage = ref(10);

// Filters
const batchEntityFilter = ref('');
const batchRecordTypeFilter = ref('');
const batchStateFilter = ref('');
const batchReconFilter = ref('');
const mapEntityFilter = ref('');
const mapRecordTypeFilter = ref('');
const mapStatusFilter = ref('');
const mapSystemFilter = ref('');
const rowBatchFilter = ref('');
const rowStateFilter = ref('');

watch(activeTab, () => {
  searchQuery.value = '';
  currentPage.value = 1;
  if (activeTab.value === 'batches') {
    sortKey.value = 'uploaded';
    sortOrder.value = 'desc';
  } else if (activeTab.value === 'mappings') {
    sortKey.value = 'name';
    sortOrder.value = 'asc';
  } else {
    sortKey.value = 'row';
    sortOrder.value = 'asc';
  }
});

watch(
  [
    searchQuery,
    batchEntityFilter,
    batchRecordTypeFilter,
    batchStateFilter,
    batchReconFilter,
    mapEntityFilter,
    mapRecordTypeFilter,
    mapStatusFilter,
    mapSystemFilter,
    rowBatchFilter,
    rowStateFilter
  ],
  () => {
    currentPage.value = 1;
  }
);

const boolOptions = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' }
];

const mappingSelectOptions = computed(() =>
  importMappingsStore.value.map((m) => ({ value: String(m.id), label: `${m.name} (${m.code})` }))
);

const batchSelectOptions = computed(() =>
  importBatchesStore.value.map((b) => ({ value: String(b.id), label: `${b.code} — ${b.name}` }))
);

const periodOptions = computed(() =>
  performancePeriodsStore.value.map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` }))
);

const formTemplateOptions = computed(() =>
  performanceFormTemplatesStore.value.map((t) => ({ value: String(t.id), label: `${t.name} (${t.code})` }))
);

const employeeOptions = computed(() =>
  d1EmployeesCatalog.map((e) => ({ value: String(e.id), label: `${e.name} — ${e.role}` }))
);

const unitOptions = computed(() =>
  d1UnitsCatalog.map((u) => ({ value: String(u.id), label: `${u.name} (${u.code})` }))
);

const teamOptions = computed(() =>
  pmsTeamsCatalog.map((t) => ({ value: String(t.id), label: `${t.name} (${t.code})` }))
);

function getPeriodLabel(periodId: number | null): string {
  if (!periodId) return '—';
  const p = performancePeriodsStore.value.find((item) => item.id === periodId);
  return p ? p.name : `Period #${periodId}`;
}

function getFormTemplateLabel(templateId: number | null): string {
  if (!templateId) return '—';
  const t = performanceFormTemplatesStore.value.find((item) => item.id === templateId);
  return t ? `${t.name}` : `Template #${templateId}`;
}

function getTeamName(teamId: number | null): string {
  if (!teamId) return '—';
  const t = pmsTeamsCatalog.find((item) => item.id === teamId);
  return t ? t.name : `Team #${teamId}`;
}

function formatTotal(value: number | null): string {
  if (value === null || value === undefined) return '—';
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function formatKeyValueSummary(data: Record<string, string> | null): string {
  if (!data) return '—';
  const entries = Object.entries(data);
  if (!entries.length) return '—';
  return entries
    .slice(0, 3)
    .map(([k, v]) => `${k}: ${v}`)
    .join(' · ');
}

const batchColumns = ref<ColumnDef[]>([
  { key: 'name', label: 'Batch Name', visible: true, sortable: true, hideable: false },
  { key: 'entity', label: 'Entity', visible: true, sortable: false },
  { key: 'record_type', label: 'Record Type', visible: true, sortable: true },
  { key: 'period', label: 'Period', visible: true, sortable: false },
  { key: 'counts', label: 'Valid / Invalid', visible: true, sortable: false },
  { key: 'reconciled', label: 'Reconciled', visible: true, sortable: false },
  { key: 'read_only', label: 'Read-Only', visible: false, sortable: false },
  { key: 'uploaded', label: 'Uploaded', visible: true, sortable: true },
  { key: 'batch_state', label: 'Batch State', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const mappingColumns = ref<ColumnDef[]>([
  { key: 'name', label: 'Mapping Name', visible: true, sortable: true, hideable: false },
  { key: 'record_type', label: 'Record Type', visible: true, sortable: true },
  { key: 'form_template', label: 'Form Template', visible: true, sortable: false },
  { key: 'sheet', label: 'Sheet', visible: true, sortable: true },
  { key: 'rows', label: 'Header / Data', visible: true, sortable: false },
  { key: 'entity', label: 'Scope', visible: true, sortable: false },
  { key: 'is_system', label: 'System', visible: true, sortable: false },
  { key: 'status', label: 'Share Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const rowColumns = ref<ColumnDef[]>([
  { key: 'row', label: 'Source Row', visible: true, sortable: true, hideable: false },
  { key: 'batch', label: 'Batch', visible: true, sortable: false },
  { key: 'employee', label: 'Resolved Employee', visible: true, sortable: false },
  { key: 'source', label: 'Raw Source', visible: true, sortable: false },
  { key: 'mapped', label: 'Mapped Preview', visible: true, sortable: false },
  { key: 'validation', label: 'Validation Errors', visible: true, sortable: false },
  { key: 'created', label: 'Created Ref', visible: false, sortable: false },
  { key: 'row_state', label: 'Status', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const activeColumns = computed(() => {
  if (activeTab.value === 'batches') return batchColumns.value;
  if (activeTab.value === 'mappings') return mappingColumns.value;
  return rowColumns.value;
});

const isColVisible = (key: string) => activeColumns.value.find((c) => c.key === key)?.visible ?? true;
const visibleColCount = computed(() => activeColumns.value.filter((c) => c.visible).length);

const activeSortOptions = computed<SortOption[]>(() => {
  if (activeTab.value === 'batches') {
    return [
      { key: 'uploaded', label: 'Uploaded Date' },
      { key: 'name', label: 'Batch Name' },
      { key: 'record_type', label: 'Record Type' },
      { key: 'batch_state', label: 'Batch State' },
      { key: 'state', label: 'State' }
    ];
  }
  if (activeTab.value === 'mappings') {
    return [
      { key: 'name', label: 'Mapping Name' },
      { key: 'record_type', label: 'Record Type' },
      { key: 'sheet', label: 'Sheet Name' },
      { key: 'status', label: 'Share Status' },
      { key: 'state', label: 'State' }
    ];
  }
  return [
    { key: 'row', label: 'Row Number' },
    { key: 'row_state', label: 'Status' }
  ];
});

const activeFilterCount = computed(() => {
  if (activeTab.value === 'batches') {
    return [batchEntityFilter.value, batchRecordTypeFilter.value, batchStateFilter.value, batchReconFilter.value].filter(Boolean).length;
  }
  if (activeTab.value === 'mappings') {
    return [mapEntityFilter.value, mapRecordTypeFilter.value, mapStatusFilter.value, mapSystemFilter.value].filter(Boolean).length;
  }
  return [rowBatchFilter.value, rowStateFilter.value].filter(Boolean).length;
});

// Metrics
const totalBatchesCount = computed(() => importBatchesStore.value.length);
const committedRowsCount = computed(() =>
  importBatchesStore.value.reduce((sum, b) => sum + (b.imported_row_count ?? 0), 0)
);
const unreconciledBatchesCount = computed(() =>
  importBatchesStore.value.filter(
    (b) => !b.is_reconciled && b.batch_state !== 'rejected' && b.batch_state !== 'rolled_back'
  ).length
);
const totalInvalidRowsCount = computed(() =>
  importBatchesStore.value.reduce(
    (sum, b) =>
      b.batch_state === 'rejected' || b.batch_state === 'rolled_back'
        ? sum
        : sum + (b.invalid_row_count ?? 0),
    0
  )
);

const alertBatchCount = computed(() =>
  importBatchesStore.value.filter(
    (b) =>
      b.batch_state !== 'rejected' &&
      b.batch_state !== 'rolled_back' &&
      b.batch_state !== 'committed' &&
      ((b.invalid_row_count ?? 0) > 0 || !b.is_reconciled)
  ).length
);

const tabs = computed<BaseTabItem<typeof activeTab.value>[]>(() => [
  { id: 'batches', label: 'Import Batches', icon: FileSpreadsheet, count: importBatchesStore.value.length },
  { id: 'mappings', label: 'Column Mappings', icon: Columns, count: importMappingsStore.value.length },
  { id: 'rows', label: 'Import Rows', icon: ListChecks, count: importRowsStore.value.length }
]);

// Filtered lists
const filteredBatches = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return importBatchesStore.value
    .filter((b) => {
      if (batchEntityFilter.value && String(b.entity_id) !== batchEntityFilter.value) return false;
      if (batchRecordTypeFilter.value && b.record_type !== batchRecordTypeFilter.value) return false;
      if (batchStateFilter.value && b.batch_state !== batchStateFilter.value) return false;
      if (batchReconFilter.value === 'yes' && !b.is_reconciled) return false;
      if (batchReconFilter.value === 'no' && b.is_reconciled) return false;
      if (q && !`${b.name} ${b.code} ${b.source_file_name} ${b.source_period_label} ${getMappingName(b.legacy_import_mapping_id)}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'name') return a.name.localeCompare(b.name) * dir;
      if (sortKey.value === 'record_type') return a.record_type.localeCompare(b.record_type) * dir;
      if (sortKey.value === 'batch_state') return a.batch_state.localeCompare(b.batch_state) * dir;
      if (sortKey.value === 'state') return a.state.localeCompare(b.state) * dir;
      return (a.uploaded_at || '').localeCompare(b.uploaded_at || '') * dir;
    });
});

const filteredMappings = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return importMappingsStore.value
    .filter((m) => {
      if (mapEntityFilter.value === 'platform' && m.entity_id !== null) return false;
      if (mapEntityFilter.value && mapEntityFilter.value !== 'platform' && String(m.entity_id) !== mapEntityFilter.value) return false;
      if (mapRecordTypeFilter.value && m.record_type !== mapRecordTypeFilter.value) return false;
      if (mapStatusFilter.value && m.status !== mapStatusFilter.value) return false;
      if (mapSystemFilter.value === 'yes' && !m.is_system) return false;
      if (mapSystemFilter.value === 'no' && m.is_system) return false;
      if (q && !`${m.name} ${m.code} ${m.sheet_name} ${m.record_type}`.toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'record_type') return a.record_type.localeCompare(b.record_type) * dir;
      if (sortKey.value === 'sheet') return a.sheet_name.localeCompare(b.sheet_name) * dir;
      if (sortKey.value === 'status') return a.status.localeCompare(b.status) * dir;
      if (sortKey.value === 'state') return a.state.localeCompare(b.state) * dir;
      return a.name.localeCompare(b.name) * dir;
    });
});

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return importRowsStore.value
    .filter((r) => {
      if (rowBatchFilter.value && String(r.legacy_import_batch_id) !== rowBatchFilter.value) return false;
      if (rowStateFilter.value && r.row_state !== rowStateFilter.value) return false;
      if (q) {
        const sourceStr = Object.values(r.source_data).join(' ');
        const mappedStr = r.mapped_data ? Object.values(r.mapped_data).join(' ') : '';
        const haystack = `${r.source_row_number} ${getBatchCode(r.legacy_import_batch_id)} ${getD1EmployeeName(r.employee_id)} ${r.validation_errors} ${sourceStr} ${mappedStr}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortKey.value === 'row_state') return a.row_state.localeCompare(b.row_state) * dir;
      return (a.source_row_number - b.source_row_number) * dir;
    });
});

const pagedBatches = computed(() =>
  filteredBatches.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);
const pagedMappings = computed(() =>
  filteredMappings.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);
const pagedRows = computed(() =>
  filteredRows.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);

const totalActiveEntries = computed(() => {
  if (activeTab.value === 'batches') return filteredBatches.value.length;
  if (activeTab.value === 'mappings') return filteredMappings.value.length;
  return filteredRows.value.length;
});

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
  batchEntityFilter.value = '';
  batchRecordTypeFilter.value = '';
  batchStateFilter.value = '';
  batchReconFilter.value = '';
  mapEntityFilter.value = '';
  mapRecordTypeFilter.value = '';
  mapStatusFilter.value = '';
  mapSystemFilter.value = '';
  rowBatchFilter.value = '';
  rowStateFilter.value = '';
}

function viewBatchRows(batch: LegacyImportBatchRecord) {
  drawerBatch.value = null;
  rowBatchFilter.value = String(batch.id);
  activeTab.value = 'rows';
}

// ─── Batch Lifecycle Transitions (SQL Guards Enforced) ───────────────────────
function advanceBatch(batch: LegacyImportBatchRecord, next: ImportBatchState) {
  const today = new Date().toISOString().slice(0, 10);
  if (next === 'committed') {
    if (batch.batch_state !== 'previewed' && batch.batch_state !== 'pending_approval') {
      toast.warning('A batch can only be committed from Previewed or Pending Approval.');
      return;
    }
    if (!batch.approved_at) {
      toast.warning('Approve this batch before committing it.');
      return;
    }
    if (!batch.is_reconciled) {
      toast.warning('Reconcile source and imported totals before committing.');
      return;
    }
    batch.batch_state = 'committed';
    batch.committed_at = today;
    batch.imported_row_count = batch.valid_row_count ?? batch.source_row_count ?? 0;
    batch.imported_total = batch.source_total;
    batch.reconciliation_report = 'Committed after approval and control total reconciliation.';
    toast.success(`Committed batch "${batch.code}".`);
    return;
  }

  if (next === 'validated') {
    batch.validated_at = today;
    batch.batch_state = 'validated';
    if (batch.source_row_count !== null && batch.valid_row_count === null) {
      batch.valid_row_count = batch.source_row_count;
      batch.invalid_row_count = 0;
    }
    toast.success(`Validated batch "${batch.code}".`);
    return;
  }

  if (next === 'rolled_back') {
    batch.batch_state = 'rolled_back';
    batch.rolled_back_at = today;
    batch.imported_row_count = 0;
    batch.imported_total = 0;
    batch.is_reconciled = false;
    batch.reconciliation_report = `Rolled back as a single unit on ${today}.`;
    toast.success(`Rolled back batch "${batch.code}".`);
    return;
  }

  batch.batch_state = next;
  toast.success(`Batch "${batch.code}" moved to ${humanizeCode(next)}.`);
}

function approveBatch(batch: LegacyImportBatchRecord) {
  const today = new Date().toISOString().slice(0, 10);
  batch.approved_by_employee_id = 201;
  batch.approved_at = today;
  if (batch.batch_state === 'previewed') batch.batch_state = 'pending_approval';
  toast.success(`Approved batch "${batch.code}" for commit.`);
}

function reconcileBatch(batch: LegacyImportBatchRecord) {
  batch.is_reconciled = true;
  if (batch.source_total !== null) batch.imported_total = batch.source_total;
  batch.reconciliation_report = `Control total (${formatTotal(batch.source_total)}) verified against staged rows.`;
  toast.success(`Reconciled totals for "${batch.code}".`);
}

function handleBatchActiveStateToggle(batch: LegacyImportBatchRecord) {
  openStateModal({
    entityType: 'Import Batch',
    entityName: batch.name,
    current: batch.state,
    onApply: (next) => {
      batch.state = next;
      toast.success(`"${batch.name}" is now ${next === 'active' ? 'Active' : 'Inactive'}.`);
    }
  });
}

function handleMappingActiveStateToggle(mapping: LegacyImportMappingRecord) {
  openStateModal({
    entityType: 'Import Mapping',
    entityName: mapping.name,
    current: mapping.state,
    onApply: (next) => {
      mapping.state = next;
      toast.success(`"${mapping.name}" is now ${next === 'active' ? 'Active' : 'Inactive'}.`);
    }
  });
}

function skipRow(row: LegacyImportRowRecord) {
  row.row_state = 'skipped';
  row.corrected_by_employee_id = 203;
  row.corrected_at = new Date().toISOString().slice(0, 10);
  if (!row.correction_note) row.correction_note = 'Skipped during migration preview review.';
  toast.success(`Skipped source row ${row.source_row_number}.`);
}

// ─── Drawers ─────────────────────────────────────────────────────────────────
const drawerBatch = ref<LegacyImportBatchRecord | null>(null);
const isBatchDrawerOpen = computed({
  get: () => drawerBatch.value !== null,
  set: (v: boolean) => { if (!v) drawerBatch.value = null; }
});

const drawerMapping = ref<LegacyImportMappingRecord | null>(null);
const isMappingDrawerOpen = computed({
  get: () => drawerMapping.value !== null,
  set: (v: boolean) => { if (!v) drawerMapping.value = null; }
});

const drawerRow = ref<LegacyImportRowRecord | null>(null);
const isRowDrawerOpen = computed({
  get: () => drawerRow.value !== null,
  set: (v: boolean) => { if (!v) drawerRow.value = null; }
});

// ─── Create Batch Modal (<= 10 required fields, zero Code input) ──────────────
const showBatchModal = ref(false);
const batchModalError = ref('');
const batchForm = reactive({
  entity_id: '',
  name: '',
  legacy_import_mapping_id: '',
  performance_period_id: '',
  source_period_label: '',
  source_file_name: '',
  source_row_count: '',
  source_total: '',
  is_read_only: true,
  counts_for_escalation: false
});

function openCreateBatch() {
  batchModalError.value = '';
  Object.assign(batchForm, {
    entity_id: '',
    name: '',
    legacy_import_mapping_id: '',
    performance_period_id: '',
    source_period_label: '',
    source_file_name: '',
    source_row_count: '',
    source_total: '',
    is_read_only: true,
    counts_for_escalation: false
  });
  showBatchModal.value = true;
}

function saveBatchModal() {
  batchModalError.value = '';
  if (!batchForm.entity_id || !batchForm.name.trim() || !batchForm.legacy_import_mapping_id || !batchForm.source_file_name.trim()) {
    batchModalError.value = 'Entity, batch name, column mapping, and source file name are required.';
    return;
  }
  const mapping = importMappingsStore.value.find((m) => m.id === Number(batchForm.legacy_import_mapping_id));
  if (!mapping) {
    batchModalError.value = 'Select a valid column mapping.';
    return;
  }
  const nextId = nextNumericId(importBatchesStore.value);
  const year = new Date().getFullYear();
  const payload: LegacyImportBatchRecord = {
    id: nextId,
    code: `IMP-${year}-${String(nextId).padStart(4, '0')}`,
    name: batchForm.name.trim(),
    entity_id: Number(batchForm.entity_id),
    legacy_import_mapping_id: mapping.id,
    record_type: mapping.record_type,
    performance_period_id: batchForm.performance_period_id ? Number(batchForm.performance_period_id) : null,
    source_period_label: batchForm.source_period_label.trim(),
    batch_state: 'draft',
    source_file_name: batchForm.source_file_name.trim(),
    source_row_count: batchForm.source_row_count !== '' ? Number(batchForm.source_row_count) : null,
    valid_row_count: null,
    invalid_row_count: null,
    imported_row_count: null,
    source_total: batchForm.source_total !== '' ? Number(batchForm.source_total) : null,
    imported_total: null,
    is_reconciled: false,
    is_read_only: batchForm.is_read_only,
    counts_for_escalation: batchForm.counts_for_escalation,
    validation_report: '',
    reconciliation_report: '',
    uploaded_by_employee_id: 203,
    uploaded_at: new Date().toISOString().slice(0, 10),
    validated_at: null,
    approved_by_employee_id: null,
    approved_at: null,
    committed_at: null,
    rolled_back_at: null,
    state: 'active'
  };
  importBatchesStore.value.unshift(payload);
  toast.success(`Registered draft import batch "${payload.code}".`);
  showBatchModal.value = false;
}

// ─── Create / Edit Mapping Modal (zero Code input, zero FormTextarea) ────────
const showMappingModal = ref(false);
const editingMappingId = ref<number | null>(null);
const mappingModalError = ref('');
const mappingForm = reactive({
  entity_id: '',
  name: '',
  record_type: '' as LegacyRecordType | '',
  performance_form_template_id: '',
  sheet_name: '',
  header_row: '',
  first_data_row: '',
  column_map: '',
  value_map: '',
  validation_rules: '',
  status: 'PENDING' as LookupShareStatus,
  is_system: false
});

function openCreateMapping() {
  editingMappingId.value = null;
  mappingModalError.value = '';
  Object.assign(mappingForm, {
    entity_id: '',
    name: '',
    record_type: '',
    performance_form_template_id: '',
    sheet_name: '',
    header_row: '',
    first_data_row: '',
    column_map: '',
    value_map: '',
    validation_rules: '',
    status: 'PENDING',
    is_system: false
  });
  showMappingModal.value = true;
}

function openEditMapping(row: LegacyImportMappingRecord) {
  editingMappingId.value = row.id;
  mappingModalError.value = '';
  Object.assign(mappingForm, {
    entity_id: row.entity_id !== null ? String(row.entity_id) : '',
    name: row.name,
    record_type: row.record_type,
    performance_form_template_id: row.performance_form_template_id !== null ? String(row.performance_form_template_id) : '',
    sheet_name: row.sheet_name,
    header_row: row.header_row !== null ? String(row.header_row) : '',
    first_data_row: row.first_data_row !== null ? String(row.first_data_row) : '',
    column_map: row.column_map,
    value_map: row.value_map,
    validation_rules: row.validation_rules,
    status: row.status,
    is_system: row.is_system
  });
  showMappingModal.value = true;
}

function saveMappingModal() {
  mappingModalError.value = '';
  if (!mappingForm.name.trim() || !mappingForm.sheet_name.trim()) {
    mappingModalError.value = 'Mapping name and worksheet name are required.';
    return;
  }
  if (!mappingForm.record_type) {
    mappingModalError.value = 'Record type is required.';
    return;
  }
  const existing = editingMappingId.value ? importMappingsStore.value.find((m) => m.id === editingMappingId.value) : null;
  const nextId = existing ? existing.id : nextNumericId(importMappingsStore.value);
  const autoCode =
    existing?.code ||
    `XLS_${mappingForm.name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 8) || nextId}`;

  const payload: LegacyImportMappingRecord = {
    id: nextId,
    code: autoCode,
    name: mappingForm.name.trim(),
    record_type: mappingForm.record_type as LegacyRecordType,
    performance_form_template_id: mappingForm.performance_form_template_id ? Number(mappingForm.performance_form_template_id) : null,
    header_row: mappingForm.header_row !== '' ? Number(mappingForm.header_row) : null,
    first_data_row: mappingForm.first_data_row !== '' ? Number(mappingForm.first_data_row) : null,
    sheet_name: mappingForm.sheet_name.trim(),
    column_map: mappingForm.column_map.trim() || '{}',
    value_map: mappingForm.value_map.trim() || '{}',
    validation_rules: mappingForm.validation_rules.trim(),
    entity_id: mappingForm.entity_id ? Number(mappingForm.entity_id) : null,
    is_system: mappingForm.is_system,
    status: mappingForm.status,
    state: existing?.state ?? 'active'
  };

  if (existing) {
    const idx = importMappingsStore.value.findIndex((m) => m.id === existing.id);
    if (idx !== -1) importMappingsStore.value[idx] = payload;
    if (drawerMapping.value?.id === existing.id) drawerMapping.value = payload;
    toast.success(`Updated mapping "${payload.name}".`);
  } else {
    importMappingsStore.value.unshift(payload);
    toast.success(`Created mapping "${payload.name}".`);
  }
  showMappingModal.value = false;
}

// ─── Correct Import Row Modal (source_data IMMUTABLE!) ──────────────────────
const showRowModal = ref(false);
const correctingRow = ref<LegacyImportRowRecord | null>(null);
const rowModalError = ref('');
const rowForm = reactive({
  employee_id: '',
  organization_unit_id: '',
  performance_team_id: '',
  mapped_employee_code: '',
  mapped_rating_band: '',
  mapped_score: '',
  correction_note: ''
});

function openCorrectRow(row: LegacyImportRowRecord) {
  correctingRow.value = row;
  rowModalError.value = '';
  const mapped = row.mapped_data ?? {};
  Object.assign(rowForm, {
    employee_id: row.employee_id ? String(row.employee_id) : '',
    organization_unit_id: row.organization_unit_id ? String(row.organization_unit_id) : '',
    performance_team_id: row.performance_team_id ? String(row.performance_team_id) : '',
    mapped_employee_code: mapped.employee_code ?? '',
    mapped_rating_band: mapped.rating_band ?? '',
    mapped_score: mapped.score ?? '',
    correction_note: row.correction_note ?? ''
  });
  showRowModal.value = true;
}

function saveRowCorrection() {
  rowModalError.value = '';
  if (!correctingRow.value) return;
  if (!rowForm.correction_note.trim()) {
    rowModalError.value = 'A correction note documenting the change and authority is required.';
    return;
  }
  const target = correctingRow.value;
  // Never mutate source_data — write mapped_data and correction_note only.
  const nextMapped: Record<string, string> = { ...(target.mapped_data ?? {}) };
  if (rowForm.mapped_employee_code.trim()) nextMapped.employee_code = rowForm.mapped_employee_code.trim();
  if (rowForm.mapped_rating_band.trim()) nextMapped.rating_band = rowForm.mapped_rating_band.trim();
  if (rowForm.mapped_score.trim()) nextMapped.score = rowForm.mapped_score.trim();

  const wasInvalid = target.row_state === 'invalid';
  target.mapped_data = nextMapped;
  target.employee_id = rowForm.employee_id ? Number(rowForm.employee_id) : null;
  target.organization_unit_id = rowForm.organization_unit_id ? Number(rowForm.organization_unit_id) : null;
  target.performance_team_id = rowForm.performance_team_id ? Number(rowForm.performance_team_id) : null;
  target.row_state = 'corrected';
  target.correction_note = rowForm.correction_note.trim();
  target.corrected_by_employee_id = 203;
  target.corrected_at = new Date().toISOString().slice(0, 10);

  if (wasInvalid) {
    const batch = importBatchesStore.value.find((b) => b.id === target.legacy_import_batch_id);
    if (batch && (batch.invalid_row_count ?? 0) > 0) {
      batch.invalid_row_count = (batch.invalid_row_count ?? 1) - 1;
      batch.valid_row_count = (batch.valid_row_count ?? 0) + 1;
    }
  }
  toast.success(`Saved correction on row ${target.source_row_number}. Raw source preserved.`);
  showRowModal.value = false;
}

// ─── Row Action Menus ────────────────────────────────────────────────────────
function getBatchActions(row: LegacyImportBatchRecord): DropdownMenuItem[] {
  const items: DropdownMenuItem[] = [
    { key: 'view', label: 'View Details', icon: Eye, onClick: () => { drawerBatch.value = row; } },
    { key: 'rows', label: 'View Import Rows', icon: ListChecks, onClick: () => viewBatchRows(row) }
  ];
  if (row.batch_state === 'draft') {
    items.push({ key: 'map', label: 'Mark Mapped', icon: ArrowRight, onClick: () => advanceBatch(row, 'mapped') });
  }
  if (row.batch_state === 'mapped') {
    items.push({ key: 'validate', label: 'Validate Batch', icon: Check, onClick: () => advanceBatch(row, 'validated') });
  }
  if (row.batch_state === 'validated') {
    items.push({ key: 'preview', label: 'Open Preview', icon: Eye, onClick: () => advanceBatch(row, 'previewed') });
  }
  if (row.batch_state === 'previewed' || row.batch_state === 'pending_approval') {
    if (!row.is_reconciled) {
      items.push({ key: 'reconcile', label: 'Reconcile Totals', icon: Scale, onClick: () => reconcileBatch(row) });
    }
    if (!row.approved_at) {
      items.push({ key: 'approve', label: 'Approve for Commit', icon: ShieldCheck, onClick: () => approveBatch(row) });
    }
    items.push({ key: 'commit', label: 'Commit Batch', icon: CheckCircle2, onClick: () => advanceBatch(row, 'committed') });
    items.push({ key: 'div-r', divider: true }, { key: 'reject', label: 'Reject Batch', icon: Ban, destructive: true, onClick: () => advanceBatch(row, 'rejected') });
  }
  if (row.batch_state === 'committed') {
    items.push({ key: 'div-rb', divider: true }, { key: 'rollback', label: 'Rollback Batch', icon: RotateCcw, destructive: true, onClick: () => advanceBatch(row, 'rolled_back') });
  }
  return items;
}

function getMappingActions(row: LegacyImportMappingRecord): DropdownMenuItem[] {
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => { drawerMapping.value = row; } },
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => openEditMapping(row) }
  ];
}

function getRowActions(row: LegacyImportRowRecord): DropdownMenuItem[] {
  const items: DropdownMenuItem[] = [
    { key: 'view', label: 'Inspect Row', icon: Eye, onClick: () => { drawerRow.value = row; } }
  ];
  if (row.row_state === 'invalid' || row.row_state === 'pending' || row.row_state === 'corrected') {
    items.push({ key: 'fix', label: 'Correct Mapped Data', icon: Wrench, onClick: () => openCorrectRow(row) });
  }
  if (row.row_state === 'invalid' || row.row_state === 'pending') {
    items.push({ key: 'div-s', divider: true }, { key: 'skip', label: 'Skip Row', icon: X, destructive: true, onClick: () => skipRow(row) });
  }
  return items;
}

const mapEntityFilterOptions = computed(() => [
  { value: 'platform', label: 'Platform Seed (All Entities)' },
  ...getD1EntityOptions()
]);
</script>

<template>
  <div class="d1-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Tabbed hub WITH metrics -> ONE white top card -->
    <section class="d1-card">
      <div class="d1-metrics-grid">
        <MetricCard label="Import Batches" :value="totalBatchesCount" subtext="Migration runs" :icon="FileSpreadsheet" iconTone="brand" :trailing-icon="true" :show-menu="false" />
        <MetricCard label="Committed Rows" :value="committedRowsCount" subtext="Read-only historical rows" :icon="CheckCircle2" iconTone="success" :trailing-icon="true" :show-menu="false" />
        <MetricCard label="Unreconciled Batches" :value="unreconciledBatchesCount" subtext="Awaiting control-total check" :icon="Scale" iconTone="warning" :trailing-icon="true" :show-menu="false" />
        <MetricCard
          label="Invalid Rows"
          :value="totalInvalidRowsCount"
          subtext="Open batches requiring fix"
          :icon="AlertTriangle"
          :iconTone="totalInvalidRowsCount > 0 ? 'error' : 'success'"
          :trailing-icon="true"
          :show-menu="false"
        />
      </div>

      <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" :showCount="true" />
    </section>

    <BaseAlert
      v-if="alertBatchCount > 0"
      type="subtle"
      status="warning"
      title="Batches pending correction or reconciliation"
      :description="`${alertBatchCount} active batch(es) have unverified totals or invalid rows. A batch can only commit after approval and control-total reconciliation.`"
    >
      <template #title-badge>
        <BaseBadge color="warning" size="sm">{{ alertBatchCount }} Pending</BaseBadge>
      </template>
    </BaseAlert>

    <AppDataTable
      :title="activeTab === 'batches' ? 'Migration Batches' : activeTab === 'mappings' ? 'Reusable Column Mappings' : 'Row Validation & Correction Grid'"
      :subtitle="activeTab === 'batches' ? 'Historical spreadsheet runs with approval gates, reconciliation checks, and unit rollback.' : activeTab === 'mappings' ? 'Reusable Excel/CSV column and value translation templates for legacy forms.' : 'Raw source cells remain immutable; corrections update mapped preview data and require a note.'"
      :searchPlaceholder="activeTab === 'batches' ? 'Search batch or file...' : activeTab === 'mappings' ? 'Search mapping or sheet...' : 'Search row, employee, or error...'"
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
      :totalEntries="totalActiveEntries"
      :currentPage="currentPage"
      :perPage="perPage"
      @update:currentPage="currentPage = $event"
      @update:perPage="perPage = $event"
    >
      <template #actions>
        <AppButton v-if="activeTab === 'batches'" variant="primary" size="md" @click="openCreateBatch">
          <template #icon-left><Plus :size="15" /></template>
          Create Batch
        </AppButton>
        <AppButton v-else-if="activeTab === 'mappings'" variant="primary" size="md" @click="openCreateMapping">
          <template #icon-left><Plus :size="15" /></template>
          Create Mapping
        </AppButton>
      </template>

      <template #filter-panel>
        <div v-if="activeTab === 'batches'" class="d1-filter-grid">
          <FormEntitySelect v-model="batchEntityFilter" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :ignore-permission-lock="true" :teleport="true" clearable />
          <FormSelect v-model="batchRecordTypeFilter" label="Record Type" placeholder="Select Type" :options="legacyRecordTypeOptions" :teleport="true" clearable />
          <FormSelect v-model="batchStateFilter" label="Batch State" placeholder="Select State" :options="importBatchStateOptions" :teleport="true" clearable />
          <FormSelect v-model="batchReconFilter" label="Reconciled" placeholder="Select Option" :options="boolOptions" :teleport="true" clearable />
        </div>
        <div v-else-if="activeTab === 'mappings'" class="d1-filter-grid">
          <FormSelect v-model="mapEntityFilter" label="Scope" placeholder="Select Scope" :options="mapEntityFilterOptions" :teleport="true" clearable />
          <FormSelect v-model="mapRecordTypeFilter" label="Record Type" placeholder="Select Type" :options="legacyRecordTypeOptions" :teleport="true" clearable />
          <FormSelect v-model="mapStatusFilter" label="Share Status" placeholder="Select Status" :options="lookupShareStatusOptions" :teleport="true" clearable />
          <FormSelect v-model="mapSystemFilter" label="System Seed" placeholder="Select Option" :options="boolOptions" :teleport="true" clearable />
        </div>
        <div v-else class="d1-filter-grid">
          <FormSelect v-model="rowBatchFilter" label="Import Batch" placeholder="Select Batch" :options="batchSelectOptions" :teleport="true" clearable />
          <FormSelect v-model="rowStateFilter" label="Row Status" placeholder="Select Status" :options="importRowStateOptions" :teleport="true" clearable />
        </div>
      </template>

      <!-- BATCHES TABLE -->
      <div v-if="activeTab === 'batches'" class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('name')">
                <span class="d1-th-inner">
                  Batch Name
                  <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('entity')">Entity</th>
              <th v-if="isColVisible('record_type')" class="d1-th-sortable" @click="handleSort('record_type')">
                <span class="d1-th-inner">
                  Record Type
                  <ArrowUp v-if="sortKey === 'record_type' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'record_type' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('period')">Period</th>
              <th v-if="isColVisible('counts')">Valid / Invalid</th>
              <th v-if="isColVisible('reconciled')">Reconciled</th>
              <th v-if="isColVisible('read_only')">Read-Only</th>
              <th v-if="isColVisible('uploaded')" class="d1-th-sortable" @click="handleSort('uploaded')">
                <span class="d1-th-inner">
                  Uploaded
                  <ArrowUp v-if="sortKey === 'uploaded' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'uploaded' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('batch_state')" class="d1-th-sortable" @click="handleSort('batch_state')">
                <span class="d1-th-inner">
                  Batch State
                  <ArrowUp v-if="sortKey === 'batch_state' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'batch_state' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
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
            <tr v-if="!pagedBatches.length"><td :colspan="visibleColCount" class="d1-empty-row">No import batches match the current filters.</td></tr>
            <tr v-for="row in pagedBatches" :key="row.id" class="d1-row-clickable" @click="drawerBatch = row">
              <td class="d1-td-lead">
                <div class="d1-cell-stack">
                  <span class="d1-cell-primary d1-cell-primary--link">{{ row.name }}</span>
                  <span class="d1-cell-sub">{{ row.code }} · {{ row.source_file_name }}</span>
                </div>
              </td>
              <td v-if="isColVisible('entity')">{{ getD1EntityName(row.entity_id) }}</td>
              <td v-if="isColVisible('record_type')"><BaseBadge color="indigo" size="sm">{{ humanizeCode(row.record_type) }}</BaseBadge></td>
              <td v-if="isColVisible('period')">{{ row.source_period_label || getPeriodLabel(row.performance_period_id) }}</td>
              <td v-if="isColVisible('counts')" class="d1-tabular">
                {{ row.valid_row_count ?? '—' }} / {{ row.invalid_row_count ?? '—' }}
              </td>
              <td v-if="isColVisible('reconciled')">
                <FormToggle :model-value="Boolean(row.is_reconciled)" size="sm" disabled :label="row.is_reconciled ? 'Yes' : 'No'" :aria-label="`Reconciled for ${row.code}`" />
              </td>
              <td v-if="isColVisible('read_only')">
                <FormToggle :model-value="Boolean(row.is_read_only)" size="sm" disabled :label="row.is_read_only ? 'Yes' : 'No'" :aria-label="`Read-only for ${row.code}`" />
              </td>
              <td v-if="isColVisible('uploaded')" class="d1-tabular">{{ row.uploaded_at ? formatDisplayDate(row.uploaded_at) : '—' }}</td>
              <td v-if="isColVisible('batch_state')" @click.stop>
                <BaseBadge clickable :color="getImportBatchColor(row.batch_state)" size="sm" :dot="true" @click="drawerBatch = row">
                  {{ humanizeCode(row.batch_state) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('state')" @click.stop>
                <BaseBadge clickable :color="row.state === 'active' ? 'success' : 'gray'" size="sm" @click="handleBatchActiveStateToggle(row)">
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="getBatchActions(row)" align="right">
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

      <!-- MAPPINGS TABLE -->
      <div v-else-if="activeTab === 'mappings'" class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('name')">
                <span class="d1-th-inner">
                  Mapping Name
                  <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('record_type')" class="d1-th-sortable" @click="handleSort('record_type')">
                <span class="d1-th-inner">
                  Record Type
                  <ArrowUp v-if="sortKey === 'record_type' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'record_type' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('form_template')">Form Template</th>
              <th v-if="isColVisible('sheet')" class="d1-th-sortable" @click="handleSort('sheet')">
                <span class="d1-th-inner">
                  Sheet
                  <ArrowUp v-if="sortKey === 'sheet' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'sheet' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('rows')">Header / Data</th>
              <th v-if="isColVisible('entity')">Scope</th>
              <th v-if="isColVisible('is_system')">System</th>
              <th v-if="isColVisible('status')" class="d1-th-sortable" @click="handleSort('status')">
                <span class="d1-th-inner">
                  Share Status
                  <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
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
            <tr v-if="!pagedMappings.length"><td :colspan="visibleColCount" class="d1-empty-row">No column mappings match the current filters.</td></tr>
            <tr v-for="row in pagedMappings" :key="row.id" class="d1-row-clickable" @click="drawerMapping = row">
              <td class="d1-td-lead">
                <div class="d1-cell-stack">
                  <span class="d1-cell-primary d1-cell-primary--link">{{ row.name }}</span>
                  <span class="d1-cell-sub">{{ row.code }}</span>
                </div>
              </td>
              <td v-if="isColVisible('record_type')"><BaseBadge color="indigo" size="sm">{{ humanizeCode(row.record_type) }}</BaseBadge></td>
              <td v-if="isColVisible('form_template')">{{ getFormTemplateLabel(row.performance_form_template_id) }}</td>
              <td v-if="isColVisible('sheet')">{{ row.sheet_name }}</td>
              <td v-if="isColVisible('rows')" class="d1-tabular">Row {{ row.header_row ?? '—' }} / {{ row.first_data_row ?? '—' }}</td>
              <td v-if="isColVisible('entity')">{{ getD1EntityName(row.entity_id) }}</td>
              <td v-if="isColVisible('is_system')">
                <FormToggle :model-value="Boolean(row.is_system)" size="sm" disabled :label="row.is_system ? 'Yes' : 'No'" :aria-label="`System seed for ${row.code}`" />
              </td>
              <td v-if="isColVisible('status')" @click.stop>
                <BaseBadge clickable :color="getShareStatusColor(row.status)" size="sm" @click="openEditMapping(row)">
                  {{ getShareStatusLabel(row.status) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible('state')" @click.stop>
                <BaseBadge clickable :color="row.state === 'active' ? 'success' : 'gray'" size="sm" @click="handleMappingActiveStateToggle(row)">
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="getMappingActions(row)" align="right">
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

      <!-- IMPORT ROWS TABLE -->
      <div v-else class="d1-table-wrap">
        <table class="d1-table">
          <thead>
            <tr>
              <th class="d1-th-lead d1-th-sortable" @click="handleSort('row')">
                <span class="d1-th-inner">
                  Source Row
                  <ArrowUp v-if="sortKey === 'row' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'row' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th v-if="isColVisible('batch')">Batch</th>
              <th v-if="isColVisible('employee')">Resolved Employee</th>
              <th v-if="isColVisible('source')">Raw Source</th>
              <th v-if="isColVisible('mapped')">Mapped Preview</th>
              <th v-if="isColVisible('validation')">Validation Errors</th>
              <th v-if="isColVisible('created')">Created Ref</th>
              <th v-if="isColVisible('row_state')" class="d1-th-sortable" @click="handleSort('row_state')">
                <span class="d1-th-inner">
                  Status
                  <ArrowUp v-if="sortKey === 'row_state' && sortOrder === 'asc'" :size="16" class="d1-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'row_state' && sortOrder === 'desc'" :size="16" class="d1-sort-icon" />
                </span>
              </th>
              <th class="d1-th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!pagedRows.length"><td :colspan="visibleColCount" class="d1-empty-row">No import rows match the current filters.</td></tr>
            <tr v-for="row in pagedRows" :key="row.id" class="d1-row-clickable" @click="drawerRow = row">
              <td class="d1-td-lead">
                <span class="d1-cell-primary d1-cell-primary--link d1-tabular">Row {{ row.source_row_number }}</span>
              </td>
              <td v-if="isColVisible('batch')" class="d1-tabular">{{ getBatchCode(row.legacy_import_batch_id) }}</td>
              <td v-if="isColVisible('employee')">{{ getD1EmployeeName(row.employee_id) }}</td>
              <td v-if="isColVisible('source')">{{ formatKeyValueSummary(row.source_data) }}</td>
              <td v-if="isColVisible('mapped')">{{ formatKeyValueSummary(row.mapped_data) }}</td>
              <td v-if="isColVisible('validation')">{{ row.validation_errors || '—' }}</td>
              <td v-if="isColVisible('created')">{{ row.created_ref_type ? `${row.created_ref_type} #${row.created_ref_id}` : '—' }}</td>
              <td v-if="isColVisible('row_state')" @click.stop>
                <BaseBadge
                  clickable
                  :color="getImportRowColor(row.row_state)"
                  size="sm"
                  :dot="true"
                  @click="row.row_state === 'invalid' || row.row_state === 'pending' ? openCorrectRow(row) : (drawerRow = row)"
                >
                  {{ humanizeCode(row.row_state) }}
                </BaseBadge>
              </td>
              <td class="d1-td-actions" @click.stop>
                <BaseDropdownMenu :items="getRowActions(row)" align="right">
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

    <!-- BATCH DRAWER -->
    <BaseDrawer v-model:show="isBatchDrawerOpen" position="right" width="640px" :title="drawerBatch?.name || ''">
      <div v-if="drawerBatch" class="d1-drawer-stack">
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Entity</span><span class="d1-kv-value">{{ getD1EntityName(drawerBatch.entity_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Batch State</span><BaseBadge :color="getImportBatchColor(drawerBatch.batch_state)" size="sm" :dot="true">{{ humanizeCode(drawerBatch.batch_state) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Record Type</span><BaseBadge color="indigo" size="sm">{{ humanizeCode(drawerBatch.record_type) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Mapping</span><span class="d1-kv-value">{{ getMappingName(drawerBatch.legacy_import_mapping_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Period</span><span class="d1-kv-value">{{ drawerBatch.source_period_label || getPeriodLabel(drawerBatch.performance_period_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Source File</span><span class="d1-kv-value">{{ drawerBatch.source_file_name }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Source Rows</span><span class="d1-kv-value d1-tabular">{{ drawerBatch.source_row_count ?? '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Valid / Invalid</span><span class="d1-kv-value d1-tabular">{{ drawerBatch.valid_row_count ?? '—' }} / {{ drawerBatch.invalid_row_count ?? '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Imported Rows</span><span class="d1-kv-value d1-tabular">{{ drawerBatch.imported_row_count ?? '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Source Total</span><span class="d1-kv-value d1-tabular">{{ formatTotal(drawerBatch.source_total) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Imported Total</span><span class="d1-kv-value d1-tabular">{{ formatTotal(drawerBatch.imported_total) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Reconciled</span><span class="d1-kv-value"><FormToggle :model-value="Boolean(drawerBatch.is_reconciled)" size="sm" disabled :label="drawerBatch.is_reconciled ? 'Yes' : 'No'" /></span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Read-Only History</span><span class="d1-kv-value"><FormToggle :model-value="Boolean(drawerBatch.is_read_only)" size="sm" disabled :label="drawerBatch.is_read_only ? 'Yes' : 'No'" /></span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Counts for Escalation</span><span class="d1-kv-value"><FormToggle :model-value="Boolean(drawerBatch.counts_for_escalation)" size="sm" disabled :label="drawerBatch.counts_for_escalation ? 'Yes' : 'No'" /></span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Uploaded By</span><span class="d1-kv-value">{{ getD1EmployeeName(drawerBatch.uploaded_by_employee_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Uploaded At</span><span class="d1-kv-value d1-tabular">{{ drawerBatch.uploaded_at ? formatDisplayDate(drawerBatch.uploaded_at) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Validated At</span><span class="d1-kv-value d1-tabular">{{ drawerBatch.validated_at ? formatDisplayDate(drawerBatch.validated_at) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Approved At</span><span class="d1-kv-value d1-tabular">{{ drawerBatch.approved_at ? formatDisplayDate(drawerBatch.approved_at) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Approved By</span><span class="d1-kv-value">{{ getD1EmployeeName(drawerBatch.approved_by_employee_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Committed At</span><span class="d1-kv-value d1-tabular">{{ drawerBatch.committed_at ? formatDisplayDate(drawerBatch.committed_at) : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Rolled Back At</span><span class="d1-kv-value d1-tabular">{{ drawerBatch.rolled_back_at ? formatDisplayDate(drawerBatch.rolled_back_at) : '—' }}</span></div>
        </div>
        <div v-if="drawerBatch.validation_report" class="d1-subcard">
          <span class="d1-kv-label">Validation Report</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerBatch.validation_report }}</p>
        </div>
        <div v-if="drawerBatch.reconciliation_report" class="d1-subcard">
          <span class="d1-kv-label">Reconciliation Report</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerBatch.reconciliation_report }}</p>
        </div>
      </div>
      <template #footer>
        <div v-if="drawerBatch" class="d1-drawer-footer">
          <AppButton variant="secondary-gray" size="md" @click="viewBatchRows(drawerBatch)">View Rows</AppButton>
          <AppButton v-if="drawerBatch.batch_state === 'draft'" variant="primary" size="md" @click="advanceBatch(drawerBatch, 'mapped')">Submit</AppButton>
          <AppButton v-else-if="drawerBatch.batch_state === 'mapped'" variant="primary" size="md" @click="advanceBatch(drawerBatch, 'validated')">Submit</AppButton>
          <AppButton v-else-if="drawerBatch.batch_state === 'validated'" variant="primary" size="md" @click="advanceBatch(drawerBatch, 'previewed')">Submit</AppButton>
          <template v-else-if="drawerBatch.batch_state === 'previewed' || drawerBatch.batch_state === 'pending_approval'">
            <AppButton v-if="!drawerBatch.is_reconciled" variant="secondary-gray" size="md" @click="reconcileBatch(drawerBatch)">Reconcile</AppButton>
            <AppButton v-if="!drawerBatch.approved_at" variant="secondary-gray" size="md" @click="approveBatch(drawerBatch)">Approve</AppButton>
            <AppButton variant="primary" size="md" @click="advanceBatch(drawerBatch, 'committed')">Submit</AppButton>
          </template>
          <AppButton v-else-if="drawerBatch.batch_state === 'committed'" variant="destructive" size="md" @click="advanceBatch(drawerBatch, 'rolled_back')">Rollback Batch</AppButton>
        </div>
      </template>
    </BaseDrawer>

    <!-- MAPPING DRAWER -->
    <BaseDrawer v-model:show="isMappingDrawerOpen" position="right" width="640px" :title="drawerMapping?.name || ''">
      <div v-if="drawerMapping" class="d1-drawer-stack">
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Scope</span><span class="d1-kv-value">{{ getD1EntityName(drawerMapping.entity_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Record Type</span><BaseBadge color="indigo" size="sm">{{ humanizeCode(drawerMapping.record_type) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Share Status</span><BaseBadge :color="getShareStatusColor(drawerMapping.status)" size="sm">{{ getShareStatusLabel(drawerMapping.status) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Form Template</span><span class="d1-kv-value">{{ getFormTemplateLabel(drawerMapping.performance_form_template_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Worksheet</span><span class="d1-kv-value">{{ drawerMapping.sheet_name }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Header / First Data Row</span><span class="d1-kv-value d1-tabular">Row {{ drawerMapping.header_row ?? '—' }} / {{ drawerMapping.first_data_row ?? '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">System Seed</span><span class="d1-kv-value"><FormToggle :model-value="Boolean(drawerMapping.is_system)" size="sm" disabled :label="drawerMapping.is_system ? 'Yes' : 'No'" /></span></div>
        </div>
        <div class="d1-subcard">
          <span class="d1-kv-label">Column Map</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerMapping.column_map }}</p>
        </div>
        <div class="d1-subcard">
          <span class="d1-kv-label">Value Map</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerMapping.value_map || '{}' }}</p>
        </div>
        <div v-if="drawerMapping.validation_rules" class="d1-subcard">
          <span class="d1-kv-label">Validation Rules</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerMapping.validation_rules }}</p>
        </div>
      </div>
      <template #footer>
        <div v-if="drawerMapping" class="d1-drawer-footer">
          <AppButton variant="primary" size="md" @click="openEditMapping(drawerMapping)">Edit Mapping</AppButton>
        </div>
      </template>
    </BaseDrawer>

    <!-- IMPORT ROW DRAWER (Immutable source_data vs mapped_data) -->
    <BaseDrawer v-model:show="isRowDrawerOpen" position="right" width="640px" :title="drawerRow ? `${getBatchCode(drawerRow.legacy_import_batch_id)} · Row ${drawerRow.source_row_number}` : ''">
      <div v-if="drawerRow" class="d1-drawer-stack">
        <div class="d1-kv-grid">
          <div class="d1-kv-item"><span class="d1-kv-label">Batch</span><span class="d1-kv-value">{{ getBatchName(drawerRow.legacy_import_batch_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Row Status</span><BaseBadge :color="getImportRowColor(drawerRow.row_state)" size="sm" :dot="true">{{ humanizeCode(drawerRow.row_state) }}</BaseBadge></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Resolved Employee</span><span class="d1-kv-value">{{ getD1EmployeeName(drawerRow.employee_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Organization Unit</span><span class="d1-kv-value">{{ getD1UnitName(drawerRow.organization_unit_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Performance Team</span><span class="d1-kv-value">{{ getTeamName(drawerRow.performance_team_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Created Record</span><span class="d1-kv-value">{{ drawerRow.created_ref_type ? `${drawerRow.created_ref_type} #${drawerRow.created_ref_id}` : '—' }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Corrected By</span><span class="d1-kv-value">{{ getD1EmployeeName(drawerRow.corrected_by_employee_id) }}</span></div>
          <div class="d1-kv-item"><span class="d1-kv-label">Corrected At</span><span class="d1-kv-value d1-tabular">{{ drawerRow.corrected_at ? formatDisplayDate(drawerRow.corrected_at) : '—' }}</span></div>
        </div>
        <div class="d1-subcard">
          <span class="d1-kv-label">Raw Source Data (Immutable)</span>
          <div class="d1-kv-grid">
            <div v-for="(val, colKey) in drawerRow.source_data" :key="colKey" class="d1-kv-item">
              <span class="d1-kv-label">Column {{ colKey }}</span>
              <span class="d1-kv-value">{{ val }}</span>
            </div>
          </div>
        </div>
        <div v-if="drawerRow.mapped_data" class="d1-subcard">
          <span class="d1-kv-label">Mapped Preview Data</span>
          <div class="d1-kv-grid">
            <div v-for="(val, fieldKey) in drawerRow.mapped_data" :key="fieldKey" class="d1-kv-item">
              <span class="d1-kv-label">{{ humanizeCode(String(fieldKey)) }}</span>
              <span class="d1-kv-value">{{ val }}</span>
            </div>
          </div>
        </div>
        <div v-if="drawerRow.validation_errors" class="d1-subcard">
          <span class="d1-kv-label">Validation Errors</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerRow.validation_errors }}</p>
        </div>
        <div v-if="drawerRow.correction_note" class="d1-subcard">
          <span class="d1-kv-label">Correction Note</span>
          <p class="d1-hero-sub" style="margin: 0">{{ drawerRow.correction_note }}</p>
        </div>
      </div>
      <template #footer>
        <div v-if="drawerRow" class="d1-drawer-footer">
          <AppButton v-if="drawerRow.row_state === 'invalid' || drawerRow.row_state === 'pending'" variant="secondary-gray" size="md" @click="skipRow(drawerRow)">Skip Row</AppButton>
          <AppButton v-if="drawerRow.row_state === 'invalid' || drawerRow.row_state === 'pending' || drawerRow.row_state === 'corrected'" variant="primary" size="md" @click="openCorrectRow(drawerRow)">Correct Mapped Data</AppButton>
        </div>
      </template>
    </BaseDrawer>

    <!-- REGISTER BATCH MODAL (4 required fields, zero Code input) -->
    <QuickCreateModal
      v-model:show="showBatchModal"
      title="Create Batch"
      width="md"
      :show-expand-button="false"
      @save="saveBatchModal"
      @cancel="showBatchModal = false"
    >
      <div class="d1-modal-stack">
        <BaseAlert v-if="batchModalError" type="subtle" status="error" :title="batchModalError" />
        <div class="d1-modal-grid">
          <FormEntitySelect v-model="batchForm.entity_id" label="Entity" placeholder="Select Entity" :options="getD1EntityOptions()" :ignore-permission-lock="true" :teleport="true" required />
          <FormInput v-model="batchForm.name" label="Batch Name" required />
          <FormSelect v-model="batchForm.legacy_import_mapping_id" label="Column Mapping" placeholder="Select Mapping" :options="mappingSelectOptions" :teleport="true" required />
          <FormInput v-model="batchForm.source_file_name" label="Source File Name" required />
          <FormSelect v-model="batchForm.performance_period_id" label="Performance Period" placeholder="Select Period" :options="periodOptions" :teleport="true" clearable />
          <FormInput v-model="batchForm.source_period_label" label="Source Period Label" />
          <FormInput v-model="batchForm.source_row_count" type="number" label="Source Row Count" />
          <FormInput v-model="batchForm.source_total" type="number" label="Source Control Total" />
          <FormCheckbox v-model="batchForm.is_read_only" label="Read-Only History" description="Prevent re-scoring or edits after import" />
          <FormCheckbox v-model="batchForm.counts_for_escalation" label="Counts for Escalation" description="Include in escalation window rules" />
        </div>
      </div>
    </QuickCreateModal>

    <!-- CREATE / EDIT MAPPING MODAL (2 required fields, zero Code input, zero FormTextarea) -->
    <QuickCreateModal
      v-model:show="showMappingModal"
      :title="editingMappingId ? 'Edit Column Mapping' : 'Create Column Mapping'"
      width="md"
      :show-expand-button="false"
      @save="saveMappingModal"
      @cancel="showMappingModal = false"
    >
      <div class="d1-modal-stack">
        <BaseAlert v-if="mappingModalError" type="subtle" status="error" :title="mappingModalError" />
        <div class="d1-modal-grid">
          <FormInput v-model="mappingForm.name" label="Mapping Name" required />
          <FormSelect v-model="mappingForm.record_type" label="Record Type" placeholder="Select Type" :options="legacyRecordTypeOptions" :teleport="true" required />
          <FormEntitySelect v-model="mappingForm.entity_id" label="Entity Scope" placeholder="Platform Seed (All)" :options="getD1EntityOptions()" :ignore-permission-lock="true" :teleport="true" clearable />
          <FormSelect v-model="mappingForm.performance_form_template_id" label="Form Template" placeholder="Select Template" :options="formTemplateOptions" :teleport="true" clearable />
          <FormInput v-model="mappingForm.sheet_name" label="Worksheet Name" required />
          <FormSelect v-model="mappingForm.status" label="Share Status" placeholder="Select Status" :options="lookupShareStatusOptions" :teleport="true" />
          <FormInput v-model="mappingForm.header_row" type="number" label="Header Row" />
          <FormInput v-model="mappingForm.first_data_row" type="number" label="First Data Row" />
          <FormInput v-model="mappingForm.column_map" label="Column Map (JSON)" class="d1-span-2" />
          <FormInput v-model="mappingForm.value_map" label="Value Map (JSON)" class="d1-span-2" />
          <FormInput v-model="mappingForm.validation_rules" label="Validation Rules" class="d1-span-2" />
          <FormCheckbox v-model="mappingForm.is_system" label="System Seed Row" description="Platform-provided reusable mapping" class="d1-span-2" />
        </div>
      </div>
    </QuickCreateModal>

    <!-- CORRECT IMPORT ROW MODAL (source_data shown read-only, writes mapped_data + correction_note) -->
    <QuickCreateModal
      v-model:show="showRowModal"
      :title="correctingRow ? `Correct Row ${correctingRow.source_row_number}` : 'Correct Row'"
      width="md"
      :show-expand-button="false"
      @save="saveRowCorrection"
      @cancel="showRowModal = false"
    >
      <div v-if="correctingRow" class="d1-modal-stack">
        <BaseAlert v-if="rowModalError" type="subtle" status="error" :title="rowModalError" />
        <div class="d1-subcard">
          <span class="d1-kv-label">Raw Source Data (Immutable)</span>
          <div class="d1-kv-grid">
            <div v-for="(val, colKey) in correctingRow.source_data" :key="colKey" class="d1-kv-item">
              <span class="d1-kv-label">Column {{ colKey }}</span>
              <span class="d1-kv-value">{{ val }}</span>
            </div>
          </div>
        </div>
        <div class="d1-modal-grid">
          <FormSelect v-model="rowForm.employee_id" label="Resolved Employee" placeholder="Select Employee" :options="employeeOptions" :teleport="true" clearable />
          <FormSelect v-model="rowForm.organization_unit_id" label="Organization Unit" placeholder="Select Unit" :options="unitOptions" :teleport="true" clearable />
          <FormSelect v-model="rowForm.performance_team_id" label="Performance Team" placeholder="Select Team" :options="teamOptions" :teleport="true" clearable />
          <FormInput v-model="rowForm.mapped_employee_code" label="Mapped Employee Code" />
          <FormInput v-model="rowForm.mapped_rating_band" label="Mapped Rating Band" />
          <FormInput v-model="rowForm.mapped_score" label="Mapped Score" />
          <FormInput v-model="rowForm.correction_note" label="Correction Note" class="d1-span-2" required />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped src="./d1Styles.css"></style>
