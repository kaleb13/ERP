<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Plus,
  ArrowUp,
  ArrowDown,
  MoreVertical,
  Eye,
  Edit2,
  Lock,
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
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormColorPicker from '../../components/common/forms/FormColorPicker.vue';
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import {
  useStatusTransitionModal,
  type StatusTransitionOption
} from '../../composables/useStatusTransitionModal';
import {
  ratingLevelSetsStore,
  ratingLevelsStore,
  pmsEntitiesCatalog,
  lookupValueStatusOptions,
  getFrameworkBadgeColor,
  getFrameworkDisplayForSet,
  getFrameworkScoreMaxForSet,
  getExistingDefaultSetForFramework,
  getShareStatusLabel,
  getShareStatusBadgeColor,
  getSetLevels,
  getGuideTotal,
  getSetScopeLabel,
  nextRatingLevelSetId,
  nextRatingLevelId,
  type RatingLevelSetRecord,
  type LookupValueStatus
} from './ratingLevelSetData';
import {
  performanceFrameworksStore,
  isFrameworkVersionLocked
} from './performanceFrameworkData';
import {
  getRatingLevelSetLockInfo,
  getRatingLevelSetReferenceSummary
} from './pmsReferenceGuards';

const router = useRouter();
const { toast } = useToast();
const { confirmDelete } = useConfirmDelete();
const { openStateModal, openStatusModal } = useStatusTransitionModal();

const searchQuery = ref('');
const frameworkFilter = ref<string>('');
const scopeFilter = ref<string>('');
const statusFilter = ref<LookupValueStatus | ''>('');
const stateFilter = ref<'active' | 'inactive' | ''>('');

const sortKey = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);
const selectedRowIds = ref<number[]>([]);

const drawerSet = ref<RatingLevelSetRecord | null>(null);
const showDrawer = computed({
  get: () => drawerSet.value !== null,
  set: (val: boolean) => {
    if (!val) drawerSet.value = null;
  }
});

const drawerLevels = computed(() =>
  drawerSet.value ? getSetLevels(drawerSet.value.id) : []
);

const drawerGuideTotal = computed(() =>
  drawerSet.value ? getGuideTotal(drawerSet.value.id) : null
);

const drawerLockInfo = computed(() => getRatingLevelSetLockInfo(drawerSet.value));
const drawerReferenceSummary = computed(() =>
  drawerSet.value ? getRatingLevelSetReferenceSummary(drawerSet.value.id) : null
);

function stripRichHtml(html: string | null | undefined): string {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

const drawerDescriptionText = computed(() =>
  drawerSet.value ? stripRichHtml(drawerSet.value.description) : ''
);

const drawerBandsAlert = computed<{ title: string; description: string } | null>(() => {
  if (!drawerSet.value) return null;
  const lvls = drawerLevels.value;
  if (lvls.length < 2) {
    return {
      title: 'Minimum Bands Required',
      description: 'Add at least 2 rating level bands (including a 0.00 floor) before locking the framework version.'
    };
  }
  if (!lvls.some((l) => l.min_score === 0)) {
    return {
      title: 'Missing 0.00 Floor',
      description: 'Include one band with Min Score = 0.00 so every evaluation score resolves to a band.'
    };
  }
  const withGuide = lvls.filter((l) => l.guide_percent !== null);
  if (withGuide.length > 0 && withGuide.length < lvls.length) {
    return {
      title: 'Incomplete Guide Shares',
      description: 'Guide (%) must be blank on every band or filled on all bands and sum to 100%.'
    };
  }
  if (withGuide.length === lvls.length && withGuide.length > 0) {
    const total = Math.round(withGuide.reduce((s, l) => s + (l.guide_percent ?? 0), 0) * 100) / 100;
    if (total !== 100) {
      return {
        title: 'Guide Shares Must Total 100%',
        description: `Current guide share total is ${formatNumber(total)}%. Adjust shares to equal 100% or clear all guide percentages.`
      };
    }
  }
  return null;
});

const columns = ref<ColumnDef[]>([
  { key: 'set', label: 'Level Set Name', visible: true, sortable: true, hideable: false },
  { key: 'framework', label: 'Framework', visible: true, sortable: true },
  { key: 'default', label: 'Default', visible: true, sortable: true },
  { key: 'bands', label: 'Bands', visible: true, sortable: true },
  { key: 'guide', label: 'Guide (%)', visible: true, sortable: false },
  { key: 'scope', label: 'Scope', visible: true, sortable: true },
  { key: 'status', label: 'Status', visible: true, sortable: true },
  { key: 'state', label: 'State', visible: false, sortable: true },
  { key: 'actions', label: 'Actions', visible: true, sortable: false, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Level Set Name' },
  { key: 'framework', label: 'Framework' },
  { key: 'default', label: 'Default' },
  { key: 'bands', label: 'Bands' },
  { key: 'scope', label: 'Scope' },
  { key: 'status', label: 'Status' },
  { key: 'state', label: 'State' }
];

const frameworkOptions = computed(() =>
  performanceFrameworksStore.value
    .filter((f) => f.state === 'active')
    .map((f) => ({ value: String(f.id), label: `${f.name} (v${f.version})` }))
);

const editableFrameworkOptions = computed(() =>
  performanceFrameworksStore.value
    .filter((f) => f.state === 'active' && !isFrameworkVersionLocked(f))
    .map((f) => ({ value: String(f.id), label: `${f.name} (v${f.version})` }))
);

const scopeOptions = computed(() => [
  { value: 'platform', label: 'Platform Seed' },
  ...pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
]);

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({
    value: String(e.id),
    label: e.name,
    parentId: e.parent_id !== null && e.parent_id !== undefined ? String(e.parent_id) : null,
    type: e.type
  }))
);

const stateOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

const shareStatusTransitionOptions: StatusTransitionOption[] = [
  {
    value: 'PENDING',
    label: 'Pending',
    color: 'warning',
    description: 'Awaiting sharing review decision'
  },
  {
    value: 'ACCEPT_FOR_ALL',
    label: 'Accept for All',
    color: 'success',
    description: 'Shared across all entities on the platform'
  },
  {
    value: 'ACCEPT_FOR_THIS',
    label: 'Accept for This',
    color: 'blue',
    description: 'Accepted for the owning entity only'
  },
  {
    value: 'REJECT',
    label: 'Reject',
    color: 'error',
    description: 'Declined from shared reference catalog',
    requiresReason: true,
    reasonLabel: 'Rejection Reason'
  }
];

const isColVisible = (key: string) =>
  columns.value.find((c) => c.key === key)?.visible ?? true;

const visibleColCount = computed(() => columns.value.filter((c) => c.visible).length);

function handleToggleColumn(key: string) {
  const col = columns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) {
    col.visible = !col.visible;
  }
}

const activeFilterCount = computed(() => {
  let count = 0;
  if (frameworkFilter.value) count += 1;
  if (scopeFilter.value) count += 1;
  if (statusFilter.value) count += 1;
  if (stateFilter.value) count += 1;
  return count;
});

function resetFilters() {
  frameworkFilter.value = '';
  scopeFilter.value = '';
  statusFilter.value = '';
  stateFilter.value = '';
  currentPage.value = 1;
}

watch(searchQuery, () => {
  currentPage.value = 1;
});

function selectAllFiltered() {
  selectedRowIds.value = filteredRows.value.map((r) => r.id);
}

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = ratingLevelSetsStore.value.filter((s) => {
    if (frameworkFilter.value && s.performance_framework_id !== Number(frameworkFilter.value)) {
      return false;
    }
    if (scopeFilter.value === 'platform' && s.entity_id !== null) return false;
    if (
      scopeFilter.value &&
      scopeFilter.value !== 'platform' &&
      s.entity_id !== Number(scopeFilter.value)
    ) {
      return false;
    }
    if (statusFilter.value && s.status_lookup_value_id !== statusFilter.value) return false;
    if (stateFilter.value && s.state !== stateFilter.value) return false;
    if (!q) return true;
    const fwName = getFrameworkDisplayForSet(s.performance_framework_id);
    const descText = stripRichHtml(s.description).toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      descText.includes(q) ||
      fwName.toLowerCase().includes(q) ||
      getSetScopeLabel(s.entity_id).toLowerCase().includes(q)
    );
  });

  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    switch (sortKey.value) {
      case 'framework':
        return getFrameworkDisplayForSet(a.performance_framework_id).localeCompare(
          getFrameworkDisplayForSet(b.performance_framework_id)
        ) * dir;
      case 'default':
        return (Number(b.is_default) - Number(a.is_default)) * dir;
      case 'bands':
        return (getSetLevels(a.id).length - getSetLevels(b.id).length) * dir;
      case 'scope':
        return getSetScopeLabel(a.entity_id).localeCompare(getSetScopeLabel(b.entity_id)) * dir;
      case 'status':
        return getShareStatusLabel(a.status_lookup_value_id).localeCompare(
          getShareStatusLabel(b.status_lookup_value_id)
        ) * dir;
      case 'state':
        return a.state.localeCompare(b.state) * dir;
      case 'name':
      default:
        return a.name.localeCompare(b.name) * dir;
    }
  });
});

const paginatedRows = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredRows.value.slice(start, start + perPage.value);
});

const isAllSelected = computed(
  () =>
    paginatedRows.value.length > 0 &&
    paginatedRows.value.every((r) => selectedRowIds.value.includes(r.id))
);

const isPartiallySelected = computed(() => {
  const count = paginatedRows.value.filter((r) => selectedRowIds.value.includes(r.id)).length;
  return count > 0 && count < paginatedRows.value.length;
});

function toggleSelectAll(checked: boolean) {
  const pageIds = paginatedRows.value.map((r) => r.id);
  if (checked) {
    selectedRowIds.value = Array.from(new Set([...selectedRowIds.value, ...pageIds]));
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((id) => !pageIds.includes(id));
  }
}

function toggleSelectRow(id: number, checked: boolean) {
  if (checked) {
    if (!selectedRowIds.value.includes(id)) selectedRowIds.value = [...selectedRowIds.value, id];
  } else {
    selectedRowIds.value = selectedRowIds.value.filter((x) => x !== id);
  }
}

function toggleColumnSort(key: string) {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
}

function handleOpenStateTransition(row: RatingLevelSetRecord) {
  openStateModal({
    entityType: 'Rating Level Set',
    entityName: row.name,
    current: row.state,
    onApply: (nextState, reason) => {
      row.state = nextState;
      toast.success(
        `Rating level set "${row.name}" is now ${nextState === 'active' ? 'Active' : 'Inactive'}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
}

function handleOpenStatusTransition(row: RatingLevelSetRecord) {
  openStatusModal({
    entityType: 'Rating Level Set Status',
    entityName: row.name,
    current: row.status_lookup_value_id,
    currentLabel: getShareStatusLabel(row.status_lookup_value_id),
    currentColor: getShareStatusBadgeColor(row.status_lookup_value_id),
    options: shareStatusTransitionOptions,
    onApply: (nextStatus, reason) => {
      row.status_lookup_value_id = nextStatus as LookupValueStatus;
      toast.success(
        `Sharing status for "${row.name}" updated to ${getShareStatusLabel(row.status_lookup_value_id)}${reason ? ` (${reason})` : ''}.`
      );
    }
  });
}

function openView(row: RatingLevelSetRecord) {
  drawerSet.value = row;
}

function openEdit(row: RatingLevelSetRecord) {
  drawerSet.value = null;
  router.push(`/pms/rating-level-sets/${row.id}/edit`);
}

// ─── Quick-Create Modal (`<= 10` Required Parent Fields + Expand Full Form) ──
const showQuickCreateModal = ref(false);
const quickForm = reactive({
  entity_id: '',
  name: '',
  performance_framework_id: '',
  is_default: false
});
const quickErrors = reactive<Record<string, string>>({});

function clearQuickError(key: string) {
  if (quickErrors[key]) delete quickErrors[key];
}

function mintSlugCode(rawName: string, fallbackPrefix: string, taken: Set<string>): string {
  const base =
    rawName
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24) || fallbackPrefix;
  if (!taken.has(base)) {
    taken.add(base);
    return base;
  }
  let seq = 2;
  while (taken.has(`${base}_${seq}`)) seq += 1;
  const candidate = `${base}_${seq}`;
  taken.add(candidate);
  return candidate;
}

function openCreate() {
  quickForm.entity_id = '';
  quickForm.name = '';
  quickForm.performance_framework_id = '';
  quickForm.is_default = false;
  Object.keys(quickErrors).forEach((k) => delete quickErrors[k]);
  showQuickCreateModal.value = true;
}

const quickExistingDefault = computed(() =>
  getExistingDefaultSetForFramework(quickForm.performance_framework_id)
);

const quickDefaultDescription = computed(() => {
  if (!quickForm.performance_framework_id) {
    return 'Used when an evaluation scheme names no specific set for this framework.';
  }
  if (quickForm.is_default && quickExistingDefault.value) {
    return `Will replace "${quickExistingDefault.value.name} (${quickExistingDefault.value.code})" as default band set for this framework version.`;
  }
  if (!quickForm.is_default && !quickExistingDefault.value) {
    return 'No default band set exists for this framework version yet.';
  }
  return 'Used when an evaluation scheme names no specific set for this framework.';
});

function handleQuickCreateSave() {
  Object.keys(quickErrors).forEach((k) => delete quickErrors[k]);
  const cleanName = quickForm.name.trim();
  const entityId = quickForm.entity_id ? Number(quickForm.entity_id) : null;

  if (!cleanName) quickErrors.name = 'Name is required.';
  if (!quickForm.performance_framework_id) {
    quickErrors.performance_framework_id = 'Framework is required.';
  } else {
    const fwCheck = Number(quickForm.performance_framework_id);
    const fwRec = performanceFrameworksStore.value.find((f) => f.id === fwCheck);
    if (fwRec && isFrameworkVersionLocked(fwRec)) {
      quickErrors.performance_framework_id = 'Selected framework version is locked.';
    } else if (cleanName) {
      const duplicate = ratingLevelSetsStore.value.some(
        (s) =>
          s.performance_framework_id === fwCheck &&
          s.name.trim().toLowerCase() === cleanName.toLowerCase()
      );
      if (duplicate) {
        quickErrors.name = 'A set with this name already exists for this framework.';
      }
    }
  }
  if (Object.keys(quickErrors).length > 0) return;

  const fwId = Number(quickForm.performance_framework_id);
  if (quickForm.is_default) {
    for (const other of ratingLevelSetsStore.value) {
      if (other.performance_framework_id === fwId) other.is_default = false;
    }
  }

  const newId = nextRatingLevelSetId();
  const takenCodes = new Set(
    ratingLevelSetsStore.value
      .filter((s) => s.performance_framework_id === fwId)
      .map((s) => s.code.toUpperCase())
  );
  const code = mintSlugCode(cleanName, `RLS_${newId}`, takenCodes);
  ratingLevelSetsStore.value.unshift({
    id: newId,
    uuid: `rls-${newId}`,
    performance_framework_id: fwId,
    code,
    name: cleanName,
    description: null,
    is_default: quickForm.is_default,
    entity_id: entityId,
    status_lookup_value_id: 'PENDING',
    user_id: 1,
    state: 'active'
  });

  showQuickCreateModal.value = false;
  toast.success('Rating level set created.');
}

function handleExpandFullForm() {
  const query: Record<string, string> = {};
  if (quickForm.entity_id) query.entity_id = String(quickForm.entity_id);
  if (quickForm.name.trim()) query.name = quickForm.name.trim();
  if (quickForm.performance_framework_id) {
    query.performance_framework_id = String(quickForm.performance_framework_id);
  }
  if (quickForm.is_default) query.is_default = 'true';
  showQuickCreateModal.value = false;
  router.push({ path: '/pms/rating-level-sets/create', query });
}

// ─── Row `⋯` Action: `+ Add Rating Level` Dedicated Modal ────────────────────
const addLevelTargetSet = ref<RatingLevelSetRecord | null>(null);
const showAddLevelModal = computed({
  get: () => addLevelTargetSet.value !== null,
  set: (val: boolean) => {
    if (!val) addLevelTargetSet.value = null;
  }
});
const levelForm = reactive({
  name: '',
  min_score: '' as string | number,
  guide_percent: '' as string | number,
  colour: '',
  is_reward_eligible: false,
  is_underperformance: false,
  description: ''
});
const levelErrors = reactive<Record<string, string>>({});

function clearLevelError(key: string) {
  if (levelErrors[key]) delete levelErrors[key];
}

function onToggleModalReward(checked: boolean) {
  levelForm.is_reward_eligible = checked;
  if (checked && levelForm.is_underperformance) {
    levelForm.is_underperformance = false;
  }
}

function onToggleModalUnderperformance(checked: boolean) {
  levelForm.is_underperformance = checked;
  if (checked && levelForm.is_reward_eligible) {
    levelForm.is_reward_eligible = false;
  }
}

const modalTargetScoreMax = computed(() =>
  addLevelTargetSet.value
    ? getFrameworkScoreMaxForSet(addLevelTargetSet.value.performance_framework_id)
    : 100
);

/**
 * Checks the SQL all-or-nothing `guide_percent` rule (`hr_pms-v9.sql` L682) on the target set:
 * - If existing bands exist and all have `guide_percent === null`, hide/clear `Guide (%)` in quick add
 *   so adding one row cannot create an invalid partial-guide set.
 * - If existing bands use `guide_percent !== null`, require `Guide (%)` on the newly added band.
 */
const modalGuideMode = computed<'disabled_by_null_set' | 'required_by_guide_set' | 'optional_first_row'>(() => {
  if (!addLevelTargetSet.value) return 'optional_first_row';
  const lvls = getSetLevels(addLevelTargetSet.value.id);
  if (lvls.length === 0) return 'optional_first_row';
  const withGuide = lvls.filter((l) => l.guide_percent !== null);
  return withGuide.length > 0 ? 'required_by_guide_set' : 'disabled_by_null_set';
});

function openAddLevelModal(row: RatingLevelSetRecord) {
  const lockInfo = getRatingLevelSetLockInfo(row);
  if (lockInfo.locked) {
    toast.error(lockInfo.reason);
    return;
  }
  levelForm.name = '';
  levelForm.min_score = '';
  levelForm.guide_percent = '';
  levelForm.colour = '';
  levelForm.is_reward_eligible = false;
  levelForm.is_underperformance = false;
  levelForm.description = '';
  Object.keys(levelErrors).forEach((k) => delete levelErrors[k]);
  addLevelTargetSet.value = row;
}

function handleSaveRatingLevel() {
  const target = addLevelTargetSet.value;
  if (!target) return;
  const lockInfo = getRatingLevelSetLockInfo(target);
  if (lockInfo.locked) {
    toast.error(lockInfo.reason);
    return;
  }
  Object.keys(levelErrors).forEach((k) => delete levelErrors[k]);

  const existingLvls = getSetLevels(target.id);
  const cleanName = levelForm.name.trim();
  if (!cleanName) {
    levelErrors.name = 'Name is required.';
  } else if (existingLvls.some((l) => l.name.trim().toLowerCase() === cleanName.toLowerCase())) {
    levelErrors.name = 'Duplicate band name in set.';
  }

  const maxScore = modalTargetScoreMax.value;
  const rawMin = String(levelForm.min_score ?? '').trim();
  const numMin = Number(rawMin);
  if (rawMin === '') {
    levelErrors.min_score = 'Min score is required.';
  } else if (!Number.isFinite(numMin) || numMin < 0 || numMin > maxScore) {
    levelErrors.min_score = `Enter 0 to ${maxScore.toFixed(2)}.`;
  } else if (
    existingLvls.some((l) => Math.round(l.min_score * 100) / 100 === Math.round(numMin * 100) / 100)
  ) {
    levelErrors.min_score = 'Duplicate min score in set.';
  }

  if (modalGuideMode.value === 'disabled_by_null_set') {
    levelForm.guide_percent = '';
  }
  const rawGuide = String(levelForm.guide_percent ?? '').trim();
  const numGuide = Number(rawGuide);
  if (modalGuideMode.value === 'required_by_guide_set' && rawGuide === '') {
    levelErrors.guide_percent = 'Guide (%) is required because this set uses distribution guides.';
  } else if (rawGuide !== '' && (!Number.isFinite(numGuide) || numGuide < 0 || numGuide > 100)) {
    levelErrors.guide_percent = 'Must be between 0 and 100.';
  }

  if (Object.keys(levelErrors).length > 0) return;

  const takenCodes = new Set(existingLvls.map((l) => l.code.toUpperCase()));
  const newLvlId = nextRatingLevelId();
  const bandCode = mintSlugCode(cleanName, `BAND_${newLvlId}`, takenCodes);
  const roundedMin = Math.round(numMin * 100) / 100;
  const roundedGuide = rawGuide === '' ? null : Math.round(numGuide * 100) / 100;

  ratingLevelsStore.value.push({
    id: newLvlId,
    uuid: `rl-${target.id}-${newLvlId}`,
    rating_level_set_id: target.id,
    code: bandCode,
    name: cleanName,
    min_score: roundedMin,
    guide_percent: roundedGuide,
    is_reward_eligible: levelForm.is_reward_eligible,
    is_underperformance: levelForm.is_underperformance,
    description: levelForm.description.trim() || null,
    colour: levelForm.colour.trim() || null,
    order: existingLvls.length + 1,
    state: 'active'
  });

  // Auto-reindex `order` (`1 = best` / highest `min_score`) across this set
  const setLvls = ratingLevelsStore.value
    .filter((l) => l.rating_level_set_id === target.id)
    .sort((a, b) => b.min_score - a.min_score);
  setLvls.forEach((l, idx) => {
    l.order = idx + 1;
  });

  addLevelTargetSet.value = null;
  toast.success(`Rating level added to "${target.name}".`);
}

function handleToggleState(row: RatingLevelSetRecord) {
  handleOpenStateTransition(row);
}

async function handleDelete(row: RatingLevelSetRecord) {
  const lockInfo = getRatingLevelSetLockInfo(row);
  if (lockInfo.locked) {
    toast.error(lockInfo.reason);
    return;
  }
  const refSummary = getRatingLevelSetReferenceSummary(row.id);
  if (refSummary) {
    toast.error(`Cannot delete "${row.name}" — ${refSummary}`);
    return;
  }
  const ok = await confirmDelete({
    entityType: 'Rating Level Set',
    entityName: row.name
  });
  if (!ok) return;
  ratingLevelSetsStore.value = ratingLevelSetsStore.value.filter((s) => s.id !== row.id);
  ratingLevelsStore.value = ratingLevelsStore.value.filter(
    (l) => l.rating_level_set_id !== row.id
  );
  selectedRowIds.value = selectedRowIds.value.filter((id) => id !== row.id);
  if (drawerSet.value?.id === row.id) drawerSet.value = null;
  toast.success(`Deleted ${row.name}.`);
}

async function handleBulkDelete() {
  if (selectedRowIds.value.length === 0) return;
  const deletable = ratingLevelSetsStore.value.filter(
    (s) =>
      selectedRowIds.value.includes(s.id) &&
      !getRatingLevelSetLockInfo(s).locked &&
      !getRatingLevelSetReferenceSummary(s.id)
  );
  if (deletable.length === 0) {
    toast.error('Selected rating level sets belong to locked framework versions or are referenced by active rules.');
    return;
  }
  const count = deletable.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Rating Level Set' : 'Rating Level Sets',
    count
  });
  if (!ok) return;
  const ids = new Set(deletable.map((s) => s.id));
  ratingLevelSetsStore.value = ratingLevelSetsStore.value.filter((s) => !ids.has(s.id));
  ratingLevelsStore.value = ratingLevelsStore.value.filter(
    (l) => !ids.has(l.rating_level_set_id)
  );
  if (drawerSet.value && ids.has(drawerSet.value.id)) drawerSet.value = null;
  selectedRowIds.value = [];
  toast.success(`Deleted ${count} rating level set${count === 1 ? '' : 's'}.`);
}

function getRowActionItems(row: RatingLevelSetRecord): DropdownMenuItem[] {
  const lockInfo = getRatingLevelSetLockInfo(row);
  const refSummary = getRatingLevelSetReferenceSummary(row.id);
  return [
    { key: 'view', label: 'View', icon: Eye, onClick: () => openView(row) },
    { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => openEdit(row) },
    {
      key: 'add-level',
      label: 'Add Rating Level',
      icon: Plus,
      disabled: lockInfo.locked,
      onClick: () => openAddLevelModal(row)
    },
    { key: 'div-state', divider: true },
    {
      key: 'toggle-state',
      label: row.state === 'active' ? 'Deactivate' : 'Activate',
      icon: Power,
      disabled: lockInfo.locked,
      onClick: () => handleToggleState(row)
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      destructive: true,
      disabled: lockInfo.locked || Boolean(refSummary),
      onClick: () => handleDelete(row)
    }
  ];
}

function formatNumber(value: number | null): string {
  if (value === null || Number.isNaN(value)) return '—';
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function formatGuideTotal(setId: number): string {
  const total = getGuideTotal(setId);
  if (total === null) return 'None';
  return `${formatNumber(total)}%`;
}
</script>

<template>
  <div class="list-page">
    <AppBreadcrumb :items="[{ label: 'Rating Level Sets' }]" :noMargin="true" />

    <AppDataTable
      title="Rating Level Sets"
      subtitle="Named result band sets defining final evaluation labels, minimum score thresholds, guide shares, and consequence triggers."
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search set..."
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
        <AppButton variant="primary" size="md" @click="openCreate">
          <template #icon-left><Plus :size="15" /></template>
          Create Set
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="frameworkFilter"
            label="Framework"
            placeholder="Select Framework"
            :options="[{ value: '', label: 'All Frameworks' }, ...frameworkOptions]"
            :clearable="true"
            :teleport="true"
            @update:model-value="currentPage = 1"
          />
          <FormSelect
            v-model="scopeFilter"
            label="Scope"
            placeholder="Select Scope"
            :options="[{ value: '', label: 'All Scopes' }, ...scopeOptions]"
            :clearable="true"
            :teleport="true"
            @update:model-value="currentPage = 1"
          />
          <FormSelect
            v-model="statusFilter"
            label="Status"
            placeholder="Select Status"
            :options="[{ value: '', label: 'All Statuses' }, ...lookupValueStatusOptions]"
            :clearable="true"
            :teleport="true"
            @update:model-value="currentPage = 1"
          />
          <FormSelect
            v-model="stateFilter"
            label="State"
            placeholder="Select State"
            :options="[{ value: '', label: 'All States' }, ...stateOptions]"
            :clearable="true"
            :teleport="true"
            @update:model-value="currentPage = 1"
          />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="secondary-gray" size="md" @click="resetFilters">
            Reset Filters
          </AppButton>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th v-if="isColVisible('set')" class="th-lead">
              <div class="lead-cell-wrap">
                <span class="lead-check-wrap" @click.stop>
                  <FormCheckbox
                    :modelValue="isAllSelected"
                    :indeterminate="isPartiallySelected"
                    size="sm"
                    aria-label="Select all rating level sets on page"
                    @update:modelValue="(v) => toggleSelectAll(Boolean(v))"
                  />
                </span>
                <button type="button" class="th-sort-btn" @click="toggleColumnSort('name')">
                  <span>Level Set Name</span>
                  <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                  <ArrowDown v-else-if="sortKey === 'name' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
                </button>
              </div>
            </th>
            <th v-if="isColVisible('framework')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('framework')">
                <span>Framework</span>
                <ArrowUp v-if="sortKey === 'framework' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'framework' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('default')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('default')">
                <span>Default</span>
                <ArrowUp v-if="sortKey === 'default' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'default' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('bands')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('bands')">
                <span>Bands</span>
                <ArrowUp v-if="sortKey === 'bands' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'bands' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('guide')">Guide (%)</th>
            <th v-if="isColVisible('scope')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('scope')">
                <span>Scope</span>
                <ArrowUp v-if="sortKey === 'scope' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'scope' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('status')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('status')">
                <span>Status</span>
                <ArrowUp v-if="sortKey === 'status' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'status' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('state')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('state')">
                <span>State</span>
                <ArrowUp v-if="sortKey === 'state' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'state' && sortOrder === 'desc'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedRows.length === 0">
            <td :colspan="visibleColCount" class="empty-cell">
              No rating level sets match the active filters.
            </td>
          </tr>
          <tr
            v-for="row in paginatedRows"
            :key="row.id"
            class="clickable-row"
            :class="{ 'row-selected': selectedRowIds.includes(row.id) }"
            @click="openView(row)"
          >
            <td v-if="isColVisible('set')" class="td-lead">
              <div class="lead-cell-wrap">
                <span class="lead-check-wrap" @click.stop>
                  <FormCheckbox
                    :modelValue="selectedRowIds.includes(row.id)"
                    size="sm"
                    :aria-label="`Select ${row.code}`"
                    @update:modelValue="(v) => toggleSelectRow(row.id, Boolean(v))"
                  />
                </span>
                <div class="lead-text-stack">
                  <span class="cell-primary">{{ row.name }}</span>
                  <span class="cell-subtext tabular-nums">{{ row.code }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('framework')">
              <BaseBadge :color="getFrameworkBadgeColor(row.performance_framework_id)" size="sm" rounded="pill">
                {{ getFrameworkDisplayForSet(row.performance_framework_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('default')">
              <div class="inline-bool-cell">
                <FormCheckbox
                  :modelValue="row.is_default"
                  size="sm"
                  disabled
                  :aria-label="`Default set for ${row.code}`"
                />
                <span>{{ row.is_default ? 'Yes' : 'No' }}</span>
              </div>
            </td>
            <td v-if="isColVisible('bands')" class="tabular-nums">
              {{ getSetLevels(row.id).length }}
            </td>
            <td v-if="isColVisible('guide')" class="tabular-nums">
              {{ formatGuideTotal(row.id) }}
            </td>
            <td v-if="isColVisible('scope')" class="cell-nowrap">
              {{ getSetScopeLabel(row.entity_id) }}
            </td>
            <td v-if="isColVisible('status')" @click.stop>
              <BaseBadge
                clickable
                :color="getShareStatusBadgeColor(row.status_lookup_value_id)"
                size="sm"
                rounded="pill"
                title="Click to change sharing status"
                @click="handleOpenStatusTransition(row)"
              >
                {{ getShareStatusLabel(row.status_lookup_value_id) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('state')" @click.stop>
              <BaseBadge
                clickable
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                rounded="pill"
                title="Click to change record state"
                @click="handleOpenStateTransition(row)"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getRowActionItems(row)" align="right" minWidth="164px">
                <template #trigger="{ toggle }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    aria-label="Level set actions"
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
      :totalCount="filteredRows.length"
      :showChangeStatus="false"
      :showActivate="false"
      :showDeactivate="false"
      :showDuplicate="false"
      :showEdit="false"
      :showExport="false"
      :showMore="false"
      @selectAll="selectAllFiltered"
      @delete="handleBulkDelete"
      @close="selectedRowIds = []"
      @clear="selectedRowIds = []"
    />

    <!-- Right Drawer: Rating Level Set Inspector -->
    <BaseDrawer
      v-model:show="showDrawer"
      position="right"
      width="760px"
      :title="drawerSet?.name ?? ''"
      :subtitle="drawerSet?.code ?? ''"
    >
      <template v-if="drawerSet" #badge>
        <BaseTooltip
          v-if="drawerLockInfo.locked"
          text="Locked by Owning Framework Version"
          :supporting-text="drawerLockInfo.reason"
          placement="bottom"
          arrow-align="end"
          :click-to-open="true"
        >
          <BaseBadge color="blue" size="sm" rounded="pill" clickable>
            <template #icon-left><Lock :size="12" /></template>
            Locked Set
          </BaseBadge>
        </BaseTooltip>
        <BaseBadge
          v-else
          clickable
          :color="drawerSet.state === 'active' ? 'success' : 'gray'"
          size="sm"
          rounded="pill"
          title="Click to change record state"
          @click="handleOpenStateTransition(drawerSet)"
        >
          {{ drawerSet.state === 'active' ? 'Active' : 'Inactive' }}
        </BaseBadge>
      </template>

      <div v-if="drawerSet" class="drawer-stack">
        <section class="drawer-card drawer-flush">
          <div class="table-card-header">
            <h3 class="section-heading">Rating Levels</h3>
            <span class="drawer-section-count tabular-nums">
              {{ drawerLevels.length }} bands
            </span>
          </div>
          <div v-if="drawerBandsAlert" class="drawer-alert-pad">
            <BaseAlert
              type="subtle"
              status="warning"
              :title="drawerBandsAlert.title"
              :description="drawerBandsAlert.description"
            />
          </div>
          <div class="drawer-table-wrap">
            <table class="erp-table drawer-table">
              <thead>
                <tr>
                  <th class="th-lead">Band</th>
                  <th>Min Score</th>
                  <th>Guide (%)</th>
                  <th>Reward</th>
                  <th>Underperf.</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="drawerLevels.length === 0">
                  <td colspan="5" class="empty-cell">No result bands defined yet.</td>
                </tr>
                <tr v-for="lvl in drawerLevels" :key="lvl.id">
                  <td class="td-lead">
                    <div class="band-cell-wrap">
                      <span
                        v-if="lvl.colour"
                        class="band-color-dot"
                        :style="{ backgroundColor: lvl.colour }"
                      />
                      <div class="lead-text-stack">
                        <span class="cell-primary">{{ lvl.name }}</span>
                        <span v-if="lvl.description" class="cell-subtext band-desc-subtext">
                          {{ lvl.description }}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td class="tabular-nums">{{ formatNumber(lvl.min_score) }}</td>
                  <td class="tabular-nums">
                    {{ lvl.guide_percent !== null ? `${formatNumber(lvl.guide_percent)}%` : '—' }}
                  </td>
                  <td>
                    <div class="inline-bool-cell">
                      <FormCheckbox :modelValue="lvl.is_reward_eligible" size="sm" disabled />
                      <span>{{ lvl.is_reward_eligible ? 'Yes' : 'No' }}</span>
                    </div>
                  </td>
                  <td>
                    <div class="inline-bool-cell">
                      <FormCheckbox :modelValue="lvl.is_underperformance" size="sm" disabled />
                      <span>{{ lvl.is_underperformance ? 'Yes' : 'No' }}</span>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <BaseCollapsible title="Details" :default-open="false" radius="md" chevronPosition="inline">
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Code</span>
              <span class="kv-value kv-strong tabular-nums">{{ drawerSet.code }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Framework</span>
              <BaseBadge :color="getFrameworkBadgeColor(drawerSet.performance_framework_id)" size="sm" rounded="pill">
                {{ getFrameworkDisplayForSet(drawerSet.performance_framework_id) }}
              </BaseBadge>
            </div>
            <div class="kv-item">
              <span class="kv-label">Scope</span>
              <span class="kv-value">{{ getSetScopeLabel(drawerSet.entity_id) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Default</span>
              <span class="kv-value">{{ drawerSet.is_default ? 'Yes' : 'No' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Guide Total</span>
              <span class="kv-value tabular-nums">
                {{ drawerGuideTotal !== null ? `${formatNumber(drawerGuideTotal)}%` : 'None' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Status</span>
              <BaseBadge
                clickable
                :color="getShareStatusBadgeColor(drawerSet.status_lookup_value_id)"
                size="sm"
                rounded="pill"
                title="Click to change sharing status"
                @click="handleOpenStatusTransition(drawerSet)"
              >
                {{ getShareStatusLabel(drawerSet.status_lookup_value_id) }}
              </BaseBadge>
            </div>
            <div class="kv-item">
              <span class="kv-label">State</span>
              <span class="kv-value">{{ drawerSet.state === 'active' ? 'Active' : 'Inactive' }}</span>
            </div>
            <div v-if="drawerReferenceSummary" class="kv-item kv-span-full">
              <span class="kv-label">Active References</span>
              <span class="kv-value">{{ drawerReferenceSummary }}</span>
            </div>
            <div class="kv-item kv-span-full">
              <span class="kv-label">Description</span>
              <span class="kv-value">{{ drawerDescriptionText || '—' }}</span>
            </div>
          </div>
        </BaseCollapsible>
      </div>

      <template #footer>
        <AppButton variant="secondary-gray" size="md" @click="showDrawer = false">
          Close
        </AppButton>
        <BaseTooltip
          v-if="drawerSet && drawerLockInfo.locked"
          :text="drawerLockInfo.reason"
          placement="top"
          theme="dark"
        >
          <span>
            <AppButton variant="primary" size="md" disabled>
              Edit
            </AppButton>
          </span>
        </BaseTooltip>
        <AppButton v-else-if="drawerSet" variant="primary" size="md" @click="openEdit(drawerSet)">
          Edit
        </AppButton>
      </template>
    </BaseDrawer>

    <!-- Quick-Create Modal: Create Rating Level Set (`<= 10` Required Parent Fields + Expand Full Form) -->
    <QuickCreateModal
      v-model:show="showQuickCreateModal"
      title="Create Set"
      save-label="Save"
      :show-expand-button="true"
      width="md"
      @save="handleQuickCreateSave"
      @expand="handleExpandFullForm"
    >
      <div class="modal-form-stack">
        <div class="modal-grid-2">
          <FormEntitySelect
            v-model="quickForm.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            :clearable="true"
            :teleport="true"
          />
          <FormInput
            v-model="quickForm.name"
            label="Name"
            placeholder=""
            required
            :error="quickErrors.name"
            @update:model-value="clearQuickError('name')"
          />
          <FormSelect
            v-model="quickForm.performance_framework_id"
            label="Framework"
            placeholder="Select Framework"
            :options="editableFrameworkOptions"
            required
            :error="quickErrors.performance_framework_id"
            :teleport="true"
            @update:model-value="clearQuickError('performance_framework_id')"
          />
        </div>
        <FormCheckbox
          v-model="quickForm.is_default"
          size="md"
          label="Default Set"
          :description="quickDefaultDescription"
        />
      </div>
    </QuickCreateModal>

    <!-- Dedicated Modal: `+ Add Rating Level` (Compact 6-Field Child Line Form) -->
    <QuickCreateModal
      v-model:show="showAddLevelModal"
      :title="addLevelTargetSet ? `Add Rating Level — ${addLevelTargetSet.name}` : 'Add Rating Level'"
      save-label="Save"
      :show-expand-button="false"
      width="md"
      @save="handleSaveRatingLevel"
    >
      <div class="modal-form-stack">
        <div class="modal-grid-2">
          <FormInput
            v-model="levelForm.name"
            label="Name"
            placeholder=""
            required
            :error="levelErrors.name"
            @update:model-value="clearLevelError('name')"
          />
          <FormColorPicker
            v-model="levelForm.colour"
            label="Colour"
            :clearable="true"
            :teleport="true"
          />
          <FormInput
            v-model="levelForm.min_score"
            type="number"
            :min="0"
            :max="modalTargetScoreMax"
            :step="1"
            label="Min Score"
            placeholder=""
            required
            :hint="`0.00 – ${modalTargetScoreMax.toFixed(2)}`"
            :error="levelErrors.min_score"
            @update:model-value="clearLevelError('min_score')"
          />
          <FormInput
            v-if="modalGuideMode !== 'disabled_by_null_set'"
            v-model="levelForm.guide_percent"
            type="number"
            :min="0"
            :max="100"
            :step="1"
            label="Guide (%)"
            placeholder=""
            :required="modalGuideMode === 'required_by_guide_set'"
            :error="levelErrors.guide_percent"
            @update:model-value="clearLevelError('guide_percent')"
          />
        </div>
        <div class="modal-checkbox-grid">
          <FormCheckbox
            :model-value="levelForm.is_reward_eligible"
            size="sm"
            label="Reward Eligible"
            description="Qualifies evaluations in this band for rewards."
            @update:model-value="(v) => onToggleModalReward(Boolean(v))"
          />
          <FormCheckbox
            :model-value="levelForm.is_underperformance"
            size="sm"
            label="Underperformance"
            description="Starts capacity-building and consequence counters."
            @update:model-value="(v) => onToggleModalUnderperformance(Boolean(v))"
          />
        </div>
        <FormTextarea
          v-model="levelForm.description"
          label="Description"
          placeholder=""
          :rows="3"
        />
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.list-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.modal-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 640px) {
  .modal-grid-2,
  .modal-checkbox-grid {
    grid-template-columns: 1fr;
  }
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.th-lead,
.td-lead {
  padding-left: 24px !important;
  min-width: 240px;
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lead-check-wrap {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}

.lead-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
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
  color: var(--alias-color-icon-secondary);
}

.th-actions,
.td-actions {
  width: 80px;
  text-align: center;
  padding-right: 24px !important;
  white-space: nowrap;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm);
  font-weight: 500;
  line-height: 18px;
  color: var(--alias-color-text-secondary);
  white-space: nowrap;
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs);
  font-weight: 400;
  line-height: 16px;
  color: var(--alias-color-text-tertiary);
}

.cell-nowrap {
  white-space: nowrap;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.empty-cell {
  text-align: left;
  padding: 32px 24px !important;
  color: var(--alias-color-text-tertiary) !important;
  font-size: var(--qmt-font-size-sm);
}

.btn-action-dots {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: var(--alias-radius-lg);
  background: transparent;
  color: var(--alias-color-icon-tertiary);
  cursor: pointer;
  outline: none !important;
  box-shadow: none !important;
}

.btn-action-dots:hover {
  background: var(--alias-color-background-hover);
  color: var(--alias-color-icon-secondary);
}

/* Right Drawer */
.drawer-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.drawer-card {
  background: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl);
  padding: 20px;
}

.drawer-flush {
  padding: 0;
  overflow: hidden;
}

.table-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 24px;
}

.drawer-alert-pad {
  padding: 0 24px 14px;
}

.band-desc-subtext {
  white-space: normal;
  max-width: 260px;
}

.drawer-table-wrap {
  width: 100%;
  overflow-x: auto;
}

.drawer-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-family: var(--qmt-font-family-sans);
}

.drawer-table th {
  height: 34px;
  padding: 7px 14px;
  font-size: var(--qmt-font-size-xs);
  font-weight: 600;
  line-height: 16px;
  color: var(--alias-color-text-secondary);
  border-top: 1px solid var(--alias-color-border-subtle);
  border-bottom: 1px solid var(--alias-color-border-subtle);
  background: var(--alias-color-background-primary);
  white-space: nowrap;
}

.drawer-table td {
  height: 38px;
  padding: 7px 14px;
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  line-height: 18px;
  color: var(--alias-color-text-secondary);
  border-bottom: 1px solid var(--alias-color-border-subtle);
  vertical-align: middle;
}

.drawer-table tbody tr {
  height: auto !important;
}

.drawer-table tbody tr:hover td {
  background: var(--alias-color-background-primary);
}

.section-heading {
  margin: 0;
  font-size: var(--qmt-font-size-md);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

.drawer-section-count {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  color: var(--alias-color-text-tertiary);
}

.band-cell-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.band-color-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.inline-bool-cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.kv-span-full {
  grid-column: 1 / -1;
}

.kv-label {
  font-size: var(--qmt-font-size-xs);
  font-weight: 500;
  color: var(--alias-color-text-tertiary);
}

.kv-value {
  font-size: var(--qmt-font-size-sm);
  font-weight: 400;
  color: var(--alias-color-text-secondary);
}

.kv-strong {
  font-weight: 600;
}
</style>
