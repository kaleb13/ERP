<script setup lang="ts">
import { computed, onActivated, onDeactivated, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  ArrowDown,
  ArrowUp,
  Building2,
  Check,
  Edit2,
  Eye,
  GitBranch,
  Layers,
  Monitor,
  MoreVertical,
  Plus,
  Store,
  Trash2,
  X
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import TableFloatingBar from '../../components/common/tables/TableFloatingBar.vue';
import { useConfirmModal } from '../../composables/useConfirmDelete';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import {
  entitiesStore,
  getCostingRuleLabel,
  getEntityById,
  getEntityChildren,
  getOutletsForEntity,
  getPosTypeLabel,
  LEVEL_META,
  outletsStore,
  posTypeOptions,
  resolveEntityLogo,
  type CompanyEntityRecord,
  type EntityLevelKey,
  type EntityTabKey,
  type OutletRecord
} from './companySetupData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { openStateModal } = useStatusTransitionModal();
const { confirmDelete, confirmActivate, confirmDeactivate } = useConfirmModal();

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Entities' }];

// ── Top Card Metrics (Above-the-Metrics Rule: housed inside top card above tabs) ──
const groupCount = computed(
  () => entitiesStore.value.filter((e) => e.entity_type_key === 'business_group').length
);
const organizationCount = computed(
  () => entitiesStore.value.filter((e) => e.entity_type_key === 'organization').length
);
const branchAndShopCount = computed(
  () =>
    entitiesStore.value.filter(
      (e) => e.entity_type_key === 'branch' || e.entity_type_key === 'branch_shop'
    ).length
);
const activeOutletCount = computed(
  () => outletsStore.value.filter((o) => o.state === 'active').length
);

const tabs = computed<BaseTabItem<EntityTabKey>[]>(() => [
  { id: 'business_group', label: 'Business Group', icon: Building2, count: groupCount.value },
  { id: 'organization', label: 'Organization', icon: Layers, count: organizationCount.value },
  {
    id: 'branch',
    label: 'Branch',
    icon: GitBranch,
    count: entitiesStore.value.filter((e) => e.entity_type_key === 'branch').length
  },
  {
    id: 'branch_shop',
    label: 'Branch Shop',
    icon: Store,
    count: entitiesStore.value.filter((e) => e.entity_type_key === 'branch_shop').length
  },
  { id: 'outlet', label: 'Outlet', icon: Monitor, count: outletsStore.value.length }
]);

const validTabs = new Set<EntityTabKey>([
  'business_group',
  'organization',
  'branch',
  'branch_shop',
  'outlet'
]);

const initialTab =
  typeof route.query.tab === 'string' && validTabs.has(route.query.tab as EntityTabKey)
    ? (route.query.tab as EntityTabKey)
    : 'business_group';

const activeTab = ref<EntityTabKey>(initialTab);

const isViewActive = ref(true);

onActivated(() => {
  isViewActive.value = true;
});

onDeactivated(() => {
  isViewActive.value = false;
});

watch(activeTab, (tab) => {
  if (!isViewActive.value || route.path !== '/company-setup/entities') return;
  selectedIds.value = [];
  currentPage.value = 1;
  if (route.query.tab !== tab) {
    router.replace({ query: { ...route.query, tab } });
  }
});

watch(
  () => route.query.tab,
  (tab) => {
    if (!isViewActive.value || route.path !== '/company-setup/entities') return;
    if (typeof tab === 'string' && validTabs.has(tab as EntityTabKey) && tab !== activeTab.value) {
      activeTab.value = tab as EntityTabKey;
    }
  }
);

const activeMeta = computed(() => LEVEL_META[activeTab.value]);

// ── Filters, Sort, Columns, Pagination ───────────────────────────────────────
const searchQuery = ref('');
const filterPosType = ref('');
const filterState = ref('');
const currentSort = ref('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);

const sortOptions: SortOption[] = [
  { key: 'name', label: 'Name' },
  { key: 'parent', label: 'Parent Entity' },
  { key: 'pos_type', label: 'POS Type' },
  { key: 'state', label: 'State' }
];

const tableColumns = computed<ColumnDef[]>(() => {
  if (activeTab.value === 'business_group') {
    return [
      { key: 'name', label: 'Entity', visible: true, sortable: true, hideable: false },
      { key: 'children', label: 'Organizations', visible: true },
      { key: 'pos_type', label: 'POS Type', visible: true, sortable: true },
      { key: 'costing', label: 'Costing & Currency', visible: true },
      { key: 'state', label: 'State', visible: true, sortable: true },
      { key: 'actions', label: 'Actions', visible: true, hideable: false }
    ];
  }
  if (activeTab.value === 'outlet') {
    return [
      { key: 'name', label: 'Outlet', visible: true, sortable: true, hideable: false },
      { key: 'parent', label: 'Parent Entity', visible: true, sortable: true },
      { key: 'location', label: 'Default Stock Location', visible: true },
      { key: 'pos_type', label: 'POS Type', visible: true, sortable: true },
      { key: 'state', label: 'State', visible: true, sortable: true },
      { key: 'actions', label: 'Actions', visible: true, hideable: false }
    ];
  }
  return [
    { key: 'name', label: 'Entity', visible: true, sortable: true, hideable: false },
    { key: 'parent', label: 'Parent Entity', visible: true, sortable: true },
    { key: 'children', label: activeMeta.value.childLabel, visible: true },
    { key: 'pos_type', label: 'POS Type', visible: true, sortable: true },
    { key: 'costing', label: 'Costing & Currency', visible: false },
    { key: 'state', label: 'State', visible: true, sortable: true },
    { key: 'actions', label: 'Actions', visible: true, hideable: false }
  ];
});

const visibleColumnCount = computed(
  () => tableColumns.value.filter((c) => c.visible !== false).length
);

const hiddenColKeys = ref<Record<string, boolean>>({});
const isColVisible = (key: string) => {
  if (hiddenColKeys.value[key] !== undefined) return !hiddenColKeys.value[key];
  return tableColumns.value.find((c) => c.key === key)?.visible !== false;
};

const handleToggleColumn = (key: string) => {
  const col = tableColumns.value.find((c) => c.key === key);
  if (col && col.hideable !== false) {
    hiddenColKeys.value[key] = isColVisible(key);
  }
};

const handleSortColumn = (key: string) => {
  if (currentSort.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    currentSort.value = key;
    sortOrder.value = 'asc';
  }
};

const activeFilterCount = computed(
  () => [filterPosType.value, filterState.value].filter(Boolean).length
);

const resetFilters = () => {
  filterPosType.value = '';
  filterState.value = '';
  currentPage.value = 1;
};

watch([searchQuery, filterPosType, filterState], () => {
  currentPage.value = 1;
});

const getChildSummary = (row: CompanyEntityRecord): { count: number; label: string } => {
  if (row.entity_type_key === 'branch_shop') {
    const outs = getOutletsForEntity(row.id);
    return {
      count: outs.length,
      label: outs.length === 1 ? '1 Outlet' : `${outs.length} Outlets`
    };
  }
  const kids = getEntityChildren(row.id);
  const unitLabel =
    row.entity_type_key === 'business_group'
      ? 'Organization'
      : row.entity_type_key === 'organization'
        ? 'Branch'
        : 'Branch Shop';
  return {
    count: kids.length,
    label: kids.length === 1 ? `1 ${unitLabel}` : `${kids.length} ${unitLabel}${unitLabel === 'Branch' ? 'es' : 's'}`
  };
};

const filteredEntities = computed(() => {
  if (activeTab.value === 'outlet') return [];
  const q = searchQuery.value.trim().toLowerCase();
  const list = entitiesStore.value.filter((row) => {
    if (row.entity_type_key !== activeTab.value) return false;
    if (q) {
      const parent = getEntityById(row.parent_id)?.name ?? '';
      const hay = `${row.name} ${row.code} ${row.abbreviation} ${parent}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filterPosType.value && row.pos_type !== filterPosType.value) return false;
    if (filterState.value && row.state !== filterState.value) return false;
    return true;
  });

  const mult = sortOrder.value === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    const valA =
      currentSort.value === 'parent'
        ? (getEntityById(a.parent_id)?.name ?? '').toLowerCase()
        : String((a as any)[currentSort.value] ?? '').toLowerCase();
    const valB =
      currentSort.value === 'parent'
        ? (getEntityById(b.parent_id)?.name ?? '').toLowerCase()
        : String((b as any)[currentSort.value] ?? '').toLowerCase();
    return valA.localeCompare(valB) * mult;
  });
});

const filteredOutlets = computed(() => {
  if (activeTab.value !== 'outlet') return [];
  const q = searchQuery.value.trim().toLowerCase();
  const list = outletsStore.value.filter((o) => {
    if (q) {
      const parent = getEntityById(o.entity_id)?.name ?? '';
      const hay = `${o.name} ${o.code} ${parent} ${o.default_location_name}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filterPosType.value && o.pos_type !== filterPosType.value) return false;
    if (filterState.value && o.state !== filterState.value) return false;
    return true;
  });
  const mult = sortOrder.value === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    const valA =
      currentSort.value === 'parent'
        ? (getEntityById(a.entity_id)?.name ?? '').toLowerCase()
        : String((a as any)[currentSort.value] ?? a.name).toLowerCase();
    const valB =
      currentSort.value === 'parent'
        ? (getEntityById(b.entity_id)?.name ?? '').toLowerCase()
        : String((b as any)[currentSort.value] ?? b.name).toLowerCase();
    return valA.localeCompare(valB) * mult;
  });
});

const totalEntries = computed(() =>
  activeTab.value === 'outlet' ? filteredOutlets.value.length : filteredEntities.value.length
);

const paginatedEntities = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredEntities.value.slice(start, start + perPage.value);
});

const paginatedOutlets = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredOutlets.value.slice(start, start + perPage.value);
});

// ── Selection ────────────────────────────────────────────────────────────────
const selectedIds = ref<number[]>([]);

const currentPageIds = computed(() =>
  activeTab.value === 'outlet'
    ? paginatedOutlets.value.map((o) => o.id)
    : paginatedEntities.value.map((e) => e.id)
);

const isAllSelected = computed(
  () =>
    currentPageIds.value.length > 0 &&
    currentPageIds.value.every((id) => selectedIds.value.includes(id))
);

const isPartiallySelected = computed(
  () =>
    currentPageIds.value.some((id) => selectedIds.value.includes(id)) &&
    !isAllSelected.value
);

const toggleSelectAll = (checked: boolean) => {
  if (checked) {
    selectedIds.value = Array.from(new Set([...selectedIds.value, ...currentPageIds.value]));
  } else {
    const remove = new Set(currentPageIds.value);
    selectedIds.value = selectedIds.value.filter((id) => !remove.has(id));
  }
};

const toggleRowSelect = (id: number, checked: boolean) => {
  if (checked) {
    if (!selectedIds.value.includes(id)) selectedIds.value.push(id);
  } else {
    selectedIds.value = selectedIds.value.filter((x) => x !== id);
  }
};

// ── Quick Create Modal ───────────────────────────────────────────────────────
const showQuickCreate = ref(false);
const quickForm = ref({
  name: '',
  parent_id: '',
  code: '',
  abbreviation: '',
  pos_type: 'retail' as 'retail' | 'hospitality' | 'mixed' | '',
  is_group: true,
  default_location_name: ''
});
const quickErrors = ref<Record<string, string>>({});

const quickParentOptions = computed(() => {
  if (activeTab.value === 'outlet') {
    return entitiesStore.value
      .filter((e) => e.entity_type_key === 'branch' || e.entity_type_key === 'branch_shop')
      .map((e) => ({ value: String(e.id), label: `${e.name} (${e.code})` }));
  }
  const parentLevel = activeMeta.value.parentLevel;
  if (!parentLevel) return [];
  return entitiesStore.value
    .filter((e) => e.entity_type_key === parentLevel)
    .map((e) => ({ value: String(e.id), label: `${e.name} (${e.code})` }));
});

const openQuickCreate = () => {
  const defaultParent = quickParentOptions.value[0]?.value ?? '';
  const seq =
    activeTab.value === 'outlet'
      ? outletsStore.value.length + 1
      : entitiesStore.value.filter((e) => e.entity_type_key === activeTab.value).length + 1;
  quickForm.value = {
    name: '',
    parent_id: defaultParent,
    code: `QMT-${activeMeta.value.codePrefix}-${String(seq).padStart(3, '0')}`,
    abbreviation: '',
    pos_type: 'retail',
    is_group: activeTab.value !== 'branch_shop',
    default_location_name: 'Main Storefront Shelf'
  };
  quickErrors.value = {};
  showQuickCreate.value = true;
};

const saveQuickCreate = () => {
  const errs: Record<string, string> = {};
  if (!quickForm.value.name.trim()) errs.name = 'Name is required.';
  if (activeMeta.value.parentLevel && !quickForm.value.parent_id) {
    errs.parent_id = `Select a parent ${activeMeta.value.parentLabel}.`;
  }
  quickErrors.value = errs;
  if (Object.keys(errs).length > 0) return;

  if (activeTab.value === 'outlet') {
    const nextId = Math.max(500, ...outletsStore.value.map((o) => o.id)) + 1;
    outletsStore.value.unshift({
      id: nextId,
      uuid: `out-${nextId}`,
      code: quickForm.value.code.trim() || `OUT-${nextId}`,
      name: quickForm.value.name.trim(),
      entity_id: Number(quickForm.value.parent_id),
      default_location_name: quickForm.value.default_location_name.trim() || 'Default Stock Location',
      pos_type: quickForm.value.pos_type,
      state: 'active'
    });
    toast.success(`Outlet "${quickForm.value.name.trim()}" created.`);
    showQuickCreate.value = false;
    return;
  }

  const nextId = Math.max(100, ...entitiesStore.value.map((e) => e.id)) + 1;
  const trimmedName = quickForm.value.name.trim();
  const abbr =
    quickForm.value.abbreviation.trim().toUpperCase() ||
    trimmedName
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 3)
      .toUpperCase();

  const parentEntity = quickForm.value.parent_id ? getEntityById(Number(quickForm.value.parent_id)) : null;

  entitiesStore.value.unshift({
    id: nextId,
    uuid: `ent-${nextId}`,
    code: quickForm.value.code.trim() || `QMT-${nextId}`,
    name: trimmedName,
    abbreviation: abbr,
    entity_type_key: activeTab.value as EntityLevelKey,
    parent_id: quickForm.value.parent_id ? Number(quickForm.value.parent_id) : null,
    pos_type: quickForm.value.pos_type,
    is_group: quickForm.value.is_group,
    has_detail: false,
    state: 'active',
    legal_name: trimmedName,
    trade_name: trimmedName,
    legal_entity_type_id: 'plc',
    date_established: new Date().toISOString().slice(0, 10),
    tin: '',
    vat_reg_number: '',
    vat_reg_date: '',
    tax_center: 'Bole Woreda',
    email: '',
    phone: '',
    house_number: '',
    is_primary: false,
    logo_url: resolveEntityLogo(parentEntity ?? null),
    costing_rule: 'wac',
    base_currency_id: 'ETB',
    sectors: ['Retail & Distribution'],
    primary_sector: 'Retail & Distribution',
    latitude: '',
    longitude: ''
  });
  toast.success(`${activeMeta.value.singular} "${trimmedName}" created.`);
  showQuickCreate.value = false;
};

const handleExpandFullForm = () => {
  showQuickCreate.value = false;
  router.push({
    path: '/company-setup/entities/create',
    query: {
      type: activeTab.value === 'outlet' ? 'branch_shop' : activeTab.value,
      name: quickForm.value.name || undefined,
      parent_id: quickForm.value.parent_id || undefined,
      code: quickForm.value.code || undefined,
      abbreviation: quickForm.value.abbreviation || undefined,
      pos_type: quickForm.value.pos_type || undefined,
      is_group: quickForm.value.is_group ? '1' : '0'
    }
  });
};

// ── Navigation & Actions ─────────────────────────────────────────────────────
const goToDetail = (entity: CompanyEntityRecord) => {
  router.push(`/company-setup/entities/${entity.id}`);
};

const goToEdit = (entity: CompanyEntityRecord) => {
  router.push(`/company-setup/entities/${entity.id}/edit`);
};

const handleToggleEntityState = async (entity: CompanyEntityRecord) => {
  const next = entity.state === 'active' ? 'inactive' : 'active';
  const ok = await (next === 'inactive' ? confirmDeactivate : confirmActivate)({
    entityType: activeMeta.value.singular,
    entityName: entity.name
  });
  if (!ok) return;
  entity.state = next;
  toast.success(`${entity.name} marked as ${next === 'active' ? 'Active' : 'Inactive'}.`);
};

const handleDeleteEntity = async (entity: CompanyEntityRecord) => {
  const ok = await confirmDelete({
    entityType: activeMeta.value.singular,
    entityName: entity.name
  });
  if (!ok) return;
  entitiesStore.value = entitiesStore.value.filter((e) => e.id !== entity.id);
  selectedIds.value = selectedIds.value.filter((id) => id !== entity.id);
  toast.success(`Deleted "${entity.name}".`);
};

const handleToggleOutletState = async (outlet: OutletRecord) => {
  const next = outlet.state === 'active' ? 'inactive' : 'active';
  const ok = await (next === 'inactive' ? confirmDeactivate : confirmActivate)({
    entityType: 'Outlet',
    entityName: outlet.name
  });
  if (!ok) return;
  outlet.state = next;
  toast.success(`${outlet.name} marked as ${next === 'active' ? 'Active' : 'Inactive'}.`);
};

const handleDeleteOutlet = async (outlet: OutletRecord) => {
  const ok = await confirmDelete({
    entityType: 'Outlet',
    entityName: outlet.name
  });
  if (!ok) return;
  outletsStore.value = outletsStore.value.filter((o) => o.id !== outlet.id);
  selectedIds.value = selectedIds.value.filter((id) => id !== outlet.id);
  toast.success(`Deleted "${outlet.name}".`);
};

const bulkActivate = async () => {
  if (selectedIds.value.length === 0) return;
  const ok = await confirmActivate({
    entityType: activeMeta.value.label,
    entityName: `${selectedIds.value.length} selected items`,
    count: selectedIds.value.length
  });
  if (!ok) return;
  const set = new Set(selectedIds.value);
  if (activeTab.value === 'outlet') {
    outletsStore.value.forEach((o) => {
      if (set.has(o.id)) o.state = 'active';
    });
  } else {
    entitiesStore.value.forEach((e) => {
      if (set.has(e.id)) e.state = 'active';
    });
  }
  toast.success(`${selectedIds.value.length} record(s) activated.`);
  selectedIds.value = [];
};

const bulkDeactivate = async () => {
  if (selectedIds.value.length === 0) return;
  const ok = await confirmDeactivate({
    entityType: activeMeta.value.label,
    entityName: `${selectedIds.value.length} selected items`,
    count: selectedIds.value.length
  });
  if (!ok) return;
  const set = new Set(selectedIds.value);
  if (activeTab.value === 'outlet') {
    outletsStore.value.forEach((o) => {
      if (set.has(o.id)) o.state = 'inactive';
    });
  } else {
    entitiesStore.value.forEach((e) => {
      if (set.has(e.id)) e.state = 'inactive';
    });
  }
  toast.success(`${selectedIds.value.length} record(s) deactivated.`);
  selectedIds.value = [];
};

const bulkDelete = async () => {
  if (selectedIds.value.length === 0) return;
  const ok = await confirmDelete({
    entityType: activeMeta.value.label,
    entityName: `${selectedIds.value.length} selected items`,
    count: selectedIds.value.length
  });
  if (!ok) return;
  const set = new Set(selectedIds.value);
  const count = selectedIds.value.length;
  if (activeTab.value === 'outlet') {
    outletsStore.value = outletsStore.value.filter((o) => !set.has(o.id));
  } else {
    entitiesStore.value = entitiesStore.value.filter((e) => !set.has(e.id));
  }
  selectedIds.value = [];
  toast.success(`Removed ${count} record(s).`);
};

const getEntityActionItems = (row: CompanyEntityRecord): DropdownMenuItem[] => [
  { key: 'view', label: 'View', icon: Eye, onClick: () => goToDetail(row) },
  { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => goToEdit(row) },
  {
    key: 'state',
    label: row.state === 'active' ? 'Deactivate' : 'Activate',
    icon: row.state === 'inactive' ? Check : X,
    onClick: () => handleToggleEntityState(row)
  },
  { key: 'div', divider: true },
  {
    key: 'delete',
    label: 'Delete',
    icon: Trash2,
    destructive: true,
    onClick: () => handleDeleteEntity(row)
  }
];

const getOutletActionItems = (row: OutletRecord): DropdownMenuItem[] => [
  {
    key: 'state',
    label: row.state === 'active' ? 'Deactivate' : 'Activate',
    icon: row.state === 'inactive' ? Check : X,
    onClick: () => handleToggleOutletState(row)
  },
  { key: 'div', divider: true },
  {
    key: 'delete',
    label: 'Delete',
    icon: Trash2,
    destructive: true,
    onClick: () => handleDeleteOutlet(row)
  }
];
</script>

<template>
  <div class="company-setup-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- Unified Top Header Card (RfqsView / Supplier Hub Pattern: Title + KPIs + Tabs + Search + Create) -->
    <div class="entities-top-card">
      <div class="header-text-block">
        <h1 class="page-title">Entities</h1>
        <p class="page-subtitle">
          Configure business groups, operating companies, regional branches, retail shops, and POS outlets.
        </p>
      </div>

      <div class="metrics-grid">
        <MetricCard
          label="Business Groups"
          :value="groupCount"
          subtext="Top-level enterprise groups"
          :icon="Building2"
          :show-menu="false"
        />
        <MetricCard
          label="Organizations"
          :value="organizationCount"
          subtext="Legal operating entities"
          :icon="Layers"
          :show-menu="false"
        />
        <MetricCard
          label="Branches & Shops"
          :value="branchAndShopCount"
          subtext="Operational & retail sites"
          :icon="GitBranch"
          :show-menu="false"
        />
        <MetricCard
          label="Active Outlets"
          :value="activeOutletCount"
          subtext="Point-of-sale counters"
          :icon="Monitor"
          :show-menu="false"
        />
      </div>

      <div class="header-controls-row">
        <BaseTabs v-model="activeTab" :tabs="tabs" type="rounded" size="sm" />
      </div>
    </div>

    <AppDataTable
      :title="activeMeta.label"
      :searchPlaceholder="`Search ${activeMeta.label.toLowerCase()}...`"
      v-model:searchQuery="searchQuery"
      :showSearch="true"
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="true"
      :sortOptions="sortOptions"
      v-model:currentSort="currentSort"
      v-model:sortOrder="sortOrder"
      :showColumns="true"
      :columns="tableColumns"
      :showFullscreen="true"
      :totalEntries="totalEntries"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #actions>
        <AppButton variant="primary" size="sm" @click="openQuickCreate">
          <template #icon-left><Plus :size="15" /></template>
          Create {{ activeMeta.singular }}
        </AppButton>
      </template>
      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="filterPosType"
            label="POS Type"
            :options="[{ value: '', label: 'All Types' }, ...posTypeOptions]"
            placeholder="All Types"
            clearable
          />
          <FormSelect
            v-model="filterState"
            label="State"
            :options="[
              { value: '', label: 'All States' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' }
            ]"
            placeholder="All States"
            clearable
          />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="secondary-gray" size="sm" @click="resetFilters">Reset Filters</AppButton>
        </div>
      </template>

      <!-- OUTLET TABLE VIEW -->
      <table v-if="activeTab === 'outlet'" class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox
                  :model-value="isAllSelected"
                  :indeterminate="isPartiallySelected" size="sm"
                  @update:model-value="(v) => toggleSelectAll(Boolean(v))"
                >
                  <span class="sr-only">Select all outlets</span>
                </FormCheckbox>
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('name')" class="th-lead sortable" @click="handleSortColumn('name')">
              <div class="th-content">

                <span>Outlet</span>
                <component
                  :is="sortOrder === 'asc' ? ArrowUp : ArrowDown"
                  v-if="currentSort === 'name'"
                  :size="16"
                  class="sort-icon"
                />
              </div>
            </th>
            <th v-if="isColVisible('parent')" class="sortable" @click="handleSortColumn('parent')">
              <div class="th-content">
                <span>Parent Entity</span>
                <component
                  :is="sortOrder === 'asc' ? ArrowUp : ArrowDown"
                  v-if="currentSort === 'parent'"
                  :size="16"
                  class="sort-icon"
                />
              </div>
            </th>
            <th v-if="isColVisible('location')">Default Stock Location</th>
            <th v-if="isColVisible('pos_type')" class="sortable" @click="handleSortColumn('pos_type')">
              <div class="th-content">
                <span>POS Type</span>
                <component
                  :is="sortOrder === 'asc' ? ArrowUp : ArrowDown"
                  v-if="currentSort === 'pos_type'"
                  :size="16"
                  class="sort-icon"
                />
              </div>
            </th>
            <th v-if="isColVisible('state')" class="sortable" @click="handleSortColumn('state')">
              <div class="th-content">
                <span>State</span>
                <component
                  :is="sortOrder === 'asc' ? ArrowUp : ArrowDown"
                  v-if="currentSort === 'state'"
                  :size="16"
                  class="sort-icon"
                />
              </div>
            </th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedOutlets.length === 0">
            <td :colspan="visibleColumnCount + 2" class="empty-state-cell">
              <div class="empty-state-container">
                <Monitor :size="30" class="empty-state-icon" />
                <p class="empty-state-title">No outlets found</p>
                <p class="empty-state-subtext">Adjust your search or create a new POS outlet.</p>
              </div>
            </td>
          </tr>
          <tr
            v-for="(outlet, _rowIdx) in paginatedOutlets"
            :key="outlet.id"
            class="erp-row"
            :class="{ 'row-selected': selectedIds.includes(outlet.id) }"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox
                  :model-value="selectedIds.includes(outlet.id)" size="sm"
                  @update:model-value="(v) => toggleRowSelect(outlet.id, Boolean(v))"
                >
                  <span class="sr-only">Select {{ outlet.name }}</span>
                </FormCheckbox>
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('name')" class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <BaseAvatar
                  class="entity-logo-avatar"
                  :src="resolveEntityLogo(outlet.entity_id)"
                  :name="outlet.name"
                  size="md"
                  :bordered="true"
                />
                <div class="lead-text-stack">
                  <span class="cell-primary-title">{{ outlet.name }}</span>
                  <span class="cell-subtext">{{ outlet.code }}</span>
                </div>
              </div>
            </td>
            <td v-if="isColVisible('parent')">
              <span class="tertiary-plain-text">
                {{ getEntityById(outlet.entity_id)?.name ?? '—' }}
              </span>
            </td>
            <td v-if="isColVisible('location')">
              <span class="tertiary-plain-text">{{ outlet.default_location_name }}</span>
            </td>
            <td v-if="isColVisible('pos_type')">
              <span class="tertiary-plain-text">{{ getPosTypeLabel(outlet.pos_type) }}</span>
            </td>
            <td v-if="isColVisible('state')">
              <BaseBadge
                :color="outlet.state === 'active' ? 'success' : 'gray'"
                size="sm"
                clickable
                @click="openStateModal({
                  entityType: 'Outlet',
                  entityName: outlet.name,
                  current: outlet.state,
                  onApply: (next) => { outlet.state = next; }
                })"
              >
                {{ outlet.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getOutletActionItems(outlet)" minWidth="160px">
                <template #trigger="{ toggle, isOpen }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    :class="{ 'is-open': isOpen }"
                    title="Actions"
                    @click.stop="toggle"
                  >
                    <MoreVertical :size="16" />
                  </button>
                </template>
              </BaseDropdownMenu>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- ENTITY TABLES VIEW (Business Group / Organization / Branch / Branch Shop) -->
      <table v-else class="erp-table">
        <thead>
          <tr>
            <th class="th-checkbox">
              <FormCheckbox
                  :model-value="isAllSelected"
                  :indeterminate="isPartiallySelected" size="sm"
                  @update:model-value="(v) => toggleSelectAll(Boolean(v))"
                >
                  <span class="sr-only">Select all entities</span>
                </FormCheckbox>
            </th>
            <th class="th-row-num">#</th>
            <th v-if="isColVisible('name')" class="th-lead sortable" @click="handleSortColumn('name')">
              <div class="th-content">

                <span>Entity</span>
                <component
                  :is="sortOrder === 'asc' ? ArrowUp : ArrowDown"
                  v-if="currentSort === 'name'"
                  :size="16"
                  class="sort-icon"
                />
              </div>
            </th>
            <th
              v-if="activeTab !== 'business_group' && isColVisible('parent')"
              class="sortable"
              @click="handleSortColumn('parent')"
            >
              <div class="th-content">
                <span>Parent Entity</span>
                <component
                  :is="sortOrder === 'asc' ? ArrowUp : ArrowDown"
                  v-if="currentSort === 'parent'"
                  :size="16"
                  class="sort-icon"
                />
              </div>
            </th>
            <th v-if="isColVisible('children')">{{ activeMeta.childLabel }}</th>
            <th v-if="isColVisible('pos_type')" class="sortable" @click="handleSortColumn('pos_type')">
              <div class="th-content">
                <span>POS Type</span>
                <component
                  :is="sortOrder === 'asc' ? ArrowUp : ArrowDown"
                  v-if="currentSort === 'pos_type'"
                  :size="16"
                  class="sort-icon"
                />
              </div>
            </th>
            <th v-if="isColVisible('costing')">Costing &amp; Currency</th>
            <th v-if="isColVisible('state')" class="sortable" @click="handleSortColumn('state')">
              <div class="th-content">
                <span>State</span>
                <component
                  :is="sortOrder === 'asc' ? ArrowUp : ArrowDown"
                  v-if="currentSort === 'state'"
                  :size="16"
                  class="sort-icon"
                />
              </div>
            </th>
            <th v-if="isColVisible('actions')" class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedEntities.length === 0">
            <td :colspan="visibleColumnCount + 2" class="empty-state-cell">
              <div class="empty-state-container">
                <Building2 :size="30" class="empty-state-icon" />
                <p class="empty-state-title">No {{ activeMeta.label.toLowerCase() }} records</p>
                <p class="empty-state-subtext">Adjust your filters or create a new {{ activeMeta.singular.toLowerCase() }}.</p>
              </div>
            </td>
          </tr>

          <tr
            v-for="(row, _rowIdx) in paginatedEntities"
            :key="row.id"
            class="erp-row"
            :class="{ 'row-selected': selectedIds.includes(row.id) }"
            @click="goToDetail(row)"
          >
            <td class="td-checkbox" @click.stop>
              <FormCheckbox
                  :model-value="selectedIds.includes(row.id)" size="sm"
                  @update:model-value="(v) => toggleRowSelect(row.id, Boolean(v))"
                >
                  <span class="sr-only">Select {{ row.name }}</span>
                </FormCheckbox>
            </td>
            <td class="td-row-num tabular-nums">{{ ((currentPage - 1) * perPage) + _rowIdx + 1 }}</td>
            <td v-if="isColVisible('name')" class="td-lead" @click.stop>
              <div class="lead-cell-wrap">

                <BaseAvatar
                  class="entity-logo-avatar"
                  :src="resolveEntityLogo(row)"
                  :name="row.name"
                  size="md"
                  :bordered="true"
                />
                <div class="lead-text-stack" @click="goToDetail(row)">
                  <span class="cell-primary-title">{{ row.name }}</span>
                  <span class="cell-subtext">{{ row.code }} • {{ row.abbreviation }}</span>
                </div>
              </div>
            </td>

            <td v-if="activeTab !== 'business_group' && isColVisible('parent')">
              <span class="tertiary-plain-text">
                {{ getEntityById(row.parent_id)?.name ?? '—' }}
              </span>
            </td>

            <!-- Clean Single-Line Child Count (zero multi-badge table clutter) -->
            <td v-if="isColVisible('children')">
              <BaseBadge
                v-if="getChildSummary(row).count > 0"
                color="blue"
                size="sm"
              >
                {{ getChildSummary(row).label }}
              </BaseBadge>
              <span v-else class="tertiary-plain-text">None</span>
            </td>

            <td v-if="isColVisible('pos_type')">
              <span class="tertiary-plain-text">{{ getPosTypeLabel(row.pos_type) }}</span>
            </td>

            <td v-if="isColVisible('costing')">
              <span class="tertiary-plain-text">
                {{ getCostingRuleLabel(row.costing_rule) }} · {{ row.base_currency_id }}
              </span>
            </td>

            <td v-if="isColVisible('state')">
              <BaseBadge
                :color="row.state === 'active' ? 'success' : 'gray'"
                size="sm"
                clickable
                @click="openStateModal({
                  entityType: 'Entity',
                  entityName: row.name,
                  current: row.state,
                  onApply: (next) => { row.state = next; }
                })"
              >
                {{ row.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>

            <td v-if="isColVisible('actions')" class="td-actions" @click.stop>
              <BaseDropdownMenu :items="getEntityActionItems(row)" minWidth="170px">
                <template #trigger="{ toggle, isOpen }">
                  <button
                    type="button"
                    class="btn-action-dots"
                    :class="{ 'is-open': isOpen }"
                    title="Actions"
                    @click.stop="toggle"
                  >
                    <MoreVertical :size="16" />
                  </button>
                </template>
              </BaseDropdownMenu>
            </td>
          </tr>
        </tbody>
      </table>
    </AppDataTable>

    <TableFloatingBar
      :show="selectedIds.length > 0"
      :selectedCount="selectedIds.length"
      :totalCount="totalEntries"
      :showChangeStatus="false"
      :showDuplicate="false"
      :showEdit="false"
      :showActivate="true"
      @selectAll="() => (selectedIds = activeTab === 'outlet' ? filteredOutlets.map((o) => o.id) : filteredEntities.map((e) => e.id))"
      @activate="bulkActivate"
      @deactivate="bulkDeactivate"
      @delete="bulkDelete"
      @clear="() => (selectedIds = [])"
    />

    <QuickCreateModal
      :visible="showQuickCreate"
      :title="`Create ${activeMeta.singular}`"
      save-label="Save"
      :show-expand="activeTab !== 'outlet'"
      expand-label="Expand Full Form"
      width="md"
      @close="showQuickCreate = false"
      @save="saveQuickCreate"
      @expand="handleExpandFullForm"
    >
      <div class="modal-form-stack">
        <div class="modal-grid-2">
          <FormEntitySelect
            v-if="activeMeta.parentLevel"
            v-model="quickForm.parent_id"
            :label="`Parent ${activeMeta.parentLabel}`"
            :options="quickParentOptions"
            :placeholder="`Select ${activeMeta.parentLabel}`"
            :error="quickErrors.parent_id"
            :ignore-permission-lock="true"
            required
          />
          <FormInput
            v-model="quickForm.name"
            label="Name"
            :placeholder="`e.g. ${activeTab === 'outlet' ? 'Bole POS Counter' : 'Qelem Meda'}`"
            :error="quickErrors.name"
            required
          />
          <FormInput
            v-if="!activeMeta.parentLevel"
            v-model="quickForm.abbreviation"
            label="Abbreviation"
            placeholder="e.g. QMT"
          />
        </div>

        <div class="modal-grid-2">
          <FormInput
            v-model="quickForm.code"
            label="Code"
            placeholder="e.g. QMT-ORG-001"
          />
          <FormInput
            v-if="activeTab === 'outlet'"
            v-model="quickForm.default_location_name"
            label="Default Stock Location"
            placeholder="e.g. Main Storefront Shelf"
          />
          <FormInput
            v-else-if="activeMeta.parentLevel"
            v-model="quickForm.abbreviation"
            label="Abbreviation"
            placeholder="e.g. QMT"
          />
          <FormSelect
            v-else
            v-model="quickForm.pos_type"
            label="POS Type"
            :options="posTypeOptions"
            placeholder="Select Type"
          />
        </div>

        <FormSelect
          v-if="activeMeta.parentLevel && activeTab !== 'outlet'"
          v-model="quickForm.pos_type"
          label="POS Type"
          :options="posTypeOptions"
          placeholder="Select Type"
        />

        <FormCheckbox
          v-if="activeTab !== 'outlet'"
          v-model="quickForm.is_group"
          label="Can Have Sub-Entities"
        />
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.company-setup-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Unified Top Header Card (Procurement RfqsView & Hub Pattern) */
.entities-top-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.header-text-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.page-title {
  margin: 0;
  font-size: var(--qmt-font-size-xl, 18px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.3;
}

.page-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.45;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
}

.header-controls-row {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 16px;
  flex-wrap: wrap;
}

.filter-panel-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  padding: 16px;
}

.filter-panel-footer {
  display: flex;
  justify-content: flex-end;
  padding: 10px 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

/* Procurement Compact Header Standard (36px, SemiBold 600, #404040) */
.erp-table thead th {
  height: 36px;
  padding: 0 16px;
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
  padding-left: 24px;
}

.erp-table thead th.sortable {
  cursor: pointer;
  user-select: none;
}

.erp-table thead th.sortable:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.th-content {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
  flex-shrink: 0;
}

.erp-table thead th.th-actions {
  text-align: center;
  padding-right: 24px;
  width: 80px;
}

.erp-row {
  height: 68px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.erp-row:last-child {
  border-bottom: none;
}

.erp-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-row.row-selected {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-table tbody td {
  padding: 12px 16px;
  vertical-align: middle;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
}

.erp-table tbody td.td-actions {
  text-align: center;
  padding-right: 24px;
}

.lead-cell-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.entity-logo-avatar {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.entity-logo-avatar :deep(.qmt-avatar__image) {
  object-fit: cover;
}

.lead-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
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
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.empty-state-cell {
  padding: 48px 24px !important;
  text-align: center;
}

.empty-state-container {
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
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-state-subtext {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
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
  gap: 14px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
}

@media (max-width: 1120px) {
  .metrics-grid {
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
