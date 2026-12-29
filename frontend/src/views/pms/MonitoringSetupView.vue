<script setup lang="ts">
import { computed, onActivated, onDeactivated, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Plus,
  FileText,
  Columns,
  Building2,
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
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import FormSheet from './FormSheet.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal, type StatusTransitionOption } from '../../composables/useStatusTransitionModal';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import {
  performanceFormTemplatesStore,
  performanceFormColumnsStore,
  evaluationSchemeScopesStore,
  monitoringEvaluationSchemesCatalog,
  pmsEntitiesCatalog,
  pmsFrameworksCatalog,
  pmsScorecardLevelsCatalog,
  pmsOrgUnitsCatalog,
  pmsJobPositionsCatalog,
  formPurposeOptions,
  templateGovernanceOptions,
  positionCategoryOptions,
  getFormPurposeLabel,
  getFormPurposeBadgeColor,
  getTemplateGovernanceLabel,
  getTemplateGovernanceBadgeColor,
  getPositionCategoryLabel,
  isFrameworkLocked,
  getTemplateColumns,
  getFormSheetProps,
  isFormTemplateLocked,
  getScorecardLevelLabel,
  getEvaluationSchemeById,
  getJobPositionById,
  getEntityById,
  getFrameworkById,
  syncMonitoringCatalogs,
  nextSchemeScopeId,
  type PerformanceFormTemplateRecord,
  type EvaluationSchemeScopeRecord,
  type FormPurposeType,
  type GovernanceStatusType,
  type PositionCategoryType
} from './monitoringSetupData';

import { getOrgUnitRefById, pmsEmployeesCatalog } from './scorecardData';
import { performancePeriodsStore } from './performancePeriodData';
import { evaluationSchemesStore } from './evaluationSchemeData';
import { todayIso } from './actionPlanData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { openStateModal, openStatusModal } = useStatusTransitionModal();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmDelete();

const templateGovernanceTransitionOptions: StatusTransitionOption[] = templateGovernanceOptions.map((o) => ({
  value: o.value,
  label: o.label,
  color: getTemplateGovernanceBadgeColor(o.value),
  requiresReason: o.value === 'reject',
  reasonLabel: o.value === 'reject' ? 'Rejection Reason' : undefined
}));

type SetupTabKey = 'templates' | 'scopes';

function parseTabQuery(val: unknown): SetupTabKey {
  if (val === 'scopes') return 'scopes';
  return 'templates';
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

const tplColumns = ref<ColumnDef[]>([
  { key: 'template', label: 'Form Name', visible: true, sortable: true, hideable: false },
  { key: 'purpose', label: 'Purpose', visible: true, sortable: true },
  { key: 'framework', label: 'Framework', visible: true, sortable: true },
  { key: 'tier', label: 'Level', visible: true, sortable: false },
  { key: 'cols', label: 'Columns', visible: true, sortable: false },
  { key: 'effective', label: 'Effective', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const tplSortOptions: SortOption[] = [
  { key: 'name', label: 'Form Name' },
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

const tplView = ref<'table' | 'cards'>('cards');

const openTemplate = (id: number) => router.push(`/pms/monitoring-setup/form-templates/${id}`);

function getTemplateActionItems(row: PerformanceFormTemplateRecord): DropdownMenuItem[] {
  const locked = isFormTemplateLocked(row);
  return [
    {
      key: 'view',
      label: 'View',
      icon: Eye,
      onClick: () => {
        openTemplate(row.id);
      }
    },
    {
      key: 'edit',
      label: 'Edit',
      icon: Edit2,
      disabled: locked,
      onClick: () => router.push(`/pms/monitoring-setup/form-templates/${row.id}/edit`)
    },
    {
      key: 'new-version',
      label: 'Create Version',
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
      disabled: locked,
      onClick: async () => {
        if (locked) {
          toast.error('Prescribed forms and forms in use cannot be deleted.');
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
const scopeSort = ref('scheme');
const scopeSortOrder = ref<'asc' | 'desc'>('asc');
const scopePage = ref(1);
const scopePerPage = ref(10);
const selectedScopeIds = ref<number[]>([]);

const scopeColumns = ref<ColumnDef[]>([
  { key: 'scheme', label: 'Evaluation Scheme', visible: true, sortable: true, hideable: false },
  { key: 'entity', label: 'Entity', visible: true, sortable: true },
  { key: 'unit', label: 'Unit', visible: true, sortable: false },
  { key: 'position', label: 'Position', visible: true, sortable: false },
  { key: 'category', label: 'Category', visible: true, sortable: false },
  { key: 'priority', label: 'Priority', visible: false, sortable: true },
  { key: 'effective', label: 'Effective', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: true, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const scopeSortOptions: SortOption[] = [
  { key: 'priority', label: 'Priority' },
  { key: 'scheme', label: 'Evaluation Scheme' },
  { key: 'entity', label: 'Entity' },
  { key: 'effective', label: 'Effective' }
];

const toggleScopeSort = (key: string) => {
  scopeSortOrder.value = scopeSort.value === key && scopeSortOrder.value === 'asc' ? 'desc' : 'asc';
  scopeSort.value = key;
};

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
  errors: {} as Record<string, string>
});

const modalUnitOptions = computed(() => {
  const entId = Number(scopeModal.entity_id);
  const list = entId
    ? pmsOrgUnitsCatalog.filter((u) => u.entity_id === entId)
    : pmsOrgUnitsCatalog;
  return list.map((u) => ({ value: String(u.id), label: u.name }));
});

function openScopeModal(row: EvaluationSchemeScopeRecord | null) {
  scopeModal.errors = {};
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
    scopeModal.effective_from = todayIso();
    scopeModal.effective_to = '';
  }
  scopeModal.open = true;
}

/** The frameworks an entity runs, taken from its own periods or the nearest entity above it that has any. */
function frameworksRunBy(entityId: number): Set<number> {
  for (let id: number | null = entityId; id; id = getEntityById(id)?.parent_id ?? null) {
    const own = performancePeriodsStore.value.filter((p) => p.entity_id === id);
    if (own.length) return new Set(own.map((p) => p.performance_framework_id));
  }
  return new Set();
}

const modalSchemeOptions = computed(() => {
  const run = frameworksRunBy(Number(scopeModal.entity_id));
  const allowed = new Set(
    monitoringEvaluationSchemesCatalog
      .filter((s) => run.has(s.performance_framework_id) || String(s.id) === scopeModal.evaluation_scheme_id)
      .map((s) => String(s.id))
  );
  return schemeOptions.value.filter((o) => allowed.has(o.value));
});

/** Positions held in the chosen entity and unit; all of them where nobody is recorded yet. */
const modalPositionOptions = computed(() => {
  const held = new Set(
    pmsEmployeesCatalog
      .filter(
        (e) =>
          e.entity_id === Number(scopeModal.entity_id) &&
          (!scopeModal.organization_unit_id || e.organization_unit_id === Number(scopeModal.organization_unit_id))
      )
      .map((e) => String(e.job_position_id))
  );
  return held.size
    ? positionOptions.value.filter((o) => held.has(o.value) || o.value === scopeModal.job_position_id)
    : positionOptions.value;
});

function onScopeEntityChanged() {
  scopeModal.evaluation_scheme_id = '';
  scopeModal.organization_unit_id = '';
  scopeModal.job_position_id = '';
}

const schemeSubject = (id: number) =>
  evaluationSchemesStore.value.find((s) => s.code === getEvaluationSchemeById(id)?.code)?.subject_lookup_value_id;

type ScopeValues = Omit<EvaluationSchemeScopeRecord, 'id' | 'priority' | 'state'>;

/** Active scopes for exactly the same people whose dates overlap. A scope for fewer people is nearer, so it never ties. */
function scopesForSamePeople(scope: ScopeValues, ownId: number | null): EvaluationSchemeScopeRecord[] {
  return evaluationSchemeScopesStore.value.filter(
    (s) =>
      s.id !== ownId &&
      s.state === 'active' &&
      s.entity_id === scope.entity_id &&
      s.organization_unit_id === scope.organization_unit_id &&
      s.job_position_id === scope.job_position_id &&
      s.position_category === scope.position_category &&
      (!s.effective_to || s.effective_to >= scope.effective_from) &&
      (!scope.effective_to || s.effective_from <= scope.effective_to)
  );
}

/** Other schemes competing for the same people. Schemes for different subjects (a unit, an employee) never compete. */
function competingScopes(scope: ScopeValues, ownId: number | null): EvaluationSchemeScopeRecord[] {
  const subject = schemeSubject(scope.evaluation_scheme_id);
  return scopesForSamePeople(scope, ownId).filter((s) => {
    if (s.evaluation_scheme_id === scope.evaluation_scheme_id) return false;
    const other = schemeSubject(s.evaluation_scheme_id);
    return !subject || !other || subject === other;
  });
}

const scopeValues = computed<ScopeValues>(() => ({
  entity_id: Number(scopeModal.entity_id),
  evaluation_scheme_id: Number(scopeModal.evaluation_scheme_id),
  organization_unit_id: scopeModal.organization_unit_id ? Number(scopeModal.organization_unit_id) : null,
  job_position_id: scopeModal.job_position_id ? Number(scopeModal.job_position_id) : null,
  position_category: scopeModal.position_category || null,
  effective_from: scopeModal.effective_from,
  effective_to: scopeModal.effective_to || null
}));

const scopeRivals = computed(() => {
  const v = scopeValues.value;
  const complete =
    v.entity_id &&
    v.evaluation_scheme_id &&
    v.effective_from &&
    (v.organization_unit_id || v.job_position_id || v.position_category);
  return complete ? competingScopes(v, scopeModal.editId) : [];
});

const priorityHint = computed(
  () =>
    `${scopeRivals.value
      .map((s) => `${getEvaluationSchemeById(s.evaluation_scheme_id)?.name} (priority ${s.priority})`)
      .join(' and ')} already covers these people. The lower number wins.`
);

/** Stored when nothing competes; leaves room for a later scope to go above or below it. */
const DEFAULT_SCOPE_PRIORITY = 10;

/** Why an inactive scope cannot simply be switched on, or an empty string. */
function activationBlocker(row: EvaluationSchemeScopeRecord): string {
  if (scopesForSamePeople(row, row.id).some((s) => s.evaluation_scheme_id === row.evaluation_scheme_id)) {
    return 'This evaluation scheme already covers these people on these dates.';
  }
  const tie = competingScopes(row, row.id).find((s) => s.priority === row.priority);
  return tie
    ? `${getEvaluationSchemeById(tie.evaluation_scheme_id)?.name} has the same priority for these people. Edit this scope and change its priority first.`
    : '';
}

function setScopeState(row: EvaluationSchemeScopeRecord, next: 'active' | 'inactive') {
  const blocker = next === 'active' && row.state !== 'active' ? activationBlocker(row) : '';
  if (blocker) {
    toast.warning(blocker);
    return;
  }
  row.state = next;
  toast.info(`Scheme scope marked ${next}.`);
}

function submitScopeModal() {
  const errors: Record<string, string> = {};
  if (!scopeModal.entity_id) errors.entity = 'Entity is required.';
  if (!scopeModal.evaluation_scheme_id) errors.scheme = 'Evaluation Scheme is required.';
  if (!scopeModal.organization_unit_id && !scopeModal.job_position_id && !scopeModal.position_category) {
    errors.people = 'Pick a unit, a position or a category.';
  }
  const priorityNum = Number(scopeModal.priority);
  const clash = scopeRivals.value.length > 0;
  if (clash && !scopeModal.priority) errors.priority = 'Priority is required.';
  else if (clash && (!Number.isInteger(priorityNum) || priorityNum < 1)) errors.priority = 'Use a whole number from 1.';
  if (!scopeModal.effective_from) errors.effective_from = 'Effective From is required.';
  else if (scopeModal.effective_to && scopeModal.effective_to < scopeModal.effective_from) {
    errors.effective_to = 'Effective To must be after Effective From.';
  }

  if (Object.keys(errors).length === 0) {
    const tie = scopeRivals.value.find((s) => s.priority === priorityNum);
    if (
      scopesForSamePeople(scopeValues.value, scopeModal.editId).some(
        (s) => s.evaluation_scheme_id === scopeValues.value.evaluation_scheme_id
      )
    ) {
      errors.scheme = 'This scheme already covers these people on these dates.';
    } else if (tie) {
      errors.priority = `${getEvaluationSchemeById(tie.evaluation_scheme_id)?.name} already has priority ${priorityNum}.`;
    }
  }
  scopeModal.errors = errors;
  if (Object.keys(errors).length) return;

  const saved = evaluationSchemeScopesStore.value.find((s) => s.id === scopeModal.editId);
  const payload = {
    ...scopeValues.value,
    priority: clash ? priorityNum : saved?.priority ?? DEFAULT_SCOPE_PRIORITY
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
        setScopeState(row, row.state === 'active' ? 'inactive' : 'active');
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

type SelectionTarget = 'templates' | 'scopes';

function getSelectionRef(target: SelectionTarget) {
  switch (target) {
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
    case 'templates':
      return selectedTplIds.value.length;
    case 'scopes':
      return selectedScopeIds.value.length;
  }
});

function clearActiveSelection() {
  selectedTplIds.value = [];
  selectedScopeIds.value = [];
}

async function handleActiveBulkDelete() {
  const count = activeSelectedCount.value;
  if (count === 0) return;

  if (activeTab.value === 'templates') {
    const blocked = selectedTplIds.value.some((id) => {
      const t = performanceFormTemplatesStore.value.find((x) => x.id === id);
      return !t || isFormTemplateLocked(t);
    });
    if (blocked) {
      toast.error('Prescribed forms and forms in use cannot be deleted.');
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
          label="Form Templates"
          :value="performanceFormTemplatesStore.filter((t) => t.state === 'active').length"
          subtext="Directive forms and your own"
          :icon="FileText"
          :show-menu="false"
        />
        <MetricCard
          label="Template Columns"
          :value="performanceFormColumnsStore.filter((c) => c.state === 'active').length"
          subtext="On all active forms"
          :icon="Columns"
          :show-menu="false"
        />
        <MetricCard
          label="Scheme Scopes"
          :value="evaluationSchemeScopesStore.filter((s) => s.state === 'active').length"
          subtext="Evaluation rule assignments"
          :icon="Sliders"
          :show-menu="false"
        />
        <MetricCard
          label="Covered Entities"
          :value="new Set(evaluationSchemeScopesStore.filter((s) => s.state === 'active').map((s) => s.entity_id)).size"
          subtext="Entities with scoped schemes"
          :icon="Building2"
          :show-menu="false"
        />
      </div>

      <BaseTabs v-model="activeTab" :tabs="setupTabs" type="rounded" size="sm" />
    </section>

    <!-- TAB 3: FORM TEMPLATES -->
    <AppDataTable
      v-if="activeTab === 'templates'"
      title="Form Templates"
      subtitle="How each plan, report and evaluation form looks when it prints."
      v-model:view="tplView"
      viewStorageKey="pms-form-templates-view"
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
          size="md"
          @click="router.push('/pms/monitoring-setup/form-templates/create')"
        >
          <template #icon-left><Plus :size="15" /></template>
          Create Form Template
        </AppButton>
      </template>

      <template #cards>
        <p v-if="paginatedTemplates.length === 0" class="template-cards-empty">No form templates match your search or filters.</p>
        <div v-else class="template-cards">
          <article
            v-for="row in paginatedTemplates"
            :key="row.id"
            class="template-card list-card"
            :class="{ 'is-selected': selectedTplIds.includes(row.id) }"
            @click="openTemplate(row.id)"
          >
            <div class="template-thumb" aria-hidden="true">
              <FormSheet v-bind="getFormSheetProps(row)" />
            </div>
            <div class="template-card-info">
              <span @click.stop>
                <FormCheckbox
                  size="sm"
                  :model-value="selectedTplIds.includes(row.id)"
                  :aria-label="`Select ${row.name}`"
                  @update:model-value="(v) => setRowSelected('templates', row.id, Boolean(v))"
                />
              </span>
              <div class="template-card-text">
                <button type="button" class="template-card-name" @click.stop="openTemplate(row.id)">{{ row.name }}</button>
                <span class="cell-subtext">Version {{ row.version }} · {{ getFormPurposeLabel(row.purpose) }}</span>
              </div>
              <BaseBadge
                  clickable
                  :color="getTemplateGovernanceBadgeColor(row.governance_status)"
                  size="sm"
                  rounded="pill"
                  @click.stop="openStatusModal({
                    entityType: 'Form Template',
                    entityName: `${row.name} (${row.code})`,
                    current: row.governance_status,
                    options: templateGovernanceTransitionOptions,
                    onApply: (next) => { row.governance_status = next as GovernanceStatusType; }
                  })"
                >
                  {{ getTemplateGovernanceLabel(row.governance_status) }}
                </BaseBadge>
              <span @click.stop>
                <BaseDropdownMenu :items="getTemplateActionItems(row)" align="right" minWidth="180px">
                  <template #trigger="{ toggle }">
                    <button type="button" class="btn-action-dots" aria-label="Template actions" @click.stop="toggle">
                      <MoreVertical :size="16" />
                    </button>
                  </template>
                </BaseDropdownMenu>
              </span>
            </div>
          </article>
        </div>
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
          <AppButton variant="outline" size="md" @click="resetTplFilters">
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
                    :modelValue="isPageAllSelected(paginatedTemplates, selectedTplIds)"
                    :indeterminate="isPagePartial(paginatedTemplates, selectedTplIds)"
                    aria-label="Select all form templates on page"
                    @update:modelValue="(v) => setPageSelected(paginatedTemplates, 'templates', Boolean(v))"
                  />
              </th>
              <th class="th-row-num">#</th>
              <th v-if="isColVisible(tplColumns, 'template')" class="th-lead">
                <div class="lead-cell-wrap">

                  <span>Form Name</span>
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
              @click="openTemplate(row.id)"
            >
              <td class="td-checkbox" @click.stop>
                <FormCheckbox size="sm"
                    :modelValue="selectedTplIds.includes(row.id)"
                    :aria-label="`Select ${row.code}`"
                    @update:modelValue="(v) => setRowSelected('templates', row.id, Boolean(v))"
                  />
              </td>
              <td class="td-row-num tabular-nums">{{ ((tplPage - 1) * tplPerPage) + _rowIdx + 1 }}</td>
              <td v-if="isColVisible(tplColumns, 'template')" class="td-lead" @click.stop>
                <div class="lead-cell-wrap">

                  <div class="lead-text-stack" @click="openTemplate(row.id)">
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
              <td v-if="isColVisible(tplColumns, 'status')" @click.stop>
                <BaseBadge
                  clickable
                  :color="getTemplateGovernanceBadgeColor(row.governance_status)"
                  size="sm"
                  rounded="pill"
                  @click="openStatusModal({
                    entityType: 'Form Template',
                    entityName: `${row.name} (${row.code})`,
                    current: row.governance_status,
                    options: templateGovernanceTransitionOptions,
                    onApply: (next) => { row.governance_status = next as GovernanceStatusType; }
                  })"
                >
                  {{ getTemplateGovernanceLabel(row.governance_status) }}
                </BaseBadge>
              </td>
              <td v-if="isColVisible(tplColumns, 'state')" @click.stop>
                <BaseBadge
                  clickable
                  :color="row.state === 'active' ? 'success' : 'gray'"
                  size="sm"
                  rounded="pill"
                  @click="openStateModal({
                    entityType: 'Form Template',
                    entityName: `${row.name} (${row.code})`,
                    current: row.state,
                    onApply: (next) => { row.state = next; }
                  })"
                >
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
      subtitle="Which people are evaluated with which evaluation scheme. Anyone not covered here gets the framework's default scheme."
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
        <AppButton variant="primary" size="md" @click="openScopeModal(null)">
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
            label="Evaluation Scheme"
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
          <AppButton variant="outline" size="md" @click="resetScopeFilters">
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
                    :modelValue="isPageAllSelected(paginatedScopes, selectedScopeIds)"
                    :indeterminate="isPagePartial(paginatedScopes, selectedScopeIds)"
                    aria-label="Select all scheme scopes on page"
                    @update:modelValue="(v) => setPageSelected(paginatedScopes, 'scopes', Boolean(v))"
                  />
              </th>
              <th class="th-row-num">#</th>
              <th v-if="isColVisible(scopeColumns, 'scheme')" class="th-lead">
                <div class="lead-cell-wrap">

                  <button type="button" class="th-sort-btn" @click="toggleScopeSort('scheme')">
                  <span>Evaluation Scheme</span>
                  <ArrowUp v-if="scopeSort === 'scheme' && scopeSortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="scopeSort === 'scheme'" :size="16" class="th-sort-icon" />
                </button>
                </div>
              </th>
              <th v-if="isColVisible(scopeColumns, 'entity')">
                <button type="button" class="th-sort-btn" @click="toggleScopeSort('entity')">
                  <span>Entity</span>
                  <ArrowUp v-if="scopeSort === 'entity' && scopeSortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="scopeSort === 'entity'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible(scopeColumns, 'unit')">Unit</th>
              <th v-if="isColVisible(scopeColumns, 'position')">Position</th>
              <th v-if="isColVisible(scopeColumns, 'category')">Category</th>
              <th v-if="isColVisible(scopeColumns, 'priority')">
                <button type="button" class="th-sort-btn" @click="toggleScopeSort('priority')">
                  <span>Priority</span>
                  <ArrowUp v-if="scopeSort === 'priority' && scopeSortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="scopeSort === 'priority'" :size="16" class="th-sort-icon" />
                </button>
              </th>
              <th v-if="isColVisible(scopeColumns, 'effective')">
                <button type="button" class="th-sort-btn" @click="toggleScopeSort('effective')">
                  <span>Effective</span>
                  <ArrowUp v-if="scopeSort === 'effective' && scopeSortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="scopeSort === 'effective'" :size="16" class="th-sort-icon" />
                </button>
              </th>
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
                <FormCheckbox size="sm"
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
                {{ row.position_category ? getPositionCategoryLabel(row.position_category) : 'Any Category' }}
              </td>
              <td v-if="isColVisible(scopeColumns, 'priority')" class="tabular-nums">
                {{ row.priority }}
              </td>
              <td v-if="isColVisible(scopeColumns, 'effective')" class="cell-nowrap">
                {{
                  row.effective_to
                    ? formatDisplayDateRange(row.effective_from, row.effective_to)
                    : formatDisplayDate(row.effective_from)
                }}
              </td>
              <td v-if="isColVisible(scopeColumns, 'state')" @click.stop>
                <BaseBadge
                  clickable
                  :color="row.state === 'active' ? 'success' : 'gray'"
                  size="sm"
                  rounded="pill"
                  @click="openStateModal({
                    entityType: 'Scheme Scope',
                    entityName: getEvaluationSchemeById(row.evaluation_scheme_id)?.name ?? `Scope #${row.id}`,
                    current: row.state,
                    onApply: (next) => setScopeState(row, next)
                  })"
                >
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
        <div class="modal-grid-2">
          <FormEntitySelect
            v-model="scopeModal.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            required
            :error="scopeModal.errors.entity"
            :teleport="true"
            @update:model-value="onScopeEntityChanged"
          />
          <FormSelect
            v-model="scopeModal.evaluation_scheme_id"
            label="Evaluation Scheme"
            placeholder="Select Scheme"
            :options="modalSchemeOptions"
            :disabled="!scopeModal.entity_id"
            required
            :error="scopeModal.errors.scheme"
            :teleport="true"
          />
          <FormSelect
            v-model="scopeModal.organization_unit_id"
            label="Unit"
            placeholder="Select Unit"
            :options="modalUnitOptions"
            :disabled="!scopeModal.entity_id"
            hint="Also covers the units under it."
            :error="scopeModal.errors.people"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="scopeModal.job_position_id"
            label="Position"
            placeholder="Select Position"
            :options="modalPositionOptions"
            :disabled="!scopeModal.entity_id"
            :clearable="true"
            :teleport="true"
          />
          <FormSelect
            v-model="scopeModal.position_category"
            class="modal-grid-full"
            label="Category"
            placeholder="Select Category"
            :options="positionCategoryOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormInput
            v-if="scopeRivals.length > 0"
            v-model="scopeModal.priority"
            class="modal-grid-full"
            type="number"
            label="Priority"
            placeholder=""
            :min="1"
            required
            :hint="priorityHint"
            hint-tone="info"
            :error="scopeModal.errors.priority"
          />
          <FormInput
            v-model="scopeModal.effective_from"
            type="date"
            label="Effective From"
            required
            :error="scopeModal.errors.effective_from"
          />
          <FormInput
            v-model="scopeModal.effective_to"
            type="date"
            label="Effective To"
            hint="Leave empty if it has no end."
            :error="scopeModal.errors.effective_to"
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

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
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

.modal-grid-full {
  grid-column: 1 / -1;
}

@media (max-width: 720px) {
  .kv-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}

.template-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}

.template-cards-empty {
  margin: 0;
  padding: 32px 16px;
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
}

.template-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  cursor: pointer;
}

.template-thumb {
  height: 200px;
  overflow: hidden;
  display: flex;
  justify-content: center;
  padding: 16px 16px 0;
  background: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  pointer-events: none;
}

/* The real sheet, drawn small. */
.template-thumb :deep(.form-sheet) {
  zoom: 0.42;
  flex: none;
  width: 620px;
}

.template-card-info {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
}

.template-card-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.template-card-name {
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  text-align: left;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
}

</style>
