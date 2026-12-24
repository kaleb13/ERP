<!--
  ══════════════════════════════════════════════════════════════════════════════
  AUTHORITATIVE ARCHITECTURAL CONTRACT FOR AGENTS & DEVELOPERS:
  1. FULL BLEED & ZERO SCROLL: Tables must fit 100% of container width naturally without
     horizontal scrollbars. Maintain 5 to 8 high-signal scanning columns.
  2. GRAY HEADERS ONLY: Table headers MUST always use gray background (#FAFAFA).
  3. LEAD CHECKBOX COLUMN: Integrate row selection into first identity column (Checkbox + Title).
  4. 3-DOT ACTIONS ONLY: Actions column must strictly use 3-dot kebab menu (MoreVertical).
     Never render bare or loose inline buttons (Eye, Edit, Trash side-by-side).
  5. SECONDARY SORT & FILTER: Sort and Filter buttons must be styled as secondary-gray.
  ══════════════════════════════════════════════════════════════════════════════
-->
<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onUnmounted, useSlots } from 'vue';
import {
  Search, Filter, ArrowUpDown, ChevronDown,
  Maximize, RotateCcw, MoreVertical, X, LayoutGrid, List
} from 'lucide-vue-next';
import BaseBadge from '../ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../overlays/BaseDropdownMenu.vue';
import BasePagination from './BasePagination.vue';
import FormCheckbox from '../forms/FormCheckbox.vue';
import IconColumnSolid from '../ui/IconColumnSolid.vue';
import ParkedDraftBanner from '../ui/ParkedDraftBanner.vue';
import BaseTabs, { type BaseTabItem } from '../navigation/BaseTabs.vue';

export interface ColumnDef {
  key: string;
  label: string;
  visible?: boolean;
  hideable?: boolean;
  sortable?: boolean;
  align?: 'left' | 'right' | 'center';
  width?: string;
  cellType?: 'lead-checkbox' | 'single-badge' | 'multiple-badge' | 'text' | 'currency' | 'toggle' | 'progress' | 'trending' | 'avatar' | 'actions';
}

export interface SortOption {
  key: string;
  label: string;
}

export type TableCellDensity = 'compact' | 'small' | 'medium' | 'large';
export type TableHeaderColor = 'gray' | 'white';
export type ListViewMode = 'table' | 'cards';

interface Props {
  /** Set together with a #cards slot to offer table and card views of the same records. */
  view?: ListViewMode;
  /** localStorage key that remembers the chosen view for this page. */
  viewStorageKey?: string;
  activeFilters?: { key: string; label: string }[];
  title?: string;
  subtitle?: string;
  searchPlaceholder?: string;
  searchQuery?: string;
  showSearch?: boolean;
  showFilter?: boolean;
  filterCount?: number;
  showSort?: boolean;
  sortOptions?: SortOption[];
  currentSort?: string;
  sortOrder?: 'asc' | 'desc';
  showColumns?: boolean;
  columns?: ColumnDef[];
  showRefresh?: boolean;
  showFullscreen?: boolean;
  cellDensity?: TableCellDensity;
  headerColor?: TableHeaderColor;
  totalEntries?: number;
  currentPage?: number;
  perPage?: number;
  perPageOptions?: number[];
  showPagination?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  view: undefined,
  viewStorageKey: undefined,
  activeFilters: () => [],
  title: undefined,
  subtitle: undefined,
  searchPlaceholder: 'Search...',
  searchQuery: '',
  showSearch: true,
  showFilter: true,
  filterCount: 0,
  showSort: false,
  sortOptions: () => [],
  currentSort: '',
  sortOrder: 'asc',
  showColumns: true,
  columns: () => [],
  showRefresh: true,
  showFullscreen: true,
  cellDensity: 'compact',
  headerColor: 'gray',
  totalEntries: 0,
  currentPage: 1,
  perPage: 10,
  perPageOptions: () => [5, 10, 25, 50],
  showPagination: true
});

const hideableColumns = computed(() => props.columns.filter((column) => column.hideable !== false));

const emit = defineEmits<{
  (e: 'update:view', val: ListViewMode): void;
  (e: 'removeFilter', key: string): void;
  (e: 'update:searchQuery', val: string): void;
  (e: 'update:currentPage', val: number): void;
  (e: 'update:perPage', val: number): void;
  (e: 'update:currentSort', val: string): void;
  (e: 'update:sortOrder', val: 'asc' | 'desc'): void;
  (e: 'toggleColumn', colKey: string): void;
  (e: 'resetFilter'): void;
  (e: 'refresh'): void;
}>();

const isRefreshing = ref(false);
let refreshSpinTimer: ReturnType<typeof setTimeout> | null = null;

const handleRefresh = () => {
  if (refreshSpinTimer) clearTimeout(refreshSpinTimer);
  isRefreshing.value = true;
  refreshSpinTimer = setTimeout(() => {
    isRefreshing.value = false;
    refreshSpinTimer = null;
  }, 420);
  if (props.currentPage > 1) {
    emit('update:currentPage', 1);
  }
  emit('refresh');
};

// Filter panel reveal state
const showFilterPanel = ref(false);

// Dropdowns
const showSortDropdown = ref(false);
const showColumnsDropdown = ref(false);
const sortBtnRef = ref<HTMLElement | null>(null);
const sortMenuRef = ref<HTMLElement | null>(null);
const columnsBtnRef = ref<HTMLElement | null>(null);
const mobileMoreBtnRef = ref<HTMLElement | null>(null);
const columnsMenuRef = ref<HTMLElement | null>(null);
const sortMenuStyle = ref<Record<string, string>>({});
const columnsMenuStyle = ref<Record<string, string>>({});

// Views: phones always get cards, so the tabs are hidden there
const viewTabs: BaseTabItem<ListViewMode>[] = [
  { id: 'cards', label: 'Card View', tooltip: 'Card View', icon: LayoutGrid },
  { id: 'table', label: 'Table View', tooltip: 'Table View', icon: List }
];
const slots = useSlots();
const phoneQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(max-width: 768px)') : null;
const isPhone = ref(Boolean(phoneQuery?.matches));
const syncPhone = () => { isPhone.value = Boolean(phoneQuery?.matches); };
const hasViews = computed(() => Boolean(props.view && slots.cards));
const showCards = computed(() => hasViews.value && (isPhone.value || props.view === 'cards'));
const columnsAvailable = computed(() => props.showColumns && props.columns.length > 0 && !showCards.value);

const setView = (val: ListViewMode) => {
  if (props.viewStorageKey) globalThis.localStorage?.setItem(props.viewStorageKey, val);
  emit('update:view', val);
};

onMounted(() => {
  phoneQuery?.addEventListener?.('change', syncPhone);
  const saved = props.viewStorageKey ? globalThis.localStorage?.getItem(props.viewStorageKey) : null;
  if (hasViews.value && (saved === 'table' || saved === 'cards') && saved !== props.view) emit('update:view', saved);
});
onUnmounted(() => phoneQuery?.removeEventListener?.('change', syncPhone));

// Fallback to first sort option when caller omits an initial sort key
const activeSortKey = computed(() => props.currentSort || props.sortOptions[0]?.key || '');

// Fullscreen
const isFullscreen = ref(false);

const toggleFullscreen = () => {
  isFullscreen.value = !isFullscreen.value;
};

const positionDropdown = (
  triggerEl: HTMLElement | null,
  menuEl: HTMLElement | null,
  alignRight = false,
  fallbackWidth = 210
): Record<string, string> => {
  if (!triggerEl || typeof window === 'undefined') return {};
  const triggerRect = triggerEl.getBoundingClientRect();
  const menuWidth = menuEl?.offsetWidth || fallbackWidth;
  const menuHeight = menuEl?.offsetHeight || 220;
  const gap = 6;
  const edgePad = 8;

  let left = alignRight ? triggerRect.right - menuWidth : triggerRect.left;
  left = Math.max(edgePad, Math.min(left, window.innerWidth - menuWidth - edgePad));

  let top = triggerRect.bottom + gap;
  if (top + menuHeight > window.innerHeight - edgePad && triggerRect.top - gap - menuHeight >= edgePad) {
    top = triggerRect.top - gap - menuHeight;
  }

  return {
    position: 'fixed',
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
    zIndex: '99999'
  };
};

const openSortPopover = async () => {
  const next = !showSortDropdown.value;
  showColumnsDropdown.value = false;
  showSortDropdown.value = next;
  if (next) {
    await nextTick();
    sortMenuStyle.value = positionDropdown(sortBtnRef.value, sortMenuRef.value, false, 210);
  }
};

const openColumnsPopover = async (explicitTrigger?: HTMLElement | null) => {
  const next = !showColumnsDropdown.value;
  showSortDropdown.value = false;
  showColumnsDropdown.value = next;
  if (next) {
    await nextTick();
    const anchor = explicitTrigger || (columnsBtnRef.value?.offsetWidth ? columnsBtnRef.value : mobileMoreBtnRef.value);
    columnsMenuStyle.value = positionDropdown(anchor, columnsMenuRef.value, true, 224);
  }
};

const mobileToolbarMenuItems = computed<DropdownMenuItem[]>(() => {
  const items: DropdownMenuItem[] = [];
  if (props.showSort && props.sortOptions.length > 0) {
    items.push({ key: 'sec-sort', sectionLabel: 'Sort By' });
    for (const opt of props.sortOptions) {
      const isActive = activeSortKey.value === opt.key;
      const dirSuffix = isActive ? ` (${props.sortOrder === 'asc' ? 'A-Z' : 'Z-A'})` : '';
      items.push({
        key: `sort-${opt.key}`,
        label: `${opt.label}${dirSuffix}`,
        selected: isActive,
        icon: ArrowUpDown,
        onClick: () => toggleSort(opt.key)
      });
    }
  }
  if (props.showRefresh || columnsAvailable.value || props.showFullscreen) {
    items.push({ key: 'sec-tools', sectionLabel: 'Table Tools' });
    if (props.showRefresh) {
      items.push({
        key: 'refresh',
        label: 'Refresh Table',
        icon: RotateCcw,
        onClick: () => handleRefresh()
      });
    }
    if (columnsAvailable.value) {
      items.push({
        key: 'columns',
        label: 'Show / Hide Columns',
        icon: IconColumnSolid,
        onClick: () => {
          window.setTimeout(() => {
            openColumnsPopover(mobileMoreBtnRef.value);
          }, 0);
        }
      });
    }
    if (props.showFullscreen) {
      items.push({
        key: 'fullscreen',
        label: isFullscreen.value ? 'Exit Fullscreen' : 'Fullscreen Table',
        icon: Maximize,
        onClick: () => toggleFullscreen()
      });
    }
  }
  return items;
});

const toggleSort = (key: string) => {
  if (activeSortKey.value === key) {
    emit('update:sortOrder', props.sortOrder === 'asc' ? 'desc' : 'asc');
  } else {
    emit('update:currentSort', key);
    emit('update:sortOrder', 'asc');
  }
  showSortDropdown.value = false;
};

const handleSearchInput = (e: Event) => {
  const target = e.target as HTMLInputElement;
  emit('update:searchQuery', target.value);
};

const isMobileSearchExpanded = ref(false);
const mobileTableSearchInputRef = ref<HTMLInputElement | null>(null);

const openMobileTableSearch = async () => {
  isMobileSearchExpanded.value = true;
  await nextTick();
  mobileTableSearchInputRef.value?.focus();
};

const closeMobileTableSearch = () => {
  emit('update:searchQuery', '');
  isMobileSearchExpanded.value = false;
};

const closeAllPopovers = () => {
  showSortDropdown.value = false;
  showColumnsDropdown.value = false;
};

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    closeAllPopovers();
  }
};

const handleViewportChange = () => {
  if (showSortDropdown.value) {
    sortMenuStyle.value = positionDropdown(sortBtnRef.value, sortMenuRef.value, false, 210);
  }
  if (showColumnsDropdown.value) {
    columnsMenuStyle.value = positionDropdown(columnsBtnRef.value, columnsMenuRef.value, true, 224);
  }
};

onMounted(() => {
  window.addEventListener('click', closeAllPopovers);
  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('resize', handleViewportChange);
  window.addEventListener('scroll', handleViewportChange, true);
});

onUnmounted(() => {
  if (refreshSpinTimer) clearTimeout(refreshSpinTimer);
  window.removeEventListener('click', closeAllPopovers);
  window.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('resize', handleViewportChange);
  window.removeEventListener('scroll', handleViewportChange, true);
});
</script>

<template>
  <div class="base-table-outer">
    <ParkedDraftBanner />
    <!-- Alerts are their own part above the table card, never inside it -->
    <div v-if="$slots.alert" class="table-alerts">
      <slot name="alert" />
    </div>
    <div :class="['table-section-card', { 'is-fullscreen': isFullscreen }]">
    <!-- Optional Header Title & Subtitle -->
    <div v-if="props.title || $slots.header || $slots['header-extra']" class="table-header-title-block">
      <div class="table-header-title-text">
        <div class="table-title-headline-row">
          <div class="table-title-slot-wrap">
            <slot name="header">
              <h2 class="table-block-title">{{ props.title }}</h2>
            </slot>
          </div>
          <BaseBadge
            v-if="props.showPagination && (props.title || $slots.header)"
            color="primary"
            size="sm"
            class="mobile-total-records-badge tabular-nums"
            :title="`${props.totalEntries} total records`"
          >
            {{ props.totalEntries }}
          </BaseBadge>
        </div>
        <p v-if="props.subtitle && !$slots.header" class="table-block-subtitle">{{ props.subtitle }}</p>
      </div>
      <slot name="header-extra" />
    </div>

    <!-- Action Controls Toolbar -->
    <div class="toolbar-wrapper">
      <div class="toolbar-left">
        <!-- Mobile Icon-Only Search Trigger (<= 768px when collapsed) -->
        <button
          v-if="props.showSearch && !isMobileSearchExpanded && !props.searchQuery"
          type="button"
          class="icon-toggle-btn mobile-table-search-trigger"
          title="Search table"
          aria-label="Search table"
          @click.stop="openMobileTableSearch"
        >
          <Search :size="16" />
        </button>

        <!-- Search Input (Desktop always visible; Mobile expands cleanly when icon tapped) -->
        <div
          v-if="props.showSearch"
          class="search-box"
          :class="{ 'is-mobile-expanded': isMobileSearchExpanded || Boolean(props.searchQuery) }"
        >
          <Search :size="16" class="search-box-icon" />
          <input
            ref="mobileTableSearchInputRef"
            :value="props.searchQuery"
            type="text"
            :placeholder="props.searchPlaceholder"
            class="search-box-input"
            @input="handleSearchInput"
          />
          <button
            v-if="isMobileSearchExpanded || props.searchQuery"
            type="button"
            class="mobile-search-box-close"
            title="Close search"
            aria-label="Clear and close search"
            @click.stop="closeMobileTableSearch"
          >
            <X :size="14" />
          </button>
        </div>

        <!-- Filter Toggle Button (Full on Desktop, Icon-Only on Mobile <= 768px) -->
        <button
          v-if="props.showFilter && $slots['filter-panel']"
          type="button"
          class="toolbar-btn filter-toggle-btn"
          :class="{ 'btn-active': props.filterCount > 0 || showFilterPanel }"
          title="Filter"
          aria-label="Filter table"
          @click.stop="showFilterPanel = !showFilterPanel; showSortDropdown = false; showColumnsDropdown = false;"
        >
          <Filter :size="15" :stroke-width="2.5" class="icon-bold" />
          <span class="filter-label-desktop">Filter</span>
          <span v-if="props.filterCount > 0" class="filter-count-badge">{{ props.filterCount }}</span>
          <ChevronDown :size="12" :stroke-width="2.5" class="filter-chevron-desktop opacity-60 transition-transform icon-bold" :class="{ 'rotate-180': showFilterPanel }" />
        </button>

        <!-- Sort Button & Dropdown (Desktop; consolidated into Mobile 3-dot on <= 768px) -->
        <div v-if="props.showSort && props.sortOptions.length > 0" class="relative-dropdown desktop-only-toolbar-control">
          <button
            ref="sortBtnRef"
            type="button"
            class="toolbar-btn"
            :class="{ 'btn-open': showSortDropdown }"
            :aria-expanded="showSortDropdown"
            aria-haspopup="menu"
            @click.stop="openSortPopover"
          >
            <ArrowUpDown :size="15" :stroke-width="2.5" class="icon-bold" />
            <span>Sort</span>
            <ChevronDown :size="12" :stroke-width="2.5" class="opacity-60 transition-transform icon-bold" :class="{ 'rotate-180': showSortDropdown }" />
          </button>

          <Teleport to="body">
            <div
              v-if="showSortDropdown"
              ref="sortMenuRef"
              class="qmt-table-dropdown-panel sort-popover"
              :style="sortMenuStyle"
              role="menu"
              @click.stop
            >
              <div class="qmt-table-dropdown-section">Sort By</div>
              <button
                v-for="opt in props.sortOptions"
                :key="opt.key"
                type="button"
                role="menuitem"
                class="sort-option"
                :class="{ 'is-selected': activeSortKey === opt.key }"
                @click="toggleSort(opt.key)"
              >
                <span class="sort-option-label">{{ opt.label }}</span>
                <span v-if="activeSortKey === opt.key" class="sort-option-dir">
                  {{ props.sortOrder === 'asc' ? 'A-Z' : 'Z-A' }}
                </span>
              </button>
            </div>
          </Teleport>
        </div>

        <slot name="toolbar-left" />

        <!-- Mobile 3-dot Table Tools Menu (Sort, Refresh, Columns, Fullscreen) -->
        <div
          v-if="mobileToolbarMenuItems.length > 0"
          ref="mobileMoreBtnRef"
          class="mobile-toolbar-more-wrap"
          @click.stop
        >
          <BaseDropdownMenu :items="mobileToolbarMenuItems" align="right" min-width="210px">
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="icon-toggle-btn mobile-toolbar-more-btn"
                :class="{ 'btn-active': isOpen }"
                title="Table options"
                aria-label="More table options"
                @click.stop="toggle"
              >
                <MoreVertical :size="16" />
              </button>
            </template>
          </BaseDropdownMenu>
        </div>
      </div>

      <div class="toolbar-right">
        <!-- Refresh Table Button (Desktop) -->
        <button
          v-if="props.showRefresh"
          type="button"
          class="icon-toggle-btn desktop-only-toolbar-control"
          :class="{ 'is-refreshing': isRefreshing }"
          title="Refresh Table"
          aria-label="Refresh table"
          @click="handleRefresh"
        >
          <RotateCcw :size="16" class="refresh-btn-icon" />
        </button>

        <!-- Columns Visibility Dropdown (Trigger on Desktop; Menu shared with Mobile 3-dot) -->
        <div v-if="columnsAvailable" class="relative-dropdown">
          <button
            ref="columnsBtnRef"
            type="button"
            class="icon-toggle-btn desktop-only-toolbar-control"
            :class="{ 'btn-active': showColumnsDropdown }"
            title="Show / Hide Columns"
            aria-label="Show or hide columns"
            :aria-expanded="showColumnsDropdown"
            @click.stop="openColumnsPopover()"
          >
            <IconColumnSolid :size="16" />
          </button>

          <Teleport to="body">
            <div
              v-if="showColumnsDropdown"
              ref="columnsMenuRef"
              class="qmt-table-dropdown-panel columns-popover"
              :style="columnsMenuStyle"
              @click.stop
            >
              <div class="qmt-table-dropdown-section">Show / Hide Columns</div>
              <div class="columns-list-container">
                <div
                  v-for="col in hideableColumns"
                  :key="col.key"
                  class="column-option-item"
                >
                  <FormCheckbox
                    :model-value="col.visible !== false"
                    :label="col.label"
                    size="sm"
                    @change="emit('toggleColumn', col.key)"
                  />
                </div>
              </div>
            </div>
          </Teleport>
        </div>

        <!-- Fullscreen Button (Desktop) -->
        <button
          v-if="props.showFullscreen"
          type="button"
          class="icon-toggle-btn desktop-only-toolbar-control"
          :class="{ 'btn-active': isFullscreen }"
          title="Toggle Fullscreen"
          @click="toggleFullscreen"
        >
          <Maximize :size="16" />
        </button>

        <slot name="toolbar-right" />

        <!-- Primary Actions Button Slot -->
        <slot name="actions" />

        <BaseTabs
          v-if="hasViews && !isPhone"
          :model-value="props.view!"
          :tabs="viewTabs"
          type="rounded"
          size="sm"
          @update:model-value="setView"
        >
          <!-- Icon only; the name stays as tooltip and screen-reader label -->
          <template #tab="{ tab }">
            <component :is="tab.icon" :size="16" />
            <span class="view-tab-name">{{ tab.label }}</span>
          </template>
        </BaseTabs>
      </div>
    </div>

    <!-- Revealing Filter Panel -->
    <transition name="slide-down">
      <div v-if="showFilterPanel && $slots['filter-panel']" class="filter-panel">
        <slot name="filter-panel" />
      </div>
    </transition>

    <!-- Active filters, visible in every view -->
    <div v-if="props.activeFilters.length > 0" class="active-filter-row">
      <BaseBadge
        v-for="chip in props.activeFilters"
        :key="chip.key"
        color="blue"
        size="md"
        closable
        @close="emit('removeFilter', chip.key)"
      >
        {{ chip.label }}
      </BaseBadge>
    </div>

    <!-- Optional Pre-Table Strip (e.g., category tabs inside table card) -->
    <div v-if="$slots['pre-table']" class="table-pre-slot">
      <slot name="pre-table" />
    </div>

    <!-- Card view of the same records -->
    <div v-if="showCards" class="cards-container">
      <slot name="cards" />
    </div>

    <!-- Table Container -->
    <div
      v-else
      class="table-container"
      :class="[`table-density--${props.cellDensity}`, `table-header--${props.headerColor}`]"
    >
      <slot />
    </div>

    <!-- Pagination Footer -->
    <BasePagination
      v-if="props.showPagination && props.totalEntries > 0"
      :currentPage="props.currentPage"
      :perPage="props.perPage"
      :totalEntries="props.totalEntries"
      :perPageOptions="props.perPageOptions"
      @update:currentPage="(val) => emit('update:currentPage', val)"
      @update:perPage="(val) => emit('update:perPage', val)"
    />
    </div>
  </div>
</template>

<style scoped>
.cards-container {
  padding: 16px 24px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

/* One surface, hover and selected style for every card view: give the card `list-card` */
.cards-container :deep(.list-card) {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 14px;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.cards-container :deep(.list-card:hover) {
  border-color: var(--alias-color-border-brand-subtle, #bddbfa);
  box-shadow: 0 4px 14px rgba(10, 13, 18, 0.06);
}

.cards-container :deep(.list-card.is-selected) {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
}

.active-filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0 24px 12px;
}

.view-tab-name {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
}

.base-table-outer > .table-alerts {
  margin-bottom: 16px;
}

/* TABLE SECTION CARD CONTAINER */
.table-section-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  box-shadow: 0 1px 3px rgba(10, 13, 18, 0.05);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  position: relative;
}

/* Fullscreen Mode */
.table-section-card.is-fullscreen {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 9999;
  border-radius: 0;
  margin: 0 !important;
  height: 100vh;
  overflow-y: auto;
}

/* Table Header Title */
.table-header-title-block {
  padding: var(--alias-spacing-2xl, 20px) var(--alias-spacing-3xl, 24px);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
.table-header-title-text {
  flex: 1;
  min-width: 0;
}
.table-block-title {
  font-size: var(--qmt-font-size-md, 15px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0 0 2px 0;
  letter-spacing: 0;
}
.table-block-subtitle {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 0;
}

/* Toolbar */
.toolbar-wrapper {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--alias-spacing-xl, 16px) var(--alias-spacing-3xl, 24px);
  gap: var(--alias-spacing-xl, 16px);
  flex-wrap: wrap;
}

.table-header-title-block + .toolbar-wrapper {
  padding-top: 0;
  padding-bottom: var(--alias-spacing-xl, 16px);
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: var(--alias-spacing-lg, 12px);
  flex: 1;
  min-width: 280px;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: var(--alias-spacing-lg, 12px);
}

/* Search Box */
.search-box {
  position: relative;
  width: 100%;
  max-width: 320px;
}

.search-box-icon {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--qmt-icon-tertiary, #737373);
  pointer-events: none;
}

.search-box-input {
  width: 100%;
  height: 36px;
  padding: 0 12px 0 38px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-lg, 8px);
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  outline: none;
  transition: all 0.15s ease;
}

.search-box-input:focus {
  border-color: var(--alias-color-border-brand, #83bff6);
  box-shadow: 0 0 0 3px var(--qmt-color-focus-ring-brand, #e1eefd);
}

/* Toolbar Buttons */
.toolbar-btn {
  height: 36px;
  padding: 0 12px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-lg, 8px);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  display: inline-flex;
  align-items: center;
  gap: var(--alias-spacing-md, 8px);
  cursor: pointer;
  transition: all 0.15s ease;
}

.toolbar-btn:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
  color: var(--alias-color-text-secondary, #404040);
}

.toolbar-btn.btn-open {
  background: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
  color: var(--alias-color-text-secondary, #404040);
}

.icon-bold {
  stroke-width: 2.5px;
}

.btn-active {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  background-color: var(--alias-color-background-brand-blue-subtle, #e1eefd);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.filter-count-badge {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 700;
  padding: 1px 7px;
  border-radius: var(--alias-radius-full, 9999px);
  margin-left: 2px;
}

.icon-toggle-btn {
  width: 36px;
  height: 36px;
  border-radius: var(--alias-radius-lg, 8px);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--qmt-icon-tertiary, #737373);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s ease;
}

.icon-toggle-btn:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
  color: var(--qmt-icon-secondary, #404040);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.icon-toggle-btn.is-refreshing .refresh-btn-icon {
  animation: qmtTableSpin 0.42s ease-out;
}

@keyframes qmtTableSpin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(-360deg);
  }
}

/* Dropdown Popovers */
.relative-dropdown {
  position: relative;
}

.qmt-table-dropdown-panel {
  position: fixed;
  background: var(--qmt-dropdown-panel-bg, #ffffff);
  border: 1px solid var(--qmt-dropdown-panel-border, #e5e5e5);
  border-radius: var(--qmt-dropdown-panel-radius, 14px);
  box-shadow: 0 12px 24px -4px var(--qmt-color-shadow-medium, rgba(10, 13, 18, 0.14)), 0 4px 8px -2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05));
  padding: var(--qmt-dropdown-panel-padding, 6px);
  z-index: 99999;
  display: flex;
  flex-direction: column;
  gap: var(--qmt-dropdown-item-spacing, 2px);
  animation: popIn 0.14s ease-out;
}

@keyframes popIn {
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: translateY(0); }
}

.sort-popover {
  min-width: 210px;
  max-width: 280px;
}

.qmt-table-dropdown-section {
  padding: 6px var(--qmt-dropdown-item-padding-x, 10px) 4px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: 0;
  color: var(--qmt-dropdown-section-fg, #737373);
}

.sort-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: var(--qmt-dropdown-item-padding-y, 8px) var(--qmt-dropdown-item-padding-x, 10px);
  border-radius: var(--qmt-dropdown-item-radius, 8px);
  border: none;
  background: transparent;
  font-family: inherit;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: 1.4;
  letter-spacing: 0;
  color: var(--qmt-dropdown-item-fg, #404040);
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.sort-option:hover,
.sort-option:focus-visible {
  background: var(--qmt-dropdown-item-bg-hover, #f5f5f5);
  color: var(--qmt-dropdown-item-fg, #404040);
  outline: none;
}

.sort-option.is-selected {
  background: var(--qmt-dropdown-item-bg-selected, #f5f5f5);
  font-weight: 600;
}

.sort-option-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sort-option-dir {
  flex: 0 0 auto;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: 0;
  color: var(--qmt-dropdown-item-check, #0b529c);
}

.columns-popover {
  min-width: 224px;
  max-width: 280px;
}

.columns-list-container {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 280px;
  overflow-y: auto;
  padding: 4px;
  margin: -4px;
}

.column-option-item {
  display: flex;
  align-items: center;
  padding: 4px 6px;
  border-radius: var(--alias-radius-sm, 6px);
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.column-option-item:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.column-option-item :deep(.qmt-checkbox-wrapper) {
  width: 100%;
  margin: 0;
  padding: 0;
  align-items: center;
}

.column-option-item :deep(.qmt-checkbox-label) {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 400;
}

/* REVEALING FILTER PANEL */
.filter-panel {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 14px 16px;
  background: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: 16px 24px;
  animation: slideDown 0.2s ease-out;
  width: 100%;
}

/* Deep selectors to ensure child filter grids and controls layout horizontally and wrap */
.filter-panel :deep(.filter-panel-grid),
.filter-panel :deep(.filter-grid) {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 14px 16px;
  width: 100%;
}

.filter-panel :deep(.form-control-wrapper),
.filter-panel :deep(.combobox-control-wrapper),
.filter-panel :deep(.filter-item) {
  flex: 1 1 200px;
  min-width: 180px;
  max-width: 280px;
  width: auto;
}

.filter-panel :deep(.filter-panel-footer) {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  width: 100%;
  margin-top: 8px;
}

@keyframes slideDown {
  from { opacity: 0; transform: translateY(-8px); }
  to { opacity: 1; transform: translateY(0); }
}

.slide-down-enter-active,
.slide-down-leave-active {
  transition: all 0.2s ease-out;
}
.slide-down-enter-from,
.slide-down-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

/* TABLE CONTAINER */
.table-container {
  width: 100%;
  overflow-x: auto;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

/* GLOBAL ERP TABLE STYLES (Applies to all slotted tables) */
:deep(.erp-table) {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: var(--qmt-font-size-sm, 13px);
}

:deep(.erp-table th) {
  background-color: var(--alias-color-background-primary, #fafafa);
  padding: var(--qmt-table-head-compact-padding-y, 7px) 14px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: var(--qmt-font-weight-semibold, 600);
  line-height: var(--qmt-line-height-xs, 16px);
  letter-spacing: 0;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
  height: 34px;
  box-sizing: border-box;
}

.table-density--small :deep(.erp-table th) {
  height: 38px;
  padding: var(--qmt-table-head-small-padding-y, 9px) var(--qmt-table-cell-small-padding-x, 14px);
}

.table-density--medium :deep(.erp-table th) {
  height: 42px;
  padding: var(--qmt-table-head-medium-padding-y, 11px) var(--qmt-table-cell-medium-padding-x, 20px);
}

.table-density--large :deep(.erp-table th) {
  height: 48px;
  padding: var(--qmt-table-head-large-padding-y, 14px) var(--qmt-table-cell-large-padding-x, 22px);
}

.table-header--white :deep(.erp-table th) {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

:deep(.erp-table td) {
  padding: 7px 14px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
  color: var(--alias-color-text-secondary, #404040);
  height: 38px;
}

:deep(.erp-table tr:hover) {
  background-color: var(--alias-color-background-primary, #fafafa);
}

:deep(.erp-table th.th-checkbox),
:deep(.erp-table td.td-checkbox),
:deep(.erp-table th.col-checkbox),
:deep(.erp-table td.col-checkbox),
:deep(.erp-table th.th-check),
:deep(.erp-table td.td-check),
:deep(.erp-table th.col-check),
:deep(.erp-table td.col-check),
:deep(.erp-table th.child-th-check),
:deep(.erp-table td.child-th-check) {
  position: sticky !important;
  left: 0;
  width: 46px !important;
  min-width: 46px !important;
  max-width: 46px !important;
  padding: 0 7px 0 15px !important;
  text-align: center !important;
  vertical-align: middle !important;
}

:deep(.erp-table thead th.th-checkbox),
:deep(.erp-table thead th.col-checkbox),
:deep(.erp-table thead th.th-check),
:deep(.erp-table thead th.col-check),
:deep(.erp-table thead th.child-th-check) {
  z-index: 4;
  background-color: var(--alias-color-background-primary, #fafafa);
}

:deep(.erp-table tbody td.td-checkbox),
:deep(.erp-table tbody td.col-checkbox),
:deep(.erp-table tbody td.td-check),
:deep(.erp-table tbody td.col-check),
:deep(.erp-table tbody td.child-th-check) {
  z-index: 3;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

:deep(.erp-table th.th-checkbox > *),
:deep(.erp-table td.td-checkbox > *),
:deep(.erp-table th.col-checkbox > *),
:deep(.erp-table td.col-checkbox > *),
:deep(.erp-table th.th-check > *),
:deep(.erp-table td.td-check > *),
:deep(.erp-table th.col-check > *),
:deep(.erp-table td.col-check > *),
:deep(.erp-table th.child-th-check > *),
:deep(.erp-table td.child-th-check > *) {
  margin: 0 auto !important;
  vertical-align: middle !important;
}

:deep(.erp-table th.th-row-num),
:deep(.erp-table td.td-row-num),
:deep(.erp-table th.th-seq),
:deep(.erp-table td.td-seq),
:deep(.erp-table th.col-no),
:deep(.erp-table td.col-no) {
  position: sticky !important;
  left: 0;
  width: 48px !important;
  min-width: 48px !important;
  max-width: 60px !important;
  padding-left: 8px !important;
  padding-right: 10px !important;
  text-align: left !important;
  vertical-align: middle !important;
  font-variant-numeric: tabular-nums;
}

:deep(.erp-table :is(th.th-checkbox, th.col-checkbox, th.th-check, th.col-check, th.child-th-check) + :is(th.th-row-num, th.th-seq, th.col-no)),
:deep(.erp-table :is(td.td-checkbox, td.col-checkbox, td.td-check, td.col-check, td.child-th-check) + :is(td.td-row-num, td.td-seq, td.col-no)) {
  left: 46px !important;
}

:deep(.erp-table thead :is(th.th-row-num, th.th-seq, th.col-no)) {
  z-index: 4;
  background-color: var(--alias-color-background-primary, #fafafa);
}

:deep(.erp-table tbody :is(td.td-row-num, td.td-seq, td.col-no)) {
  z-index: 3;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

:deep(.erp-table th.th-row-num) {
  color: var(--alias-color-text-tertiary, #737373);
  font-weight: var(--qmt-font-weight-semibold, 600);
}

:deep(.erp-table td.td-row-num) {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

:deep(.erp-table th.th-row-num + th),
:deep(.erp-table td.td-row-num + td) {
  padding-left: 12px !important;
}

:deep(.erp-table thead :is(th.th-actions, th.col-actions, th.child-th-actions, th.actions-th, th.th-action)),
:deep(.erp-table tbody :is(td.td-actions, td.col-actions, td.child-td-actions, td.actions-td, td.td-action)) {
  position: sticky !important;
  right: 0;
}

:deep(.erp-table thead :is(th.th-actions, th.col-actions, th.child-th-actions, th.actions-th, th.th-action)) {
  z-index: 4;
  background-color: var(--alias-color-background-primary, #fafafa);
}

:deep(.erp-table tbody :is(td.td-actions, td.col-actions, td.child-td-actions, td.actions-td, td.td-action)) {
  z-index: 3;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.table-header--white :deep(.erp-table thead :is(th.th-checkbox, th.col-checkbox, th.th-check, th.col-check, th.child-th-check, th.th-row-num, th.th-seq, th.col-no, th.th-actions, th.col-actions, th.child-th-actions, th.actions-th, th.th-action)) {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

:deep(.erp-table tbody tr:hover > :is(td.td-checkbox, td.col-checkbox, td.td-check, td.col-check, td.child-th-check, td.td-row-num, td.td-seq, td.col-no, td.td-actions, td.col-actions, td.child-td-actions, td.actions-td, td.td-action)) {
  background-color: var(--alias-color-background-primary, #fafafa);
}

:deep(.erp-table tbody tr:is(.row-selected, .is-selected, .selected-row)),
:deep(.erp-table tbody tr:is(.row-selected, .is-selected, .selected-row) > td) {
  background-color: var(--alias-color-background-primary, #fafafa);
}

:deep(.erp-table tbody tr:is(.row-selected, .is-selected, .selected-row) > :is(td.td-checkbox, td.col-checkbox, td.td-check, td.col-check, td.child-th-check, td.td-row-num, td.td-seq, td.col-no, td.td-actions, td.col-actions, td.child-td-actions, td.actions-td, td.td-action)) {
  background-color: var(--alias-color-background-primary, #fafafa);
}

:deep(.erp-table tbody tr:focus-within > :is(td.td-actions, td.col-actions, td.child-td-actions, td.actions-td, td.td-action)),
:deep(.erp-table tbody :is(td.td-actions, td.col-actions, td.child-td-actions, td.actions-td, td.td-action):has(.action-dropdown-popup, .action-menu-dropdown, .action-dropdown-menu, .qmt-menu-panel)) {
  z-index: 25;
}

:deep(.col-no) {
  width: 50px;
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

:deep(.col-primary-title) {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

:deep(.col-secondary-desc) {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.25;
}

:deep(.col-secondary-text) {
  color: var(--alias-color-text-secondary, #404040);
}

:deep(.status-pill) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--qmt-badge-gap-icon, 4px);
  padding: var(--qmt-badge-sm-padding-y, 2px) var(--qmt-badge-sm-padding-x, 8px);
  border-radius: var(--qmt-badge-radius-pill, 9999px);
  border: var(--qmt-badge-border-width, 1px) solid transparent;
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-alias-font-size-xs, 12px);
  font-weight: var(--qmt-font-weight-semibold, 600);
  line-height: var(--qmt-alias-line-height-xs, 18px);
  white-space: nowrap;
}

:deep(.pill-active) {
  background-color: var(--qmt-badge-success-bg, #d0fae5);
  color: var(--qmt-badge-success-fg, #007a55);
}

:deep(.pill-inactive) {
  background-color: var(--qmt-badge-gray-bg, #e5e5e5);
  color: var(--qmt-badge-gray-fg, #404040);
}

:deep(.btn-action-dots) {
  background: none;
  border: none;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none !important;
  box-shadow: none !important;
  transition: all 0.15s ease;
}

:deep(.btn-action-dots:hover) {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

:deep(.btn-action-dots:focus),
:deep(.btn-action-dots:focus-visible),
:deep(.btn-action-dots:active) {
  outline: none !important;
  box-shadow: none !important;
}

@media (max-width: 768px) {
  .table-header-title-block {
    padding: 14px 16px;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 8px;
  }

  .table-header-title-text {
    width: 100%;
  }

  .table-title-headline-row {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 8px;
    width: 100%;
  }

  .table-title-slot-wrap {
    flex: 0 1 auto;
    min-width: 0;
  }

  .mobile-total-records-badge {
    display: inline-flex;
    flex-shrink: 0;
  }

  .toolbar-wrapper {
    padding: 10px 14px;
    gap: 8px;
  }

  .mobile-toolbar-more-wrap,
  .mobile-table-search-trigger {
    display: inline-flex;
    flex-shrink: 0;
  }

  .mobile-table-search-trigger,
  .mobile-toolbar-more-btn {
    width: 34px;
    height: 34px;
  }

  .desktop-only-toolbar-control,
  .filter-label-desktop,
  .filter-chevron-desktop {
    display: none !important;
  }

  .filter-toggle-btn {
    height: 34px;
    min-width: 34px;
    padding: 0 9px;
    gap: 5px;
    justify-content: center;
    flex-shrink: 0;
  }

  .toolbar-left {
    min-width: 0;
    width: auto;
    flex: 1 1 auto;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .search-box {
    display: none;
    max-width: none;
    min-width: 0;
  }

  .search-box.is-mobile-expanded {
    display: flex;
    align-items: center;
    flex: 1 1 100%;
    order: 10;
  }

  .search-box.is-mobile-expanded .search-box-input {
    height: 34px;
    padding-right: 34px;
  }

  .mobile-search-box-close {
    position: absolute;
    right: 6px;
    top: 50%;
    transform: translateY(-50%);
    width: 24px;
    height: 24px;
    border-radius: 6px;
    border: none;
    background: transparent;
    color: var(--alias-color-icon-tertiary, #737373);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .toolbar-right:empty,
  .toolbar-right:not(:has(button, a)) {
    display: none;
  }

  .toolbar-right {
    width: auto;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 6px;
  }

  .filter-panel {
    padding: 12px 14px;
  }

  .filter-panel :deep(.form-control-wrapper),
  .filter-panel :deep(.combobox-control-wrapper),
  .filter-panel :deep(.filter-item) {
    max-width: none;
    min-width: 100%;
  }

  .table-container {
    -webkit-overflow-scrolling: touch;
  }

  :deep(.erp-table th),
  :deep(.erp-table td) {
    padding: 7px 10px;
    font-size: var(--qmt-font-size-xs, 11px);
  }
}

@media (min-width: 769px) {
  .table-title-headline-row,
  .table-title-slot-wrap {
    display: contents;
  }

  .mobile-total-records-badge,
  .mobile-toolbar-more-wrap,
  .mobile-table-search-trigger,
  .mobile-search-box-close {
    display: none !important;
  }
}
</style>
