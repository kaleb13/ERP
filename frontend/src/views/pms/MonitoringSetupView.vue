<script setup lang="ts">
import { computed, onActivated, onDeactivated, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Plus,
  Activity,
  Clock,
  FileText,
  Sliders,
  ArrowUp,
  ArrowDown,
  MoreVertical,
  Eye,
  Edit2,
  CopyPlus,
  Power,
  Trash2
} from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormColorPicker from '../../components/common/forms/FormColorPicker.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import {
  statusBandsStore,
  reviewCadenceRulesStore,
  performanceFormTemplatesStore,
  performanceFormColumnsStore,
  evaluationSchemeScopesStore,
  monitoringEvaluationSchemesCatalog,
  pmsEntitiesCatalog,
  pmsFrameworksCatalog,
  pmsScorecardLevelsCatalog,
  pmsOrgUnitsCatalog,
  pmsJobPositionsCatalog,
  bandColourOptions,
  formPurposeOptions,
  templateGovernanceOptions,
  positionCategoryOptions,
  reviewLevelOptions,
  reviewCadenceOptions,
  resolveBandBadgeColor,
  getBandColourLabel,
  getFormPurposeLabel,
  getFormPurposeBadgeColor,
  getTemplateGovernanceLabel,
  getTemplateGovernanceBadgeColor,
  getPositionCategoryLabel,
  getPositionCategoryBadgeColor,
  isFrameworkLocked,
  getTemplateColumns,
  isFormTemplateUsed,
  getScorecardLevelLabel,
  getEvaluationSchemeById,
  getJobPositionById,
  getEntityById,
  getFrameworkById,
  getReviewLevelLabel,
  getReviewCadenceLabel,
  syncMonitoringCatalogs,
  nextStatusBandId,
  nextSchemeScopeId,
  type StatusBandRecord,
  type ReviewCadenceRuleRecord,
  type PerformanceFormTemplateRecord,
  type EvaluationSchemeScopeRecord,
  type FormPurposeType,
  type GovernanceStatusType,
  type PositionCategoryType
} from './monitoringSetupData';
import { getOrgUnitRefById } from './scorecardData';
import type { ReviewLevelType, ReviewCadenceType } from './performanceReviewData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();

type SetupTabKey = 'bands' | 'cadence' | 'templates' | 'scopes';

function parseTabQuery(val: unknown): SetupTabKey {
  if (val === 'cadence' || val === 'templates' || val === 'scopes') return val;
  return 'bands';
}

const activeTab = ref<SetupTabKey>(parseTabQuery(route.query.tab));

const isViewActive = ref(true);

onActivated(() => {
  isViewActive.value = true;
  if (route.path === '/pms/monitoring-setup') {
    activeTab.value = parseTabQuery(route.query.tab);
  }
});

onDeactivated(() => {
  isViewActive.value = false;
  inspectedCadenceId.value = null;
  inspectedTemplateId.value = null;
  bandModal.open = false;
  scopeModal.open = false;
});

watch(
  () => route.query.tab,
  (val) => {
    if (!isViewActive.value || route.path !== '/pms/monitoring-setup') return;
    activeTab.value = parseTabQuery(val);
  }
);

watch(activeTab, (tab) => {
  if (!isViewActive.value || route.path !== '/pms/monitoring-setup') return;
  if (route.query.tab !== tab) {
    router.replace({ query: { ...route.query, tab } });
  }
});

const setupTabs = computed<TabItem<SetupTabKey>[]>(() => [
  { id: 'bands', label: 'Status Bands', icon: Activity, count: statusBandsStore.value.length },
  { id: 'cadence', label: 'Cadence Rules', icon: Clock, count: reviewCadenceRulesStore.value.length },
  {
    id: 'templates',
    label: 'Form Templates',
    icon: FileText,
    count: performanceFormTemplatesStore.value.length
  },
  {
    id: 'scopes',
    label: 'Scheme Scopes',
    icon: Sliders,
    count: evaluationSchemeScopesStore.value.length
  }
]);

// ─── Shared Dropdown Option Lists ────────────────────────────────────────────

const frameworkOptions = computed(() =>
  pmsFrameworksCatalog.value.map((f) => ({ value: String(f.id), label: f.name }))
);

const unlockedFrameworkOptions = computed(() =>
  pmsFrameworksCatalog.value
    .filter((f) => !f.locked_at)
    .map((f) => ({ value: String(f.id), label: f.name }))
);

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const stateOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

// ═════════════════════════════════════════════════════════════════════════════
// TAB 1: STATUS BANDS
// ═════════════════════════════════════════════════════════════════════════════

const bandSearch = ref('');
const bandFwFilter = ref('');
const bandColourFilter = ref('');
const bandStateFilter = ref<'active' | 'inactive' | ''>('');
const bandSort = ref('order');
const bandSortOrder = ref<'asc' | 'desc'>('asc');
const bandPage = ref(1);
const bandPerPage = ref(10);
const selectedBandIds = ref<number[]>([]);

const bandColumns = ref<ColumnDef[]>([
  { key: 'band', label: 'Band', visible: true, sortable: true, hideable: false },
  { key: 'framework', label: 'Framework', visible: true, sortable: true },
  { key: 'floor', label: 'Floor (%)', visible: true, sortable: true },
  { key: 'colour', label: 'Traffic Light', visible: true, sortable: false },
  { key: 'alert', label: 'Triggers Alert', visible: true, sortable: false },
  { key: 'order', label: 'Order', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const bandSortOptions: SortOption[] = [
  { key: 'order', label: 'Order' },
  { key: 'name', label: 'Band' },
  { key: 'framework', label: 'Framework' },
  { key: 'floor', label: 'Floor (%)' }
];

const bandFilterCount = computed(() => {
  let c = 0;
  if (bandFwFilter.value) c += 1;
  if (bandColourFilter.value) c += 1;
  if (bandStateFilter.value) c += 1;
  return c;
});

function resetBandFilters() {
  bandSearch.value = '';
  bandFwFilter.value = '';
  bandColourFilter.value = '';
  bandStateFilter.value = '';
  bandPage.value = 1;
}

const filteredBands = computed(() => {
  const q = bandSearch.value.trim().toLowerCase();
  const list = statusBandsStore.value.filter((b) => {
    if (bandFwFilter.value && b.performance_framework_id !== Number(bandFwFilter.value)) {
      return false;
    }
    if (bandColourFilter.value && b.colour !== bandColourFilter.value) return false;
    if (bandStateFilter.value && b.state !== bandStateFilter.value) return false;
    if (q) {
      const fw = getFrameworkById(b.performance_framework_id)?.name ?? '';
      if (!`${b.name} ${b.code} ${fw}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });
  return [...list].sort((a, b) => {
    const dir = bandSortOrder.value === 'asc' ? 1 : -1;
    if (bandSort.value === 'floor') {
      return (a.min_achievement_percent - b.min_achievement_percent) * dir;
    }
    if (bandSort.value === 'order') {
      return (a.order - b.order || b.min_achievement_percent - a.min_achievement_percent) * dir;
    }
    if (bandSort.value === 'framework') {
      const fa = getFrameworkById(a.performance_framework_id)?.name ?? '';
      const fb = getFrameworkById(b.performance_framework_id)?.name ?? '';
      return fa.localeCompare(fb) * dir;
    }
    return a.name.localeCompare(b.name) * dir;
  });
});

const paginatedBands = computed(() => {
  const start = (bandPage.value - 1) * bandPerPage.value;
  return filteredBands.value.slice(start, start + bandPerPage.value);
});

// Status Band QuickCreateModal
const bandModal = reactive({
  open: false,
  editId: null as number | null,
  performance_framework_id: '',
  code: '',
  name: '',
  min_achievement_percent: '',
  colour: '',
  triggers_alert: false,
  order: '',
  error: ''
});

function openBandModal(row: StatusBandRecord | null) {
  bandModal.error = '';
  if (row) {
    if (isFrameworkLocked(row.performance_framework_id)) {
      toast.error('Locked framework versions cannot modify status bands.');
      return;
    }
    bandModal.editId = row.id;
    bandModal.performance_framework_id = String(row.performance_framework_id);
    bandModal.code = row.code;
    bandModal.name = row.name;
    bandModal.min_achievement_percent = String(row.min_achievement_percent);
    bandModal.colour = row.colour;
    bandModal.triggers_alert = row.triggers_alert;
    bandModal.order = String(row.order);
  } else {
    bandModal.editId = null;
    bandModal.performance_framework_id = '';
    bandModal.code = '';
    bandModal.name = '';
    bandModal.min_achievement_percent = '';
    bandModal.colour = '';
    bandModal.triggers_alert = false;
    bandModal.order = '';
  }
  bandModal.open = true;
}

function submitBandModal() {
  bandModal.error = '';
  const fwId = Number(bandModal.performance_framework_id);
  const code = bandModal.code.trim().toUpperCase();
  const name = bandModal.name.trim();
  const floor = Number(bandModal.min_achievement_percent);

  if (!fwId || !code || !name || bandModal.min_achievement_percent === '' || !bandModal.colour) {
    bandModal.error = 'Framework, code, name, floor percentage, and colour are required.';
    return;
  }
  if (isFrameworkLocked(fwId)) {
    bandModal.error = 'Selected framework version is locked.';
    return;
  }
  if (!Number.isFinite(floor) || floor < 0 || floor > 200) {
    bandModal.error = 'Floor percentage must be between 0 and 200.';
    return;
  }

  const dupThreshold = statusBandsStore.value.find(
    (b) =>
      b.id !== bandModal.editId &&
      b.performance_framework_id === fwId &&
      Math.abs(b.min_achievement_percent - floor) < 0.001
  );
  if (dupThreshold) {
    bandModal.error = 'Another band on this framework already uses that floor percentage.';
    return;
  }

  const dupCode = statusBandsStore.value.find(
    (b) => b.id !== bandModal.editId && b.performance_framework_id === fwId && b.code === code
  );
  if (dupCode) {
    bandModal.error = 'Another band on this framework already uses that code.';
    return;
  }

  const orderNum =
    bandModal.order && Number.isFinite(Number(bandModal.order))
      ? Number(bandModal.order)
      : statusBandsStore.value.filter((b) => b.performance_framework_id === fwId).length + 1;

  if (bandModal.editId !== null) {
    const target = statusBandsStore.value.find((b) => b.id === bandModal.editId);
    if (target) {
      target.performance_framework_id = fwId;
      target.code = code;
      target.name = name;
      target.min_achievement_percent = floor;
      target.colour = bandModal.colour;
      target.badge_color = resolveBandBadgeColor(bandModal.colour);
      target.triggers_alert = bandModal.triggers_alert;
      target.order = orderNum;
    }
    toast.success('Status band updated.');
  } else {
    statusBandsStore.value.push({
      id: nextStatusBandId(),
      performance_framework_id: fwId,
      code,
      name,
      min_achievement_percent: floor,
      colour: bandModal.colour,
      badge_color: resolveBandBadgeColor(bandModal.colour),
      triggers_alert: bandModal.triggers_alert,
      order: orderNum,
      state: 'active'
    });
    toast.success('Status band created.');
  }

  syncMonitoringCatalogs();
  bandModal.open = false;
}

function getBandActionItems(row: StatusBandRecord): DropdownMenuItem[] {
  const locked = isFrameworkLocked(row.performance_framework_id);
  return [
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: locked,
      onClick: () => openBandModal(row)
    },
    { key: 'div', divider: true },
    {
      key: 'toggle',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: Power,
      disabled: locked,
      onClick: async () => {
        if (locked) {
          toast.error('Locked framework versions cannot modify status bands.');
          return;
        }
        const ok = await (row.state === 'active' ? confirmDeactivate : confirmActivate)({
          entityType: 'Status Band',
          entityName: `${row.name} (${row.code})`
        });
        if (!ok) return;
        row.state = row.state === 'active' ? 'inactive' : 'active';
        syncMonitoringCatalogs();
        toast.info(`Status band marked ${row.state}.`);
      }
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: locked,
      onClick: async () => {
        if (locked) {
          toast.error('Locked framework versions cannot delete status bands.');
          return;
        }
        const ok = await confirmDelete({
          entityType: 'Status Band',
          entityName: `${row.name} (${row.code})`
        });
        if (!ok) return;
        statusBandsStore.value = statusBandsStore.value.filter((b) => b.id !== row.id);
        selectedBandIds.value = selectedBandIds.value.filter((id) => id !== row.id);
        syncMonitoringCatalogs();
        toast.success('Status band deleted.');
      }
    }
  ];
}

// ═════════════════════════════════════════════════════════════════════════════
// TAB 2: REVIEW CADENCE RULES
// ═════════════════════════════════════════════════════════════════════════════

const cadenceSearch = ref('');
const cadenceFwFilter = ref('');
const cadenceLevelFilter = ref<ReviewLevelType | ''>('');
const cadenceFreqFilter = ref<ReviewCadenceType | ''>('');
const cadenceStateFilter = ref<'active' | 'inactive' | ''>('');
const cadenceSort = ref('order');
const cadenceSortOrder = ref<'asc' | 'desc'>('asc');
const cadencePage = ref(1);
const cadencePerPage = ref(10);
const selectedCadenceIds = ref<number[]>([]);
const inspectedCadenceId = ref<number | null>(null);

const cadenceColumns = ref<ColumnDef[]>([
  { key: 'rule', label: 'Rule', visible: true, sortable: true, hideable: false },
  { key: 'framework', label: 'Framework', visible: true, sortable: true },
  { key: 'tier', label: 'Plan Tier', visible: true, sortable: false },
  { key: 'review_level', label: 'Review Body', visible: true, sortable: true },
  { key: 'cadence', label: 'Cadence', visible: true, sortable: true },
  { key: 'rates', label: 'Rates', visible: true, sortable: false },
  { key: 'report', label: 'Report Due', visible: true, sortable: false },
  { key: 'mandatory', label: 'Mandatory', visible: true, sortable: false },
  { key: 'state', label: 'State', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const cadenceSortOptions: SortOption[] = [
  { key: 'order', label: 'Order' },
  { key: 'name', label: 'Rule' },
  { key: 'framework', label: 'Framework' },
  { key: 'cadence', label: 'Cadence' }
];

const cadenceFilterCount = computed(() => {
  let c = 0;
  if (cadenceFwFilter.value) c += 1;
  if (cadenceLevelFilter.value) c += 1;
  if (cadenceFreqFilter.value) c += 1;
  if (cadenceStateFilter.value) c += 1;
  return c;
});

function resetCadenceFilters() {
  cadenceSearch.value = '';
  cadenceFwFilter.value = '';
  cadenceLevelFilter.value = '';
  cadenceFreqFilter.value = '';
  cadenceStateFilter.value = '';
  cadencePage.value = 1;
}

const filteredCadenceRules = computed(() => {
  const q = cadenceSearch.value.trim().toLowerCase();
  const list = reviewCadenceRulesStore.value.filter((r) => {
    if (cadenceFwFilter.value && r.performance_framework_id !== Number(cadenceFwFilter.value)) {
      return false;
    }
    if (cadenceLevelFilter.value && r.review_level !== cadenceLevelFilter.value) return false;
    if (cadenceFreqFilter.value && r.cadence !== cadenceFreqFilter.value) return false;
    if (cadenceStateFilter.value && r.state !== cadenceStateFilter.value) return false;
    if (q) {
      const fw = getFrameworkById(r.performance_framework_id)?.name ?? '';
      if (!`${r.name} ${r.code} ${fw}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });
  return [...list].sort((a, b) => {
    const dir = cadenceSortOrder.value === 'asc' ? 1 : -1;
    if (cadenceSort.value === 'order') return (a.order - b.order) * dir;
    if (cadenceSort.value === 'framework') {
      const fa = getFrameworkById(a.performance_framework_id)?.name ?? '';
      const fb = getFrameworkById(b.performance_framework_id)?.name ?? '';
      return fa.localeCompare(fb) * dir;
    }
    if (cadenceSort.value === 'cadence') return a.cadence.localeCompare(b.cadence) * dir;
    return a.name.localeCompare(b.name) * dir;
  });
});

const paginatedCadenceRules = computed(() => {
  const start = (cadencePage.value - 1) * cadencePerPage.value;
  return filteredCadenceRules.value.slice(start, start + cadencePerPage.value);
});

const inspectedCadenceRule = computed(() =>
  inspectedCadenceId.value === null
    ? null
    : reviewCadenceRulesStore.value.find((r) => r.id === inspectedCadenceId.value) ?? null
);

function getCadenceActionItems(row: ReviewCadenceRuleRecord): DropdownMenuItem[] {
  const locked = isFrameworkLocked(row.performance_framework_id);
  return [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => {
        inspectedCadenceId.value = row.id;
      }
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => router.push(`/pms/monitoring-setup/cadence-rules/${row.id}/edit`)
    },
    { key: 'div', divider: true },
    {
      key: 'toggle',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: Power,
      disabled: locked,
      onClick: async () => {
        if (locked) {
          toast.error('Locked framework versions cannot modify cadence rules.');
          return;
        }
        const ok = await (row.state === 'active' ? confirmDeactivate : confirmActivate)({
          entityType: 'Cadence Rule',
          entityName: row.name
        });
        if (!ok) return;
        row.state = row.state === 'active' ? 'inactive' : 'active';
        syncMonitoringCatalogs();
        toast.info(`Cadence rule marked ${row.state}.`);
      }
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: locked,
      onClick: async () => {
        if (locked) {
          toast.error('Locked framework versions cannot delete cadence rules.');
          return;
        }
        const ok = await confirmDelete({
          entityType: 'Cadence Rule',
          entityName: row.name
        });
        if (!ok) return;
        reviewCadenceRulesStore.value = reviewCadenceRulesStore.value.filter(
          (r) => r.id !== row.id
        );
        selectedCadenceIds.value = selectedCadenceIds.value.filter((id) => id !== row.id);
        syncMonitoringCatalogs();
        toast.success('Cadence rule deleted.');
      }
    }
  ];
}

// ═════════════════════════════════════════════════════════════════════════════
// TAB 3: FORM TEMPLATES (PerformanceFormTemplate + PerformanceFormColumn)
// ═════════════════════════════════════════════════════════════════════════════

const tplSearch = ref('');
const tplFwFilter = ref('');
const tplPurposeFilter = ref<FormPurposeType | ''>('');
const tplStatusFilter = ref<GovernanceStatusType | ''>('');
const tplStateFilter = ref<'active' | 'inactive' | ''>('');
const tplSort = ref('name');
const tplSortOrder = ref<'asc' | 'desc'>('asc');
const tplPage = ref(1);
const tplPerPage = ref(10);
const selectedTplIds = ref<number[]>([]);
const inspectedTemplateId = ref<number | null>(null);

const tplColumns = ref<ColumnDef[]>([
  { key: 'template', label: 'Template', visible: true, sortable: true, hideable: false },
  { key: 'purpose', label: 'Purpose', visible: true, sortable: true },
  { key: 'framework', label: 'Framework', visible: true, sortable: true },
  { key: 'tier', label: 'Tier', visible: true, sortable: false },
  { key: 'cols', label: 'Columns', visible: true, sortable: false },
  { key: 'effective', label: 'Effective', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const tplSortOptions: SortOption[] = [
  { key: 'name', label: 'Template' },
  { key: 'purpose', label: 'Purpose' },
  { key: 'framework', label: 'Framework' },
  { key: 'effective', label: 'Effective' },
  { key: 'status', label: 'Status' }
];

const tplFilterCount = computed(() => {
  let c = 0;
  if (tplFwFilter.value) c += 1;
  if (tplPurposeFilter.value) c += 1;
  if (tplStatusFilter.value) c += 1;
  if (tplStateFilter.value) c += 1;
  return c;
});

function resetTplFilters() {
  tplSearch.value = '';
  tplFwFilter.value = '';
  tplPurposeFilter.value = '';
  tplStatusFilter.value = '';
  tplStateFilter.value = '';
  tplPage.value = 1;
}

const filteredTemplates = computed(() => {
  const q = tplSearch.value.trim().toLowerCase();
  const list = performanceFormTemplatesStore.value.filter((t) => {
    if (tplFwFilter.value && t.performance_framework_id !== Number(tplFwFilter.value)) {
      return false;
    }
    if (tplPurposeFilter.value && t.purpose !== tplPurposeFilter.value) return false;
    if (tplStatusFilter.value && t.governance_status !== tplStatusFilter.value) return false;
    if (tplStateFilter.value && t.state !== tplStateFilter.value) return false;
    if (q) {
      const fw = t.performance_framework_id
        ? getFrameworkById(t.performance_framework_id)?.name ?? ''
        : '';
      if (!`${t.name} ${t.code} ${t.directive_form_number ?? ''} ${fw}`.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });
  return [...list].sort((a, b) => {
    const dir = tplSortOrder.value === 'asc' ? 1 : -1;
    if (tplSort.value === 'purpose') return a.purpose.localeCompare(b.purpose) * dir;
    if (tplSort.value === 'effective') return a.effective_from.localeCompare(b.effective_from) * dir;
    if (tplSort.value === 'status') {
      return a.governance_status.localeCompare(b.governance_status) * dir;
    }
    if (tplSort.value === 'framework') {
      const fa = a.performance_framework_id ? getFrameworkById(a.performance_framework_id)?.name ?? '' : '';
      const fb = b.performance_framework_id ? getFrameworkById(b.performance_framework_id)?.name ?? '' : '';
      return fa.localeCompare(fb) * dir;
    }
    return a.name.localeCompare(b.name) * dir;
  });
});

const paginatedTemplates = computed(() => {
  const start = (tplPage.value - 1) * tplPerPage.value;
  return filteredTemplates.value.slice(start, start + tplPerPage.value);
});

const inspectedTemplate = computed(() =>
  inspectedTemplateId.value === null
    ? null
    : performanceFormTemplatesStore.value.find((t) => t.id === inspectedTemplateId.value) ?? null
);

const inspectedTemplateCols = computed(() =>
  inspectedTemplate.value ? getTemplateColumns(inspectedTemplate.value.id) : []
);

function getTemplateActionItems(row: PerformanceFormTemplateRecord): DropdownMenuItem[] {
  const inUse = isFormTemplateUsed(row.id);
  return [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => {
        inspectedTemplateId.value = row.id;
      }
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: inUse,
      onClick: () => router.push(`/pms/monitoring-setup/form-templates/${row.id}/edit`)
    },
    {
      key: 'new-version',
      label: 'New Version',
      icon: CopyPlus,
      onClick: () =>
        router.push({
          path: '/pms/monitoring-setup/form-templates/create',
          query: { cloneFrom: String(row.id) }
        })
    },
    { key: 'div', divider: true },
    {
      key: 'toggle',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: Power,
      onClick: async () => {
        const ok = await (row.state === 'active' ? confirmDeactivate : confirmActivate)({
          entityType: 'Form Template',
          entityName: `${row.name} (v${row.version})`
        });
        if (!ok) return;
        row.state = row.state === 'active' ? 'inactive' : 'active';
        syncMonitoringCatalogs();
        toast.info(`Template marked ${row.state}.`);
      }
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: row.is_system || inUse,
      onClick: async () => {
        if (row.is_system || inUse) {
          toast.error('System or referenced form templates cannot be deleted.');
          return;
        }
        const ok = await confirmDelete({
          entityType: 'Form Template',
          entityName: `${row.name} (v${row.version})`
        });
        if (!ok) return;
        performanceFormTemplatesStore.value = performanceFormTemplatesStore.value.filter(
          (t) => t.id !== row.id
        );
        performanceFormColumnsStore.value = performanceFormColumnsStore.value.filter(
          (c) => c.performance_form_template_id !== row.id
        );
        selectedTplIds.value = selectedTplIds.value.filter((id) => id !== row.id);
        syncMonitoringCatalogs();
        toast.success('Form template deleted.');
      }
    }
  ];
}

// ═════════════════════════════════════════════════════════════════════════════
// TAB 4: EVALUATION SCHEME SCOPES
// ═════════════════════════════════════════════════════════════════════════════

const scopeSearch = ref('');
const scopeEntityFilter = ref('');
const scopeSchemeFilter = ref('');
const scopeCatFilter = ref<PositionCategoryType | ''>('');
const scopeStateFilter = ref<'active' | 'inactive' | ''>('');
const scopeSort = ref('priority');
const scopeSortOrder = ref<'asc' | 'desc'>('asc');
const scopePage = ref(1);
const scopePerPage = ref(10);
const selectedScopeIds = ref<number[]>([]);

const scopeColumns = ref<ColumnDef[]>([
  { key: 'scheme', label: 'Scheme', visible: true, sortable: true, hideable: false },
  { key: 'entity', label: 'Entity', visible: true, sortable: true },
  { key: 'unit', label: 'Unit', visible: true, sortable: false },
  { key: 'position', label: 'Position', visible: true, sortable: false },
  { key: 'category', label: 'Category', visible: true, sortable: false },
  { key: 'priority', label: 'Priority', visible: true, sortable: true },
  { key: 'effective', label: 'Effective', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const scopeSortOptions: SortOption[] = [
  { key: 'priority', label: 'Priority' },
  { key: 'scheme', label: 'Scheme' },
  { key: 'entity', label: 'Entity' },
  { key: 'effective', label: 'Effective' }
];

const schemeOptions = computed(() =>
  monitoringEvaluationSchemesCatalog.map((s) => ({
    value: String(s.id),
    label: `${s.name} (${s.code})`
  }))
);

const positionOptions = computed(() =>
  pmsJobPositionsCatalog.map((p) => ({ value: String(p.id), label: p.name }))
);

const scopeFilterCount = computed(() => {
  let c = 0;
  if (scopeEntityFilter.value) c += 1;
  if (scopeSchemeFilter.value) c += 1;
  if (scopeCatFilter.value) c += 1;
  if (scopeStateFilter.value) c += 1;
  return c;
});

function resetScopeFilters() {
  scopeSearch.value = '';
  scopeEntityFilter.value = '';
  scopeSchemeFilter.value = '';
  scopeCatFilter.value = '';
  scopeStateFilter.value = '';
  scopePage.value = 1;
}

const filteredScopes = computed(() => {
  const q = scopeSearch.value.trim().toLowerCase();
  const list = evaluationSchemeScopesStore.value.filter((s) => {
    if (scopeEntityFilter.value && s.entity_id !== Number(scopeEntityFilter.value)) return false;
    if (scopeSchemeFilter.value && s.evaluation_scheme_id !== Number(scopeSchemeFilter.value)) {
      return false;
    }
    if (scopeCatFilter.value && s.position_category !== scopeCatFilter.value) return false;
    if (scopeStateFilter.value && s.state !== scopeStateFilter.value) return false;
    if (q) {
      const sch = getEvaluationSchemeById(s.evaluation_scheme_id);
      const ent = getEntityById(s.entity_id)?.name ?? '';
      const unit = s.organization_unit_id ? getOrgUnitRefById(s.organization_unit_id)?.name ?? '' : '';
      const pos = s.job_position_id ? getJobPositionById(s.job_position_id)?.name ?? '' : '';
      if (
        !`${sch?.name ?? ''} ${sch?.code ?? ''} ${ent} ${unit} ${pos}`.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });
  return [...list].sort((a, b) => {
    const dir = scopeSortOrder.value === 'asc' ? 1 : -1;
    if (scopeSort.value === 'priority') return (a.priority - b.priority) * dir;
    if (scopeSort.value === 'effective') return a.effective_from.localeCompare(b.effective_from) * dir;
    if (scopeSort.value === 'entity') {
      const ea = getEntityById(a.entity_id)?.name ?? '';
      const eb = getEntityById(b.entity_id)?.name ?? '';
      return ea.localeCompare(eb) * dir;
    }
    const sa = getEvaluationSchemeById(a.evaluation_scheme_id)?.name ?? '';
    const sb = getEvaluationSchemeById(b.evaluation_scheme_id)?.name ?? '';
    return sa.localeCompare(sb) * dir;
  });
});

const paginatedScopes = computed(() => {
  const start = (scopePage.value - 1) * scopePerPage.value;
  return filteredScopes.value.slice(start, start + scopePerPage.value);
});

// Scheme Scope QuickCreateModal
const scopeModal = reactive({
  open: false,
  editId: null as number | null,
  entity_id: '',
  evaluation_scheme_id: '',
  organization_unit_id: '',
  job_position_id: '',
  position_category: '' as PositionCategoryType | '',
  priority: '',
  effective_from: '',
  effective_to: '',
  error: ''
});

const modalUnitOptions = computed(() => {
  const entId = Number(scopeModal.entity_id);
  const list = entId
    ? pmsOrgUnitsCatalog.filter((u) => u.entity_id === entId)
    : pmsOrgUnitsCatalog;
  return list.map((u) => ({ value: String(u.id), label: u.name }));
});

function openScopeModal(row: EvaluationSchemeScopeRecord | null) {
  scopeModal.error = '';
  if (row) {
    scopeModal.editId = row.id;
    scopeModal.entity_id = String(row.entity_id);
    scopeModal.evaluation_scheme_id = String(row.evaluation_scheme_id);
    scopeModal.organization_unit_id = row.organization_unit_id
      ? String(row.organization_unit_id)
      : '';
    scopeModal.job_position_id = row.job_position_id ? String(row.job_position_id) : '';
    scopeModal.position_category = row.position_category ?? '';
    scopeModal.priority = String(row.priority);
    scopeModal.effective_from = row.effective_from;
    scopeModal.effective_to = row.effective_to ?? '';
  } else {
    scopeModal.editId = null;
    scopeModal.entity_id = '';
    scopeModal.evaluation_scheme_id = '';
    scopeModal.organization_unit_id = '';
    scopeModal.job_position_id = '';
    scopeModal.position_category = '';
    scopeModal.priority = '';
    scopeModal.effective_from = '';
    scopeModal.effective_to = '';
  }
  scopeModal.open = true;
}

function onScopeEntityChanged() {
  const validUnit = modalUnitOptions.value.some((u) => u.value === scopeModal.organization_unit_id);
  if (!validUnit) scopeModal.organization_unit_id = '';
}

function submitScopeModal() {
  scopeModal.error = '';
  if (
    !scopeModal.entity_id ||
    !scopeModal.evaluation_scheme_id ||
    !scopeModal.priority ||
    !scopeModal.effective_from
  ) {
    scopeModal.error = 'Entity, evaluation scheme, priority, and effective date are required.';
    return;
  }
  // Authoritative SQL CHECK: organization_unit_id, job_position_id, or position_category NOT NULL
  if (
    !scopeModal.organization_unit_id &&
    !scopeModal.job_position_id &&
    !scopeModal.position_category
  ) {
    scopeModal.error = 'Select at least one target selector: Unit, Position, or Category.';
    return;
  }
  if (scopeModal.effective_to && scopeModal.effective_to < scopeModal.effective_from) {
    scopeModal.error = 'Effective To must not precede Effective From.';
    return;
  }

  const priorityNum = Number(scopeModal.priority);
  if (!Number.isFinite(priorityNum) || priorityNum < 1) {
    scopeModal.error = 'Priority must be a positive integer (lower wins).';
    return;
  }

  const payload = {
    entity_id: Number(scopeModal.entity_id),
    evaluation_scheme_id: Number(scopeModal.evaluation_scheme_id),
    organization_unit_id: scopeModal.organization_unit_id
      ? Number(scopeModal.organization_unit_id)
      : null,
    job_position_id: scopeModal.job_position_id ? Number(scopeModal.job_position_id) : null,
    position_category: (scopeModal.position_category || null) as PositionCategoryType | null,
    priority: priorityNum,
    effective_from: scopeModal.effective_from,
    effective_to: scopeModal.effective_to || null
  };

  if (scopeModal.editId !== null) {
    const target = evaluationSchemeScopesStore.value.find((s) => s.id === scopeModal.editId);
    if (target) Object.assign(target, payload);
    toast.success('Scheme scope updated.');
  } else {
    evaluationSchemeScopesStore.value.unshift({
      id: nextSchemeScopeId(),
      ...payload,
      state: 'active'
    });
    toast.success('Scheme scope created.');
  }
  scopeModal.open = false;
}

function getScopeActionItems(row: EvaluationSchemeScopeRecord): DropdownMenuItem[] {
  const scheme = getEvaluationSchemeById(row.evaluation_scheme_id);
  return [
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      onClick: () => openScopeModal(row)
    },
    { key: 'div', divider: true },
    {
      key: 'toggle',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: Power,
      onClick: async () => {
        const ok = await (row.state === 'active' ? confirmDeactivate : confirmActivate)({
          entityType: 'Scheme Scope',
          entityName: scheme?.name ?? `Scope #${row.id}`
        });
        if (!ok) return;
        row.state = row.state === 'active' ? 'inactive' : 'active';
        toast.info(`Scheme scope marked ${row.state}.`);
      }
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      onClick: async () => {
        const ok = await confirmDelete({
          entityType: 'Scheme Scope',
          entityName: scheme?.name ?? `Scope #${row.id}`
        });
        if (!ok) return;
        evaluationSchemeScopesStore.value = evaluationSchemeScopesStore.value.filter(
          (s) => s.id !== row.id
        );
        selectedScopeIds.value = selectedScopeIds.value.filter((id) => id !== row.id);
        toast.success('Scheme scope deleted.');
      }
    }
  ];
}

// ═════════════════════════════════════════════════════════════════════════════
// SHARED TABLE HELPERS & FLOATING BULK DELETE BAR
// ═════════════════════════════════════════════════════════════════════════════

function isColVisible(cols: ColumnDef[], key: string): boolean {
  const col = cols.find((c) => c.key === key);
  return col ? col.visible !== false : true;
}

function toggleColumnVisibility(cols: ColumnDef[], key: string) {
  const col = cols.find((c) => c.key === key);
  if (col && col.hideable !== false) {
    col.visible = col.visible === false;
  }
}

function toggleBandSort(key: string) {
  if (bandSort.value === key) {
    bandSortOrder.value = bandSortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    bandSort.value = key;
    bandSortOrder.value = 'asc';
  }
}

type SelectionTarget = 'bands' | 'cadence' | 'templates' | 'scopes';

function getSelectionRef(target: SelectionTarget) {
  switch (target) {
    case 'bands': return selectedBandIds;
    case 'cadence': return selectedCadenceIds;
    case 'templates': return selectedTplIds;
    case 'scopes': return selectedScopeIds;
  }
}

function isPageAllSelected(rows: Array<{ id: number }>, selectedIds: number[]): boolean {
  return rows.length > 0 && rows.every((r) => selectedIds.includes(r.id));
}

function isPagePartial(rows: Array<{ id: number }>, selectedIds: number[]): boolean {
  const count = rows.filter((r) => selectedIds.includes(r.id)).length;
  return count > 0 && count < rows.length;
}

function setPageSelected(
  rows: Array<{ id: number }>,
  target: SelectionTarget,
  checked: boolean
) {
  const selectedRef = getSelectionRef(target);
  const ids = rows.map((r) => r.id);
  if (checked) {
    selectedRef.value = Array.from(new Set([...selectedRef.value, ...ids]));
  } else {
    selectedRef.value = selectedRef.value.filter((id) => !ids.includes(id));
  }
}

function setRowSelected(target: SelectionTarget, id: number, checked: boolean) {
  const selectedRef = getSelectionRef(target);
  if (checked) {
    if (!selectedRef.value.includes(id)) selectedRef.value = [...selectedRef.value, id];
  } else {
    selectedRef.value = selectedRef.value.filter((x) => x !== id);
  }
}

const activeSelectedCount = computed(() => {
  switch (activeTab.value) {
    case 'bands':
      return selectedBandIds.value.length;
    case 'cadence':
      return selectedCadenceIds.value.length;
    case 'templates':
      return selectedTplIds.value.length;
    case 'scopes':
      return selectedScopeIds.value.length;
  }
});

function clearActiveSelection() {
  selectedBandIds.value = [];
  selectedCadenceIds.value = [];
  selectedTplIds.value = [];
  selectedScopeIds.value = [];
}

async function handleActiveBulkDelete() {
  const count = activeSelectedCount.value;
  if (count === 0) return;

  if (activeTab.value === 'bands') {
    const locked = selectedBandIds.value.some((id) => {
      const b = statusBandsStore.value.find((x) => x.id === id);
      return b ? isFrameworkLocked(b.performance_framework_id) : false;
    });
    if (locked) {
      toast.error('Selected bands belong to a locked framework version.');
      return;
    }
    const ok = await confirmDelete({ entityType: 'Status Bands', count });
    if (!ok) return;
    const set = new Set(selectedBandIds.value);
    statusBandsStore.value = statusBandsStore.value.filter((b) => !set.has(b.id));
    selectedBandIds.value = [];
    syncMonitoringCatalogs();
    toast.success(`Deleted ${count} status band(s).`);
    return;
  }

  if (activeTab.value === 'cadence') {
    const locked = selectedCadenceIds.value.some((id) => {
      const r = reviewCadenceRulesStore.value.find((x) => x.id === id);
      return r ? isFrameworkLocked(r.performance_framework_id) : false;
    });
    if (locked) {
      toast.error('Selected rules belong to a locked framework version.');
      return;
    }
    const ok = await confirmDelete({ entityType: 'Cadence Rules', count });
    if (!ok) return;
    const set = new Set(selectedCadenceIds.value);
    reviewCadenceRulesStore.value = reviewCadenceRulesStore.value.filter((r) => !set.has(r.id));
    selectedCadenceIds.value = [];
    syncMonitoringCatalogs();
    toast.success(`Deleted ${count} cadence rule(s).`);
    return;
  }

  if (activeTab.value === 'templates') {
    const blocked = selectedTplIds.value.some((id) => {
      const t = performanceFormTemplatesStore.value.find((x) => x.id === id);
      return !t || t.is_system || isFormTemplateUsed(t.id);
    });
    if (blocked) {
      toast.error('System or referenced form templates cannot be deleted.');
      return;
    }
    const ok = await confirmDelete({ entityType: 'Form Templates', count });
    if (!ok) return;
    const set = new Set(selectedTplIds.value);
    performanceFormTemplatesStore.value = performanceFormTemplatesStore.value.filter(
      (t) => !set.has(t.id)
    );
    performanceFormColumnsStore.value = performanceFormColumnsStore.value.filter(
      (c) => !set.has(c.performance_form_template_id)
    );
    selectedTplIds.value = [];
    syncMonitoringCatalogs();
    toast.success(`Deleted ${count} form template(s).`);
    return;
  }

  const ok = await confirmDelete({ entityType: 'Scheme Scopes', count });
  if (!ok) return;
  const set = new Set(selectedScopeIds.value);
  evaluationSchemeScopesStore.value = evaluationSchemeScopesStore.value.filter((s) => !set.has(s.id));
  selectedScopeIds.value = [];
  toast.success(`Deleted ${count} scheme scope(s).`);
}
</script>

<template>
  <div class="setup-page">
    <AppBreadcrumb :items="[{ label: 'Monitoring Setup' }]" :noMargin="true" />

    <section class="setup-top-card">
      <div class="metrics-grid">
        <MetricCard
          label="Status Bands"
          :value="statusBandsStore.filter((b) => b.state === 'active').length"
          subtext="Traffic-light thresholds"
          :icon="Activity"
          :show-menu="false"
        />
        <MetricCard
          label="Cadence Rules"
          :value="reviewCadenceRulesStore.filter((r) => r.state === 'active').length"
          subtext="Scheduled review rhythms"
          :icon="Clock"
          :show-menu="false"
        />
        <MetricCard
          label="Form Templates"
          :value="performanceFormTemplatesStore.filter((t) => t.state === 'active').length"
          subtext="Controlled directive & unit sheets"
          :icon="FileText"
          :show-menu="false"
        />
        <MetricCard
          label="Scheme Scopes"
          :value="evaluationSchemeScopesStore.filter((s) => s.state === 'active').length"
          subtext="Evaluation rule assignments"
          :icon="Sliders"
          :show-menu="false"
        />
      </div>

      <BaseTabs v-model="activeTab" :tabs="setupTabs" type="rounded" size="sm" />
    </section>

    <!-- TAB 1: STATUS BANDS -->
    <AppDataTable
      v-if="activeTab === 'bands'"
      title="Status Bands"
      subtitle="Achievement percentage thresholds that colour measure actuals and raise owner alerts."
      v-model:searchQuery="bandSearch"
      searchPlaceholder="Search band..."
      :columns="bandColumns"
      v-model:currentSort="bandSort"
      v-model:sortOrder="bandSortOrder"
      v-model:currentPage="bandPage"
      v-model:perPage="bandPerPage"
      :totalEntries="filteredBands.length"
      :filterCount="bandFilterCount"
      :showSort="true"
      :sortOptions="bandSortOptions"
      cellDensity="compact"
      headerColor="gray"
      @toggleColumn="(k) => toggleColumnVisibility(bandColumns, k)"
      @resetFilter="resetBandFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="sm" @click="openBandModal(null)">
          <template #icon-left><Plus :size="15" /></template>
          Create Band
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="bandFwFilter"
            label="Framework"
            placeholder="Select Framework"
            :options="[{ value: '', label: 'All Frameworks' }, ...frameworkOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormColorPicker
            v-model="bandColourFilter"
            label="Colour"
            placeholder="All Colours"
            :options="bandColourOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="bandStateFilter"
            label="State"
            placeholder="Select State"
            :options="[{ value: '', label: 'All States' }, ...stateOptions]"
            :clearable="true"
            :teleport="true"
          />
        </div>
        <div v-if="bandFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="outline" size="sm" @click="resetBandFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <div class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox
                    :modelValue="isPageAllSelected(paginatedBands, selectedBandIds)"
                    :indeterminate="isPagePartial(paginatedBands, selectedBandIds)"
                    aria-label="Select all status bands on page"
                    @update:modelValue="(v) => setPageSelected(paginatedBands, 'bands', Boolean(v))"
                  />
              </th>
              <th class="th-row-num">#</th>
              <th v-if="isColVisible(bandColumns, 'band')" class="th-lead">
                <div class="lead-cell-wrap">

                  <button type="button" class="th-sort-btn" @click="toggleBandSort('name')">
                    <span>Band</span>
                    <ArrowUp v-if="bandSort === 'name' && bandSortOrder === 'asc'" :size="16" class="th-sort-icon" />
                    <ArrowDown v-else-if="bandSort === 'name' && bandSortOrder === 'desc'" :size="16" class="th-sort-icon" />
                  </button>
                </div>
              </th>
              <th v-if="isColVisible(bandColumns, 'framework')">Framework</th>
              <th v-if="isColVisible(bandColumns, 'floor')">Floor (%)</th>
              <th v-if="isColVisible(bandColumns, 'colour')">Traffic Light</th>
              <th v-if="isColVisible(bandColumns, 'alert')">Triggers Alert</th>
              <th v-if="isColVisible(bandColumns, 'order')">Order</th>
              <th v-if="isColVisible(bandColumns, 'state')">State</th>
              <th v-if="isColVisible(bandColumns, 'actions')" class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="paginatedBands.length === 0">
              <td :colspan="bandColumns.filter((c) => c.visible !== false).length + 2" class="empty-cell">
                No status bands match the active filters.
              </td>
            </tr>
            <tr v-for="(row, _rowIdx) in paginatedBands" :key="row.id" :class="{ 'row-selected': selectedBandIds.includes(row.id) }">
              <td class="td-checkbox" @click.stop>
                <FormCheckbox
                    :modelValue="selectedBandIds.includes(row.id)"
                    :aria-label="`Select ${row.code}`"
                    @update:modelValue="(v) => setRowSelected('bands', row.id, Boolean(v))"
                  />
              </td>
              <td class="td-row-num tabular-nums">{{ ((bandPage - 1) * bandPerPage) + _rowIdx + 1 }}</td>
              <td v-if="isColVisible(bandColumns, 'band')" class="td-lead">
                <div class="lead-cell-wrap">

                  <div class="lead-text-stack">
                    <span class="cell-primary">{{ row.name }}</span>
                    <span class="cell-subtext tabular-nums">{{ row.code }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible(bandColumns, 'framework')">
                {{ getFrameworkById(row.performance_framework_id)?.name ?? '—' }}
              </td>
              <td v-if="isColVisible(bandColumns, 'floor')" class="tabular-nums">
                &ge; {{ row.min_achievement_percent }}%
              </td>
              <td v-if="isColVisible(bandColumns, 'colour')">
                <BaseBadge :color="row.badge_color" size="sm" rounded="pill">
                  {{ getBandColourLabel(row.colour) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible(bandColumns, 'alert')">
                <div class="inline-bool-cell">
                  <FormCheckbox :modelValue="row.triggers_alert" size="sm" disabled />
                  <span>{{ row.triggers_alert ? 'Yes' : 'No' }}</span>
                </div>
              </td>
              <td v-if="isColVisible(bandColumns, 'order')" class="tabular-nums">
                {{ row.order }}
              </td>
              <td v-if="isColVisible(bandColumns, 'state')">
                <BaseBadge :color="row.state === 'active' ? 'success' : 'gray'" size="sm" rounded="pill">
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible(bandColumns, 'actions')" class="td-actions">
                <BaseDropdownMenu :items="getBandActionItems(row)" align="right" minWidth="180px">
                  <template #trigger="{ toggle }">
                    <button type="button" class="btn-action-dots" aria-label="Band actions" @click.stop="toggle">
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

    <!-- TAB 2: CADENCE RULES -->
    <AppDataTable
      v-else-if="activeTab === 'cadence'"
      title="Review Cadence Rules"
      subtitle="Follow-up frequency, reporting levels, progress-report mandates, and weekly rating flags."
      v-model:searchQuery="cadenceSearch"
      searchPlaceholder="Search rule..."
      :columns="cadenceColumns"
      v-model:currentSort="cadenceSort"
      v-model:sortOrder="cadenceSortOrder"
      v-model:currentPage="cadencePage"
      v-model:perPage="cadencePerPage"
      :totalEntries="filteredCadenceRules.length"
      :filterCount="cadenceFilterCount"
      :showSort="true"
      :sortOptions="cadenceSortOptions"
      cellDensity="compact"
      headerColor="gray"
      @toggleColumn="(k) => toggleColumnVisibility(cadenceColumns, k)"
      @resetFilter="resetCadenceFilters"
    >
      <template #actions>
        <AppButton
          variant="primary"
          size="sm"
          @click="router.push('/pms/monitoring-setup/cadence-rules/create')"
        >
          <template #icon-left><Plus :size="15" /></template>
          Create Rule
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="cadenceFwFilter"
            label="Framework"
            placeholder="Select Framework"
            :options="[{ value: '', label: 'All Frameworks' }, ...frameworkOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="cadenceLevelFilter"
            label="Level"
            placeholder="Select Level"
            :options="[{ value: '', label: 'All Levels' }, ...reviewLevelOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="cadenceFreqFilter"
            label="Cadence"
            placeholder="Select Cadence"
            :options="[{ value: '', label: 'All Cadences' }, ...reviewCadenceOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="cadenceStateFilter"
            label="State"
            placeholder="Select State"
            :options="[{ value: '', label: 'All States' }, ...stateOptions]"
            :clearable="true"
            :teleport="true"
          />
        </div>
        <div v-if="cadenceFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="outline" size="sm" @click="resetCadenceFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <div class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox
                    :modelValue="isPageAllSelected(paginatedCadenceRules, selectedCadenceIds)"
                    :indeterminate="isPagePartial(paginatedCadenceRules, selectedCadenceIds)"
                    aria-label="Select all cadence rules on page"
                    @update:modelValue="(v) => setPageSelected(paginatedCadenceRules, 'cadence', Boolean(v))"
                  />
              </th>
              <th class="th-row-num">#</th>
              <th v-if="isColVisible(cadenceColumns, 'rule')" class="th-lead">
                <div class="lead-cell-wrap">

                  <span>Rule</span>
                </div>
              </th>
              <th v-if="isColVisible(cadenceColumns, 'framework')">Framework</th>
              <th v-if="isColVisible(cadenceColumns, 'tier')">Plan Tier</th>
              <th v-if="isColVisible(cadenceColumns, 'review_level')">Review Body</th>
              <th v-if="isColVisible(cadenceColumns, 'cadence')">Cadence</th>
              <th v-if="isColVisible(cadenceColumns, 'rates')">Rates</th>
              <th v-if="isColVisible(cadenceColumns, 'report')">Report Due</th>
              <th v-if="isColVisible(cadenceColumns, 'mandatory')">Mandatory</th>
              <th v-if="isColVisible(cadenceColumns, 'state')">State</th>
              <th v-if="isColVisible(cadenceColumns, 'actions')" class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="paginatedCadenceRules.length === 0">
              <td :colspan="cadenceColumns.filter((c) => c.visible !== false).length + 2" class="empty-cell">
                No cadence rules match the active filters.
              </td>
            </tr>
            <tr
              v-for="(row, _rowIdx) in paginatedCadenceRules"
              :key="row.id"
              class="clickable-row"
              :class="{ 'row-selected': selectedCadenceIds.includes(row.id) }"
              @click="inspectedCadenceId = row.id"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox
                    :modelValue="selectedCadenceIds.includes(row.id)"
                    :aria-label="`Select ${row.code}`"
                    @update:modelValue="(v) => setRowSelected('cadence', row.id, Boolean(v))"
                  />
              </td>
              <td class="td-row-num tabular-nums">{{ ((cadencePage - 1) * cadencePerPage) + _rowIdx + 1 }}</td>
              <td v-if="isColVisible(cadenceColumns, 'rule')" class="td-lead" @click.stop>
                <div class="lead-cell-wrap">

                  <div class="lead-text-stack" @click="inspectedCadenceId = row.id">
                    <span class="cell-primary">{{ row.name }}</span>
                    <span class="cell-subtext tabular-nums">{{ row.code }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible(cadenceColumns, 'framework')">
                {{ getFrameworkById(row.performance_framework_id)?.name ?? '—' }}
              </td>
              <td v-if="isColVisible(cadenceColumns, 'tier')">
                {{ getScorecardLevelLabel(row.scorecard_level_id) }}
              </td>
              <td v-if="isColVisible(cadenceColumns, 'review_level')">
                <BaseBadge color="indigo" size="sm" rounded="pill">
                  {{ getReviewLevelLabel(row.review_level) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible(cadenceColumns, 'cadence')" class="cell-nowrap">
                {{ getReviewCadenceLabel(row.cadence) }}{{ row.interval_days ? ` (${row.interval_days}d)` : '' }}
              </td>
              <td v-if="isColVisible(cadenceColumns, 'rates')">
                <div class="inline-bool-cell">
                  <FormCheckbox :modelValue="row.rates_performance" size="sm" disabled />
                  <span>{{ row.rates_performance ? 'Yes' : 'No' }}</span>
                </div>
              </td>
              <td v-if="isColVisible(cadenceColumns, 'report')">
                <div class="inline-bool-cell">
                  <FormCheckbox :modelValue="row.requires_progress_report" size="sm" disabled />
                  <span>{{ row.requires_progress_report ? 'Yes' : 'No' }}</span>
                </div>
              </td>
              <td v-if="isColVisible(cadenceColumns, 'mandatory')">
                <div class="inline-bool-cell">
                  <FormCheckbox :modelValue="row.is_mandatory" size="sm" disabled />
                  <span>{{ row.is_mandatory ? 'Yes' : 'No' }}</span>
                </div>
              </td>
              <td v-if="isColVisible(cadenceColumns, 'state')">
                <BaseBadge :color="row.state === 'active' ? 'success' : 'gray'" size="sm" rounded="pill">
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible(cadenceColumns, 'actions')" class="td-actions" @click.stop>
                <BaseDropdownMenu :items="getCadenceActionItems(row)" align="right" minWidth="180px">
                  <template #trigger="{ toggle }">
                    <button type="button" class="btn-action-dots" aria-label="Rule actions" @click.stop="toggle">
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

    <!-- TAB 3: FORM TEMPLATES -->
    <AppDataTable
      v-else-if="activeTab === 'templates'"
      title="Form Templates"
      subtitle="Versioned directive and custom forms binding columns directly to scorecard, report, and evaluation elements."
      v-model:searchQuery="tplSearch"
      searchPlaceholder="Search template..."
      :columns="tplColumns"
      v-model:currentSort="tplSort"
      v-model:sortOrder="tplSortOrder"
      v-model:currentPage="tplPage"
      v-model:perPage="tplPerPage"
      :totalEntries="filteredTemplates.length"
      :filterCount="tplFilterCount"
      :showSort="true"
      :sortOptions="tplSortOptions"
      cellDensity="compact"
      headerColor="gray"
      @toggleColumn="(k) => toggleColumnVisibility(tplColumns, k)"
      @resetFilter="resetTplFilters"
    >
      <template #actions>
        <AppButton
          variant="primary"
          size="sm"
          @click="router.push('/pms/monitoring-setup/form-templates/create')"
        >
          <template #icon-left><Plus :size="15" /></template>
          Create Template
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="tplFwFilter"
            label="Framework"
            placeholder="Select Framework"
            :options="[{ value: '', label: 'All Frameworks' }, ...frameworkOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="tplPurposeFilter"
            label="Purpose"
            placeholder="Select Purpose"
            :options="[{ value: '', label: 'All Purposes' }, ...formPurposeOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="tplStatusFilter"
            label="Status"
            placeholder="Select Status"
            :options="[{ value: '', label: 'All Statuses' }, ...templateGovernanceOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="tplStateFilter"
            label="State"
            placeholder="Select State"
            :options="[{ value: '', label: 'All States' }, ...stateOptions]"
            :clearable="true"
            :teleport="true"
          />
        </div>
        <div v-if="tplFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="outline" size="sm" @click="resetTplFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <div class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox
                    :modelValue="isPageAllSelected(paginatedTemplates, selectedTplIds)"
                    :indeterminate="isPagePartial(paginatedTemplates, selectedTplIds)"
                    aria-label="Select all form templates on page"
                    @update:modelValue="(v) => setPageSelected(paginatedTemplates, 'templates', Boolean(v))"
                  />
              </th>
              <th class="th-row-num">#</th>
              <th v-if="isColVisible(tplColumns, 'template')" class="th-lead">
                <div class="lead-cell-wrap">

                  <span>Template</span>
                </div>
              </th>
              <th v-if="isColVisible(tplColumns, 'purpose')">Purpose</th>
              <th v-if="isColVisible(tplColumns, 'framework')">Framework</th>
              <th v-if="isColVisible(tplColumns, 'tier')">Tier</th>
              <th v-if="isColVisible(tplColumns, 'cols')">Columns</th>
              <th v-if="isColVisible(tplColumns, 'effective')">Effective</th>
              <th v-if="isColVisible(tplColumns, 'status')">Status</th>
              <th v-if="isColVisible(tplColumns, 'state')">State</th>
              <th v-if="isColVisible(tplColumns, 'actions')" class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="paginatedTemplates.length === 0">
              <td :colspan="tplColumns.filter((c) => c.visible !== false).length + 2" class="empty-cell">
                No form templates match the active filters.
              </td>
            </tr>
            <tr
              v-for="(row, _rowIdx) in paginatedTemplates"
              :key="row.id"
              class="clickable-row"
              :class="{ 'row-selected': selectedTplIds.includes(row.id) }"
              @click="inspectedTemplateId = row.id"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox
                    :modelValue="selectedTplIds.includes(row.id)"
                    :aria-label="`Select ${row.code}`"
                    @update:modelValue="(v) => setRowSelected('templates', row.id, Boolean(v))"
                  />
              </td>
              <td class="td-row-num tabular-nums">{{ ((tplPage - 1) * tplPerPage) + _rowIdx + 1 }}</td>
              <td v-if="isColVisible(tplColumns, 'template')" class="td-lead" @click.stop>
                <div class="lead-cell-wrap">

                  <div class="lead-text-stack" @click="inspectedTemplateId = row.id">
                    <span class="cell-primary">{{ row.name }}</span>
                    <span class="cell-subtext tabular-nums">{{ row.code }} · v{{ row.version }}</span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible(tplColumns, 'purpose')">
                <BaseBadge :color="getFormPurposeBadgeColor(row.purpose)" size="sm" rounded="pill">
                  {{ getFormPurposeLabel(row.purpose) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible(tplColumns, 'framework')">
                {{
                  row.performance_framework_id
                    ? getFrameworkById(row.performance_framework_id)?.name ?? '—'
                    : 'All Frameworks'
                }}
              </td>
              <td v-if="isColVisible(tplColumns, 'tier')">
                {{ getScorecardLevelLabel(row.scorecard_level_id) }}
              </td>
              <td v-if="isColVisible(tplColumns, 'cols')" class="tabular-nums">
                {{ getTemplateColumns(row.id).length }}
              </td>
              <td v-if="isColVisible(tplColumns, 'effective')" class="cell-nowrap">
                {{
                  row.effective_to
                    ? formatDisplayDateRange(row.effective_from, row.effective_to)
                    : formatDisplayDate(row.effective_from)
                }}
              </td>
              <td v-if="isColVisible(tplColumns, 'status')">
                <BaseBadge :color="getTemplateGovernanceBadgeColor(row.governance_status)" size="sm" rounded="pill">
                  {{ getTemplateGovernanceLabel(row.governance_status) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible(tplColumns, 'state')">
                <BaseBadge :color="row.state === 'active' ? 'success' : 'gray'" size="sm" rounded="pill">
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible(tplColumns, 'actions')" class="td-actions" @click.stop>
                <BaseDropdownMenu :items="getTemplateActionItems(row)" align="right" minWidth="180px">
                  <template #trigger="{ toggle }">
                    <button type="button" class="btn-action-dots" aria-label="Template actions" @click.stop="toggle">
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

    <!-- TAB 4: EVALUATION SCHEME SCOPES -->
    <AppDataTable
      v-else
      title="Evaluation Scheme Scopes"
      subtitle="Priority-ordered scope rules mapping units, job positions, and categories to evaluation schemes."
      v-model:searchQuery="scopeSearch"
      searchPlaceholder="Search scope..."
      :columns="scopeColumns"
      v-model:currentSort="scopeSort"
      v-model:sortOrder="scopeSortOrder"
      v-model:currentPage="scopePage"
      v-model:perPage="scopePerPage"
      :totalEntries="filteredScopes.length"
      :filterCount="scopeFilterCount"
      :showSort="true"
      :sortOptions="scopeSortOptions"
      cellDensity="compact"
      headerColor="gray"
      @toggleColumn="(k) => toggleColumnVisibility(scopeColumns, k)"
      @resetFilter="resetScopeFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="sm" @click="openScopeModal(null)">
          <template #icon-left><Plus :size="15" /></template>
          Create Scope
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormEntitySelect
            v-model="scopeEntityFilter"
            label="Entity"
            placeholder="Select Entity"
            :options="[{ value: '', label: 'All Entities' }, ...entityOptions]"
            :ignore-permission-lock="true"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="scopeSchemeFilter"
            label="Scheme"
            placeholder="Select Scheme"
            :options="[{ value: '', label: 'All Schemes' }, ...schemeOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="scopeCatFilter"
            label="Category"
            placeholder="Select Category"
            :options="[{ value: '', label: 'All Categories' }, ...positionCategoryOptions]"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="scopeStateFilter"
            label="State"
            placeholder="Select State"
            :options="[{ value: '', label: 'All States' }, ...stateOptions]"
            :clearable="true"
            :teleport="true"
          />
        </div>
        <div v-if="scopeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="outline" size="sm" @click="resetScopeFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <div class="table-scroll">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-checkbox">
                <FormCheckbox
                    :modelValue="isPageAllSelected(paginatedScopes, selectedScopeIds)"
                    :indeterminate="isPagePartial(paginatedScopes, selectedScopeIds)"
                    aria-label="Select all scheme scopes on page"
                    @update:modelValue="(v) => setPageSelected(paginatedScopes, 'scopes', Boolean(v))"
                  />
              </th>
              <th class="th-row-num">#</th>
              <th v-if="isColVisible(scopeColumns, 'scheme')" class="th-lead">
                <div class="lead-cell-wrap">

                  <span>Scheme</span>
                </div>
              </th>
              <th v-if="isColVisible(scopeColumns, 'entity')">Entity</th>
              <th v-if="isColVisible(scopeColumns, 'unit')">Unit</th>
              <th v-if="isColVisible(scopeColumns, 'position')">Position</th>
              <th v-if="isColVisible(scopeColumns, 'category')">Category</th>
              <th v-if="isColVisible(scopeColumns, 'priority')">Priority</th>
              <th v-if="isColVisible(scopeColumns, 'effective')">Effective</th>
              <th v-if="isColVisible(scopeColumns, 'state')">State</th>
              <th v-if="isColVisible(scopeColumns, 'actions')" class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="paginatedScopes.length === 0">
              <td :colspan="scopeColumns.filter((c) => c.visible !== false).length + 2" class="empty-cell">
                No evaluation scheme scopes match the active filters.
              </td>
            </tr>
            <tr v-for="(row, _rowIdx) in paginatedScopes" :key="row.id" :class="{ 'row-selected': selectedScopeIds.includes(row.id) }">
              <td class="td-checkbox" @click.stop>
                <FormCheckbox
                    :modelValue="selectedScopeIds.includes(row.id)"
                    :aria-label="`Select scope ${row.id}`"
                    @update:modelValue="(v) => setRowSelected('scopes', row.id, Boolean(v))"
                  />
              </td>
              <td class="td-row-num tabular-nums">{{ ((scopePage - 1) * scopePerPage) + _rowIdx + 1 }}</td>
              <td v-if="isColVisible(scopeColumns, 'scheme')" class="td-lead">
                <div class="lead-cell-wrap">

                  <div class="lead-text-stack">
                    <span class="cell-primary">
                      {{ getEvaluationSchemeById(row.evaluation_scheme_id)?.name ?? `Scheme #${row.evaluation_scheme_id}` }}
                    </span>
                    <span class="cell-subtext tabular-nums">
                      {{ getEvaluationSchemeById(row.evaluation_scheme_id)?.code ?? '' }}
                    </span>
                  </div>
                </div>
              </td>
              <td v-if="isColVisible(scopeColumns, 'entity')">
                {{ getEntityById(row.entity_id)?.name ?? '—' }}
              </td>
              <td v-if="isColVisible(scopeColumns, 'unit')">
                {{ row.organization_unit_id ? (getOrgUnitRefById(row.organization_unit_id)?.name ?? '—') : 'Any Unit' }}
              </td>
              <td v-if="isColVisible(scopeColumns, 'position')">
                {{ row.job_position_id ? (getJobPositionById(row.job_position_id)?.name ?? '—') : 'Any Position' }}
              </td>
              <td v-if="isColVisible(scopeColumns, 'category')">
                <BaseBadge
                  v-if="row.position_category"
                  :color="getPositionCategoryBadgeColor(row.position_category)"
                  size="sm"
                  rounded="pill"
                >
                  {{ getPositionCategoryLabel(row.position_category) }}
                </BaseBadge>
                <span v-else>Any Category</span>
              </td>
              <td v-if="isColVisible(scopeColumns, 'priority')" class="tabular-nums">
                P{{ row.priority }}
              </td>
              <td v-if="isColVisible(scopeColumns, 'effective')" class="cell-nowrap">
                {{
                  row.effective_to
                    ? formatDisplayDateRange(row.effective_from, row.effective_to)
                    : formatDisplayDate(row.effective_from)
                }}
              </td>
              <td v-if="isColVisible(scopeColumns, 'state')">
                <BaseBadge :color="row.state === 'active' ? 'success' : 'gray'" size="sm" rounded="pill">
                  {{ row.state === 'active' ? 'Active' : 'Inactive' }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible(scopeColumns, 'actions')" class="td-actions">
                <BaseDropdownMenu :items="getScopeActionItems(row)" align="right" minWidth="180px">
                  <template #trigger="{ toggle }">
                    <button type="button" class="btn-action-dots" aria-label="Scope actions" @click.stop="toggle">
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
      :show="activeSelectedCount > 0"
      :selectedCount="activeSelectedCount"
      :showChangeStatus="false"
      :showActivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @delete="handleActiveBulkDelete"
      @close="clearActiveSelection"
    />

    <!-- Right Drawer: Cadence Rule Inspector -->
    <BaseDrawer
      :show="Boolean(inspectedCadenceRule)"
      position="right"
      width="680px"
      :title="inspectedCadenceRule ? inspectedCadenceRule.name : ''"
      @close="inspectedCadenceId = null"
    >
      <template v-if="inspectedCadenceRule" #badge>
        <BaseBadge color="indigo" size="sm" rounded="pill">
          {{ getReviewLevelLabel(inspectedCadenceRule.review_level) }}
        </BaseBadge>
      </template>

      <div v-if="inspectedCadenceRule" class="drawer-stack">
        <BaseAlert
          v-if="isFrameworkLocked(inspectedCadenceRule.performance_framework_id)"
          type="subtle"
          status="info"
          title="Framework Locked"
          description="This rule is pinned to an active framework version and cannot be deleted."
        />

        <section class="drawer-card">
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Code</span>
              <span class="kv-value kv-strong tabular-nums">{{ inspectedCadenceRule.code }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Framework</span>
              <span class="kv-value">
                {{ getFrameworkById(inspectedCadenceRule.performance_framework_id)?.name ?? '—' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Plan Tier</span>
              <span class="kv-value">
                {{ getScorecardLevelLabel(inspectedCadenceRule.scorecard_level_id) }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Reports To</span>
              <span class="kv-value">
                {{
                  inspectedCadenceRule.reports_to_scorecard_level_id
                    ? getScorecardLevelLabel(inspectedCadenceRule.reports_to_scorecard_level_id)
                    : 'None'
                }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Cadence</span>
              <span class="kv-value">
                {{ getReviewCadenceLabel(inspectedCadenceRule.cadence) }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Interval Days</span>
              <span class="kv-value tabular-nums">
                {{ inspectedCadenceRule.interval_days ?? 'Calendar' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Due Offset</span>
              <span class="kv-value tabular-nums">
                {{
                  inspectedCadenceRule.due_days_after_window !== null
                    ? `+${inspectedCadenceRule.due_days_after_window} days`
                    : 'Window End'
                }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Reminder Lead</span>
              <span class="kv-value tabular-nums">
                {{
                  inspectedCadenceRule.reminder_days_before !== null
                    ? `-${inspectedCadenceRule.reminder_days_before} days`
                    : 'None'
                }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Order</span>
              <span class="kv-value tabular-nums">{{ inspectedCadenceRule.order }}</span>
            </div>
          </div>
        </section>

        <section class="drawer-card drawer-bool-grid">
          <FormCheckbox
            :modelValue="inspectedCadenceRule.rates_performance"
            label="Rates Performance"
            description="Populates PerformanceReviewEmployee scores."
            disabled
          />
          <FormCheckbox
            :modelValue="inspectedCadenceRule.requires_progress_report"
            label="Requires Progress Report"
            description="Requires a ProgressReport per review window."
            disabled
          />
          <FormCheckbox
            :modelValue="inspectedCadenceRule.is_mandatory"
            label="Mandatory Follow-Up"
            description="Flags missed sittings on dashboards."
            disabled
          />
        </section>
      </div>
    </BaseDrawer>

    <!-- Right Drawer: Form Template & Columns Inspector -->
    <BaseDrawer
      :show="Boolean(inspectedTemplate)"
      position="right"
      width="720px"
      :title="inspectedTemplate ? `${inspectedTemplate.name} (v${inspectedTemplate.version})` : ''"
      @close="inspectedTemplateId = null"
    >
      <template v-if="inspectedTemplate" #badge>
        <BaseBadge :color="getFormPurposeBadgeColor(inspectedTemplate.purpose)" size="sm" rounded="pill">
          {{ getFormPurposeLabel(inspectedTemplate.purpose) }}
        </BaseBadge>
      </template>

      <div v-if="inspectedTemplate" class="drawer-stack">
        <BaseAlert
          v-if="isFormTemplateUsed(inspectedTemplate.id)"
          type="subtle"
          status="warning"
          title="Template Locked In Use"
          description="Already referenced by historical documents. Create a new version to adjust its layout."
        >
          <template #button>
            <AppButton
              variant="secondary-gray"
              size="sm"
              @click="
                router.push({
                  path: '/pms/monitoring-setup/form-templates/create',
                  query: { cloneFrom: String(inspectedTemplate.id) }
                })
              "
            >
              New Version
            </AppButton>
          </template>
        </BaseAlert>

        <section class="drawer-card drawer-flush">
          <div class="table-card-header">
            <h3 class="section-heading">Columns</h3>
          </div>
          <div class="table-scroll">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Column</th>
                  <th>Data Element</th>
                  <th>Width</th>
                  <th>Required</th>
                  <th>Editable</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="inspectedTemplateCols.length === 0">
                  <td colspan="5" class="empty-cell">No columns configured for this template version.</td>
                </tr>
                <tr v-for="col in inspectedTemplateCols" :key="col.id">
                  <td class="td-lead">
                    <div class="lead-text-stack">
                      <span class="cell-primary">{{ col.label }}</span>
                      <span class="cell-subtext tabular-nums">
                        {{ col.code }}{{ col.parent_code ? ` · Under ${col.parent_code}` : '' }}
                      </span>
                    </div>
                  </td>
                  <td>
                    {{ col.data_element ?? (col.value_expression ? `Formula: ${col.value_expression}` : 'Spanning Header') }}
                  </td>
                  <td class="tabular-nums">{{ col.width_percent !== null ? `${col.width_percent}%` : '—' }}</td>
                  <td>
                    <div class="inline-bool-cell">
                      <FormCheckbox :modelValue="col.is_required" size="sm" disabled />
                      <span>{{ col.is_required ? 'Yes' : 'No' }}</span>
                    </div>
                  </td>
                  <td>
                    <div class="inline-bool-cell">
                      <FormCheckbox :modelValue="col.is_editable" size="sm" disabled />
                      <span>{{ col.is_editable ? 'Yes' : 'No' }}</span>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <BaseCollapsible title="Details" :default-open="false" radius="md">
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Code</span>
              <span class="kv-value kv-strong tabular-nums">{{ inspectedTemplate.code }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Form Number</span>
              <span class="kv-value">{{ inspectedTemplate.directive_form_number ?? 'Custom' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Orientation</span>
              <span class="kv-value">{{ inspectedTemplate.orientation ?? 'Auto' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Framework</span>
              <span class="kv-value">
                {{
                  inspectedTemplate.performance_framework_id
                    ? getFrameworkById(inspectedTemplate.performance_framework_id)?.name ?? '—'
                    : 'All Frameworks'
                }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Plan Tier</span>
              <span class="kv-value">{{ getScorecardLevelLabel(inspectedTemplate.scorecard_level_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Effective From</span>
              <span class="kv-value">{{ formatDisplayDate(inspectedTemplate.effective_from) }}</span>
            </div>
          </div>
        </BaseCollapsible>
      </div>
    </BaseDrawer>

    <!-- Status Band QuickCreateModal -->
    <QuickCreateModal
      v-model:show="bandModal.open"
      :title="bandModal.editId !== null ? 'Edit Band' : 'Create Band'"
      save-label="Save"
      :show-expand-button="false"
      width="md"
      @save="submitBandModal"
      @cancel="bandModal.open = false"
    >
      <div class="modal-form-stack">
        <BaseAlert
          v-if="bandModal.error"
          type="subtle"
          status="error"
          title="Cannot Save Band"
          :description="bandModal.error"
        />
        <div class="modal-grid-2">
          <FormSelect
            v-model="bandModal.performance_framework_id"
            label="Framework"
            placeholder="Select Framework"
            :options="bandModal.editId !== null ? frameworkOptions : unlockedFrameworkOptions"
            required
            :teleport="true"
          />
          <FormColorPicker
            v-model="bandModal.colour"
            label="Colour"
            placeholder="Select Colour"
            :options="bandColourOptions"
            required
            :teleport="true"
          />
          <FormInput
            v-model="bandModal.code"
            label="Code"
            placeholder=""
            required
          />
          <FormInput
            v-model="bandModal.name"
            label="Name"
            placeholder=""
            required
          />
          <FormInput
            v-model="bandModal.min_achievement_percent"
            type="number"
            label="Floor (%)"
            placeholder=""
            :min="0"
            :max="200"
            required
          />
          <FormInput
            v-model="bandModal.order"
            type="number"
            label="Order"
            placeholder=""
            :min="1"
          />
        </div>
        <FormCheckbox
          v-model="bandModal.triggers_alert"
          label="Triggers Alert"
          description="Notify the measure owner whenever an actual falls in this band."
        />
      </div>
    </QuickCreateModal>

    <!-- Evaluation Scheme Scope QuickCreateModal -->
    <QuickCreateModal
      v-model:show="scopeModal.open"
      :title="scopeModal.editId !== null ? 'Edit Scope' : 'Create Scope'"
      save-label="Save"
      :show-expand-button="false"
      width="md"
      @save="submitScopeModal"
      @cancel="scopeModal.open = false"
    >
      <div class="modal-form-stack">
        <BaseAlert
          v-if="scopeModal.error"
          type="subtle"
          status="error"
          title="Cannot Save Scope"
          :description="scopeModal.error"
        />
        <div class="modal-grid-2">
          <FormEntitySelect
            v-model="scopeModal.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            required
            :teleport="true"
            @update:model-value="onScopeEntityChanged"
          />
          <FormSelect
            v-model="scopeModal.evaluation_scheme_id"
            label="Scheme"
            placeholder="Select Scheme"
            :options="schemeOptions"
            required
            :teleport="true"
          />
          <FormSelect
            v-model="scopeModal.organization_unit_id"
            label="Unit"
            placeholder="Select Unit"
            :options="modalUnitOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="scopeModal.job_position_id"
            label="Position"
            placeholder="Select Position"
            :options="positionOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="scopeModal.position_category"
            label="Category"
            placeholder="Select Category"
            :options="positionCategoryOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormInput
            v-model="scopeModal.priority"
            type="number"
            label="Priority"
            placeholder=""
            :min="1"
            required
          />
          <FormInput
            v-model="scopeModal.effective_from"
            type="date"
            label="Effective From"
            required
          />
          <FormInput
            v-model="scopeModal.effective_to"
            type="date"
            label="Effective To"
          />
        </div>
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.setup-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.setup-top-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 24px;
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
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

@media (max-width: 900px) {
  .filter-panel-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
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
  cursor: pointer;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: none;
  background: transparent;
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
  text-align: center;
  padding-right: 24px;
  white-space: nowrap;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-nowrap {
  white-space: nowrap;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.inline-bool-cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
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

.drawer-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 20px;
}

.drawer-flush {
  padding: 0;
  overflow: hidden;
}

.table-card-header {
  padding: 16px 24px 12px;
}

.section-heading {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.drawer-bool-grid {
  display: flex;
  flex-direction: column;
  gap: 14px;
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
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
}

.kv-strong {
  font-weight: 600;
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

@media (max-width: 720px) {
  .kv-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
