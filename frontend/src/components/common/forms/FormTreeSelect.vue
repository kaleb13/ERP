<!--
  Authoritative QMT FormTreeSelect Component (Figma QMT Team Library 5431:2 / 5438:2480)
  ======================================================================================
  Hierarchical selector for enterprise structures (Business Group -> Entity -> Branch -> Outlet):
  - Presentations: 'dropdown' (form field), 'popover' (compact toolbar button + count badge), 'panel' (inline tree)
  - Selection Modes: 'single' (1 node of any selectable level with brand Check) & 'multiple' (cascading checkboxes + Apply/Cancel footer)
  - WAI-ARIA Tree (`role="tree"`, `role="treeitem"`, `aria-level`, `aria-expanded`, `aria-checked` / `aria-selected`)
  - Search with ancestor context preservation and matched-substring highlight
-->
<script setup lang="ts">
import type { Component } from 'vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  AlertCircle,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  GitBranch,
  Landmark,
  Layers,
  Loader2,
  Minus,
  Monitor,
  Plus,
  Search,
  Store,
  X
} from 'lucide-vue-next';
import BaseBadge from '../ui/BaseBadge.vue';
import BaseButton from '../ui/BaseButton.vue';
import { useFormFieldSync } from '../../../composables/useUnsavedFormGuard';
import {
  buildTreeIndex,
  filterTree,
  flattenTree,
  getTreeSelection,
  toggleTreeNode,
  treeKey,
  type EntityNodeType,
  type FlattenedTreeRow,
  type TreeNode,
  type TreeNodeValue,
  type TreeSelectionDetails,
  type TreeTypeMeta
} from './treeSelectModel';

export interface TreeSelectLabels {
  apply: string;
  cancel: string;
  clear: string;
  selectedCount: (n: number) => string;
  summaryCount: (n: number) => string;
  emptyTitle: string;
  noResultsTitle: string;
  noResultsText: string;
  loadingTitle: string;
  retry: string;
}

interface Props {
  modelValue?: any;
  expanded?: Array<string | number>;
  data?: TreeNode[];
  selectionMode?: 'single' | 'multiple';
  /** Convenience boolean alias matching `<FormSelect multiple />`; overrides `selectionMode` to `'multiple'` when true. */
  multiple?: boolean;
  presentation?: 'dropdown' | 'popover' | 'panel';
  cascade?: boolean;
  confirm?: boolean;
  valueDisplay?: 'chips' | 'summary';
  maxChips?: number;
  searchable?: boolean;
  searchPlaceholder?: string;
  defaultQuery?: string;
  filter?: (node: TreeNode, query: string) => boolean;
  defaultExpanded?: 'roots' | 'all' | 'none' | Array<string | number>;
  types?: Record<string, TreeTypeMeta>;
  showTypeBadges?: boolean;
  showCounts?: boolean;
  clearable?: boolean;
  clearValue?: string | number | null;
  loading?: boolean;
  loadError?: string;
  virtualize?: boolean | number;
  staticOpen?: boolean;
  label?: string;
  placeholder?: string;
  hint?: string;
  helperText?: string;
  error?: string;
  size?: 'sm' | 'md' | 'lg';
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  leadingIcon?: Component;
  ariaLabel?: string;
  name?: string;
  id?: string;
  teleport?: boolean;
  variant?: 'default' | 'cell';
  labels?: Partial<TreeSelectLabels>;
}

// Authoritative labels & icons sourced from Common / Company Setup (`companySetupData.ts`, `EntityTypesView.vue`, `EntitiesView.vue`)
const DEFAULT_TYPES: Record<string, TreeTypeMeta> = {
  group: { label: 'Business Group', icon: Building2 },
  business_group: { label: 'Business Group', icon: Building2 },
  entity: { label: 'Organization', icon: Layers },
  organization: { label: 'Organization', icon: Layers },
  branch: { label: 'Branch', icon: GitBranch },
  branch_shop: { label: 'Branch Shop', icon: Store },
  outlet: { label: 'Outlet', icon: Monitor }
};

const DEFAULT_LABELS: TreeSelectLabels = {
  apply: 'Apply',
  cancel: 'Cancel',
  clear: 'Clear',
  selectedCount: (n) => `${n} selected`,
  summaryCount: (n) => `${n} ${n === 1 ? 'item' : 'items'} selected`,
  emptyTitle: 'Nothing to select',
  noResultsTitle: 'No results found',
  noResultsText: 'Try a different search term.',
  loadingTitle: 'Loading…',
  retry: 'Try again'
};

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  expanded: undefined,
  data: () => [],
  selectionMode: undefined,
  multiple: false,
  presentation: 'dropdown',
  cascade: true,
  confirm: true,
  valueDisplay: 'chips',
  maxChips: 2,
  searchable: true,
  searchPlaceholder: 'Search…',
  defaultQuery: '',
  filter: undefined,
  defaultExpanded: 'all',
  types: undefined,
  showTypeBadges: true,
  showCounts: undefined,
  clearable: undefined,
  clearValue: '',
  loading: false,
  loadError: '',
  virtualize: 120,
  staticOpen: false,
  label: '',
  placeholder: 'Select Entity',
  hint: '',
  helperText: '',
  error: '',
  size: 'md',
  required: false,
  disabled: false,
  readOnly: false,
  leadingIcon: undefined,
  ariaLabel: '',
  name: undefined,
  id: undefined,
  teleport: true,
  variant: 'default',
  labels: undefined
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: any, details?: TreeSelectionDetails): void;
  (e: 'update:expanded', value: Array<string | number>): void;
  (e: 'change', value: any, details?: TreeSelectionDetails): void;
  (e: 'apply', value: any, details: TreeSelectionDetails): void;
  (e: 'cancel'): void;
  (e: 'queryChange', query: string): void;
  (e: 'loadChildren', node: TreeNode): void;
  (e: 'retry'): void;
}>();

const mergedTypes = computed<Record<string, TreeTypeMeta>>(() => ({
  ...DEFAULT_TYPES,
  ...(props.types || {})
}));

const uiLabels = computed<TreeSelectLabels>(() => ({
  ...DEFAULT_LABELS,
  ...(props.labels || {})
}));

const effectiveMode = computed<'single' | 'multiple'>(() => {
  if (props.multiple) return 'multiple';
  if (props.selectionMode) return props.selectionMode;
  if (Array.isArray(props.modelValue)) return 'multiple';
  return 'single';
});

const effectiveClearable = computed<boolean>(() => {
  if (props.clearable !== undefined) return props.clearable;
  return effectiveMode.value === 'multiple';
});

const effectiveShowCounts = computed(() =>
  props.showCounts !== undefined ? props.showCounts : props.presentation === 'panel'
);

const displayHelper = computed(() => props.hint || props.helperText || '');

const wrapperRef = ref<HTMLElement | null>(null);
const triggerRef = ref<HTMLButtonElement | null>(null);
const popoverRef = ref<HTMLElement | null>(null);
const searchInputRef = ref<HTMLInputElement | null>(null);
const treeRef = ref<HTMLElement | null>(null);

const isOpen = ref(Boolean(props.staticOpen));
const searchQuery = ref(props.defaultQuery || '');
const activeRowIndex = ref(0);
const treeScrollTop = ref(0);
const popoverStyle = ref<Record<string, string>>({});
let typeaheadBuffer = '';
let typeaheadTimer: ReturnType<typeof setTimeout> | null = null;

watch(
  () => props.staticOpen,
  (val) => {
    if (val) isOpen.value = true;
  }
);

const { notifyUserEdit } = useFormFieldSync({
  kind: 'select',
  getLabel: () => props.label || props.placeholder || props.id || 'entity',
  getValue: () => props.modelValue,
  setValue: (val) => emit('update:modelValue', val),
  getElement: () => wrapperRef.value
});

const treeIndex = computed(() => buildTreeIndex(props.data));

// ─── Expanded State ──────────────────────────────────────────────────────────
const internalExpanded = ref<Set<string>>(new Set());

const computeInitialExpanded = (): Set<string> => {
  if (Array.isArray(props.expanded)) {
    return new Set(props.expanded.map((v) => treeKey(v)));
  }
  if (Array.isArray(props.defaultExpanded)) {
    return new Set(props.defaultExpanded.map((v) => treeKey(v)));
  }
  if (props.defaultExpanded === 'none') return new Set();
  if (props.defaultExpanded === 'roots') {
    return new Set(props.data.map((r) => treeKey(r.value)));
  }
  // 'all' — when multiple root entities exist in a dropdown/popover menu (matching Figma 5434:278),
  // expand the first root's entire subtree (plus any root containing a selected node) and keep
  // trailing sibling root entities collapsed with `>` so both expanded 3-level subtrees and
  // collapsed root entities are cleanly visible without excessive scroll; in inline `panel` mode, expand all.
  const allParents = new Set<string>();
  if (props.presentation === 'panel' || props.data.length <= 1) {
    for (const [k, entry] of treeIndex.value.byKey.entries()) {
      if (entry.childKeys.length > 0) allParents.add(k);
    }
    return allParents;
  }
  const expandSubtree = (node: TreeNode) => {
    const k = treeKey(node.value);
    if (node.children && node.children.length > 0) {
      allParents.add(k);
      for (const ch of node.children) expandSubtree(ch);
    }
  };
  if (props.data[0]) {
    expandSubtree(props.data[0]);
  }
  return allParents;
};

watch(
  () => [props.data, props.expanded] as const,
  () => {
    if (Array.isArray(props.expanded)) {
      internalExpanded.value = new Set(props.expanded.map((v) => treeKey(v)));
    } else if (internalExpanded.value.size === 0 && props.data.length > 0) {
      internalExpanded.value = computeInitialExpanded();
    }
  },
  { immediate: true, deep: true }
);

// ─── Value & Draft Management ────────────────────────────────────────────────
const committedArray = computed<TreeNodeValue[]>(() => {
  if (effectiveMode.value === 'multiple') {
    return Array.isArray(props.modelValue) ? props.modelValue : [];
  }
  if (
    props.modelValue === '' ||
    props.modelValue === null ||
    props.modelValue === undefined ||
    (props.clearValue !== undefined && String(props.modelValue) === String(props.clearValue) && String(props.clearValue) === '')
  ) {
    return [];
  }
  return [props.modelValue];
});

const draftMultipleValues = ref<TreeNodeValue[]>([]);

const useDraftConfirm = computed(
  () =>
    effectiveMode.value === 'multiple' &&
    props.confirm &&
    props.presentation !== 'panel'
);

watch(
  committedArray,
  (vals) => {
    if (!isOpen.value || !useDraftConfirm.value) {
      draftMultipleValues.value = [...vals];
    }
  },
  { immediate: true }
);

const activeSelectionValues = computed<TreeNodeValue[]>(() => {
  if (effectiveMode.value === 'multiple' && useDraftConfirm.value && isOpen.value) {
    return draftMultipleValues.value;
  }
  return committedArray.value;
});

const committedSnapshot = computed(() =>
  getTreeSelection(
    treeIndex.value,
    committedArray.value,
    effectiveMode.value === 'multiple' ? props.cascade : false
  )
);

const activeSnapshot = computed(() =>
  getTreeSelection(
    treeIndex.value,
    activeSelectionValues.value,
    effectiveMode.value === 'multiple' ? props.cascade : false
  )
);

// ─── Search & Visible Rows ───────────────────────────────────────────────────
const searchState = computed(() => filterTree(props.data, searchQuery.value, props.filter));

const effectiveExpandedKeys = computed<Set<string>>(() => {
  if (!searchQuery.value.trim()) return internalExpanded.value;
  const merged = new Set(internalExpanded.value);
  for (const fk of searchState.value.forcedExpandedKeys) {
    merged.add(fk);
  }
  return merged;
});

const visibleRows = computed<FlattenedTreeRow[]>(() => {
  const hasQuery = Boolean(searchQuery.value.trim());
  return flattenTree(
    props.data,
    treeIndex.value,
    effectiveExpandedKeys.value,
    hasQuery ? searchState.value.visibleKeys : undefined
  );
});

watch(visibleRows, (rows) => {
  if (rows.length === 0) {
    activeRowIndex.value = -1;
  } else if (activeRowIndex.value < 0 || activeRowIndex.value >= rows.length) {
    activeRowIndex.value = 0;
  }
});

// ─── Windowed Virtualization (Figma 6401:5434 `virtualize`, default 120) ─────
const rowHeightPx = computed(() => {
  if (props.size === 'sm') return 34;
  if (props.size === 'lg') return 42;
  return 38;
});

const virtualThreshold = computed<number>(() => {
  if (props.virtualize === false) return Number.POSITIVE_INFINITY;
  if (props.virtualize === true) return 120;
  return typeof props.virtualize === 'number' && props.virtualize > 0 ? props.virtualize : 120;
});

const isVirtualized = computed(() => visibleRows.value.length >= virtualThreshold.value);

const virtualWindow = computed(() => {
  const rows = visibleRows.value;
  if (!isVirtualized.value) {
    return {
      rows,
      startOffset: 0,
      topPadding: 0,
      bottomPadding: 0
    };
  }
  const viewportRows = 12;
  const overscan = 6;
  const first = Math.max(0, Math.floor(treeScrollTop.value / rowHeightPx.value) - overscan);
  const last = Math.min(rows.length, first + viewportRows + overscan * 2);
  return {
    rows: rows.slice(first, last),
    startOffset: first,
    topPadding: first * rowHeightPx.value,
    bottomPadding: Math.max(0, (rows.length - last) * rowHeightPx.value)
  };
});

const handleTreeScroll = (e: Event) => {
  treeScrollTop.value = (e.target as HTMLElement).scrollTop;
};

// ─── Trigger Display Helpers ─────────────────────────────────────────────────
const hasCommittedValue = computed(() => committedSnapshot.value.details.explicit.length > 0);

const singleSelectedNode = computed<TreeNode | null>(() => {
  if (effectiveMode.value !== 'single') return null;
  if (committedArray.value.length === 0) return null;
  const key = treeKey(committedArray.value[0]);
  return treeIndex.value.byKey.get(key)?.node ?? null;
});

const getTypeIcon = (type?: EntityNodeType): Component => {
  if (type && mergedTypes.value[type]?.icon) {
    return mergedTypes.value[type].icon!;
  }
  return Building2;
};

const getTypeLabel = (type?: EntityNodeType): string => {
  if (!type) return '';
  return mergedTypes.value[type]?.label ?? String(type);
};

const resolvedLeadingIcon = computed<Component>(() => {
  if (props.leadingIcon) return props.leadingIcon;
  if (effectiveMode.value === 'single' && singleSelectedNode.value?.type) {
    return getTypeIcon(singleSelectedNode.value.type);
  }
  if (effectiveMode.value === 'multiple' && committedSnapshot.value.details.explicit.length === 1) {
    const firstKey = treeKey(committedSnapshot.value.details.explicit[0]);
    const firstNode = treeIndex.value.byKey.get(firstKey)?.node;
    if (firstNode?.type) return getTypeIcon(firstNode.type);
  }
  return Building2;
});

const explicitSelectedNodes = computed<TreeNode[]>(() =>
  committedSnapshot.value.details.explicit
    .map((v) => treeIndex.value.byKey.get(treeKey(v))?.node)
    .filter((n): n is TreeNode => Boolean(n))
);

const visibleChips = computed(() => explicitSelectedNodes.value.slice(0, props.maxChips));
const hiddenChipsCount = computed(() =>
  Math.max(0, explicitSelectedNodes.value.length - props.maxChips)
);

// ─── Popover Positioning ─────────────────────────────────────────────────────
const updatePopoverPosition = () => {
  if (!props.teleport || !triggerRef.value || props.presentation === 'panel') return;
  const rect = triggerRef.value.getBoundingClientRect();
  const maxViewportW = Math.max(280, window.innerWidth - 24);
  const minW = Math.min(360, maxViewportW);
  const panelWidth =
    props.presentation === 'popover'
      ? minW
      : Math.min(Math.max(rect.width, minW), maxViewportW);
  const spaceBelow = window.innerHeight - rect.bottom;
  const openAbove = spaceBelow < 340 && rect.top > 340;

  let left = rect.left;
  if (left + panelWidth > window.innerWidth - 12) {
    left = Math.max(12, window.innerWidth - panelWidth - 12);
  }

  popoverStyle.value = {
    position: 'fixed',
    top: openAbove ? 'auto' : `${Math.round(rect.bottom + 4)}px`,
    bottom: openAbove ? `${Math.round(window.innerHeight - rect.top + 4)}px` : 'auto',
    left: `${Math.round(left)}px`,
    width: `${Math.round(panelWidth)}px`,
    zIndex: '99999'
  };
};

// ─── Actions ─────────────────────────────────────────────────────────────────
const emitSingleValue = (nextVal: any) => {
  const arr = nextVal === '' || nextVal === null || nextVal === undefined ? [] : [nextVal];
  const details = getTreeSelection(treeIndex.value, arr, false).details;
  notifyUserEdit();
  emit('update:modelValue', nextVal, details);
  emit('change', nextVal, details);
};

const emitMultipleValue = (nextVals: TreeNodeValue[], triggerApply = false) => {
  const details = getTreeSelection(treeIndex.value, nextVals, props.cascade).details;
  notifyUserEdit();
  emit('update:modelValue', nextVals, details);
  emit('change', nextVals, details);
  if (triggerApply) {
    emit('apply', nextVals, details);
  }
};

const openMenu = async () => {
  if (props.disabled || props.presentation === 'panel') return;
  if (useDraftConfirm.value) {
    draftMultipleValues.value = [...committedArray.value];
  }
  searchQuery.value = '';
  isOpen.value = true;

  // Ensure ancestors of selected value are expanded
  if (committedArray.value.length > 0) {
    const nextExp = new Set(internalExpanded.value);
    for (const val of committedArray.value) {
      let cur = treeIndex.value.byKey.get(treeKey(val))?.parentKey ?? null;
      while (cur) {
        nextExp.add(cur);
        cur = treeIndex.value.byKey.get(cur)?.parentKey ?? null;
      }
    }
    internalExpanded.value = nextExp;
  }

  updatePopoverPosition();
  await nextTick();
  updatePopoverPosition();

  const firstSelectedIdx = visibleRows.value.findIndex((r) =>
    activeSnapshot.value.explicitKeys.has(r.key)
  );
  activeRowIndex.value = firstSelectedIdx >= 0 ? firstSelectedIdx : 0;

  if (props.searchable && searchInputRef.value) {
    searchInputRef.value.focus();
  } else {
    treeRef.value?.focus();
  }
};

const closeMenu = (discardDraft = true, restoreFocus = false) => {
  if (!isOpen.value || props.staticOpen) return;
  if (discardDraft && useDraftConfirm.value) {
    draftMultipleValues.value = [...committedArray.value];
    emit('cancel');
  }
  isOpen.value = false;
  searchQuery.value = props.defaultQuery || '';
  treeScrollTop.value = 0;
  if (restoreFocus) {
    nextTick(() => triggerRef.value?.focus());
  }
};

const handlePopoverFocusOut = (event: FocusEvent) => {
  if (!isOpen.value || props.presentation === 'panel' || props.staticOpen) return;
  const nextTarget = event.relatedTarget as Node | null;
  if (!nextTarget) return;
  if (popoverRef.value?.contains(nextTarget) || wrapperRef.value?.contains(nextTarget)) {
    return;
  }
  // Tabbing out of the floating menu discards uncommitted draft per Figma 6401:5434
  closeMenu(true, false);
};

const toggleMenu = () => {
  if (props.disabled) return;
  if (isOpen.value) closeMenu(true, false);
  else openMenu();
};

const toggleExpandRow = (row: FlattenedTreeRow, event?: Event) => {
  event?.stopPropagation();
  if (!row.hasChildren) return;
  const next = new Set(internalExpanded.value);
  if (next.has(row.key)) {
    next.delete(row.key);
  } else {
    next.add(row.key);
    if (row.node.hasChildren && (!row.node.children || row.node.children.length === 0)) {
      emit('loadChildren', row.node);
    }
  }
  internalExpanded.value = next;
  const rawArr = Array.from(next).map(
    (k) => treeIndex.value.byKey.get(k)?.node.value ?? k
  );
  emit('update:expanded', rawArr);
};

const handleRowClick = (row: FlattenedTreeRow, idx: number) => {
  activeRowIndex.value = idx;
  if (row.disabled || props.disabled) return;

  if (!row.selectable) {
    if (row.hasChildren) toggleExpandRow(row);
    return;
  }

  if (props.readOnly) return;

  if (effectiveMode.value === 'single') {
    emitSingleValue(row.node.value);
    if (props.presentation !== 'panel' && !props.staticOpen) {
      isOpen.value = false;
      searchQuery.value = props.defaultQuery || '';
      nextTick(() => triggerRef.value?.focus());
    }
    return;
  }

  // Multiple mode
  const nextVals = toggleTreeNode(
    treeIndex.value,
    activeSelectionValues.value,
    row.key,
    props.cascade
  );
  if (useDraftConfirm.value) {
    draftMultipleValues.value = nextVals;
  } else {
    emitMultipleValue(nextVals, false);
  }
};

const handleRemoveChip = (node: TreeNode, event: MouseEvent) => {
  event.stopPropagation();
  if (props.disabled || props.readOnly) return;
  const nextVals = committedArray.value.filter((v) => treeKey(v) !== treeKey(node.value));
  draftMultipleValues.value = nextVals;
  emitMultipleValue(nextVals, false);
};

const handleClearField = (event: MouseEvent) => {
  event.stopPropagation();
  if (props.disabled || props.readOnly) return;
  if (effectiveMode.value === 'multiple') {
    draftMultipleValues.value = [];
    emitMultipleValue([], false);
  } else {
    const emptyVal = props.clearValue !== undefined ? props.clearValue : '';
    emitSingleValue(emptyVal);
  }
};

const handleFooterClear = () => {
  if (props.disabled || props.readOnly) return;
  if (useDraftConfirm.value) {
    draftMultipleValues.value = [];
  } else {
    emitMultipleValue([], false);
  }
};

const handleFooterCancel = () => {
  if (props.presentation === 'panel') {
    draftMultipleValues.value = [...committedArray.value];
    emit('cancel');
    return;
  }
  closeMenu(true, true);
};

const handleFooterApply = () => {
  if (props.disabled || props.readOnly) return;
  const vals = useDraftConfirm.value ? [...draftMultipleValues.value] : [...committedArray.value];
  emitMultipleValue(vals, true);
  if (props.presentation !== 'panel' && !props.staticOpen) {
    isOpen.value = false;
    searchQuery.value = props.defaultQuery || '';
    nextTick(() => triggerRef.value?.focus());
  }
};

const handleSearchInput = (e: Event) => {
  const val = (e.target as HTMLInputElement).value;
  searchQuery.value = val;
  activeRowIndex.value = 0;
  emit('queryChange', val);
};

// ─── Highlight Search Substring ──────────────────────────────────────────────
const splitHighlight = (text: string): Array<{ text: string; match: boolean }> => {
  const q = searchQuery.value.trim();
  if (!q) return [{ text, match: false }];
  const lowerText = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  const idx = lowerText.indexOf(lowerQ);
  if (idx < 0) return [{ text, match: false }];
  const parts: Array<{ text: string; match: boolean }> = [];
  if (idx > 0) parts.push({ text: text.slice(0, idx), match: false });
  parts.push({ text: text.slice(idx, idx + q.length), match: true });
  if (idx + q.length < text.length) {
    parts.push({ text: text.slice(idx + q.length), match: false });
  }
  return parts;
};

// ─── Keyboard Navigation (WAI-ARIA Tree) ─────────────────────────────────────
const handleTriggerKeydown = (e: KeyboardEvent) => {
  if (props.disabled) return;
  if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
    e.preventDefault();
    if (!isOpen.value) openMenu();
  } else if (
    e.key === 'Backspace' &&
    !isOpen.value &&
    !props.readOnly &&
    effectiveMode.value === 'multiple' &&
    committedArray.value.length > 0
  ) {
    const next = committedArray.value.slice(0, -1);
    emitMultipleValue(next, false);
  }
};

const handleSearchKeydown = (e: KeyboardEvent) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    activeRowIndex.value = visibleRows.value.length > 0 ? 0 : -1;
    treeRef.value?.focus();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    if (props.presentation === 'panel') {
      searchQuery.value = '';
    } else {
      closeMenu(true, true);
    }
  }
};

const handleTreeKeydown = (e: KeyboardEvent) => {
  const rows = visibleRows.value;
  if (rows.length === 0) {
    if (e.key === 'Escape' && props.presentation !== 'panel') {
      e.preventDefault();
      closeMenu(true, true);
    }
    return;
  }

  const current = rows[activeRowIndex.value] ?? rows[0];

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    activeRowIndex.value = Math.min(rows.length - 1, activeRowIndex.value + 1);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (activeRowIndex.value <= 0 && props.searchable && searchInputRef.value) {
      searchInputRef.value.focus();
    } else {
      activeRowIndex.value = Math.max(0, activeRowIndex.value - 1);
    }
  } else if (e.key === 'Home') {
    e.preventDefault();
    activeRowIndex.value = 0;
  } else if (e.key === 'End') {
    e.preventDefault();
    activeRowIndex.value = rows.length - 1;
  } else if (e.key === 'ArrowRight' && current) {
    e.preventDefault();
    if (current.hasChildren && !current.isExpanded) {
      toggleExpandRow(current);
    } else if (current.hasChildren && current.isExpanded) {
      const nextIdx = activeRowIndex.value + 1;
      if (nextIdx < rows.length && rows[nextIdx].depth > current.depth) {
        activeRowIndex.value = nextIdx;
      }
    }
  } else if (e.key === 'ArrowLeft' && current) {
    e.preventDefault();
    if (current.hasChildren && current.isExpanded) {
      toggleExpandRow(current);
    } else {
      const entry = treeIndex.value.byKey.get(current.key);
      if (entry?.parentKey) {
        const parentIdx = rows.findIndex((r) => r.key === entry.parentKey);
        if (parentIdx >= 0) activeRowIndex.value = parentIdx;
      }
    }
  } else if (e.key === '*' && current) {
    e.preventDefault();
    const entry = treeIndex.value.byKey.get(current.key);
    const siblingKeys = entry?.parentKey
      ? treeIndex.value.byKey.get(entry.parentKey)?.childKeys ?? []
      : props.data.map((r) => treeKey(r.value));
    const nextExp = new Set(internalExpanded.value);
    for (const sk of siblingKeys) {
      if ((treeIndex.value.byKey.get(sk)?.childKeys.length ?? 0) > 0) {
        nextExp.add(sk);
      }
    }
    internalExpanded.value = nextExp;
  } else if ((e.key === ' ' || e.key === 'Enter') && current) {
    e.preventDefault();
    handleRowClick(current, activeRowIndex.value);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    if (props.presentation === 'panel') {
      searchQuery.value = '';
    } else {
      closeMenu(true, true);
    }
  } else if (/^[a-zA-Z0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
    typeaheadBuffer += e.key.toLowerCase();
    if (typeaheadTimer) clearTimeout(typeaheadTimer);
    typeaheadTimer = setTimeout(() => {
      typeaheadBuffer = '';
    }, 500);

    const start = typeaheadBuffer.length === 1 ? (activeRowIndex.value + 1) % rows.length : activeRowIndex.value;
    for (let offset = 0; offset < rows.length; offset++) {
      const idx = (start + offset) % rows.length;
      if (rows[idx].node.label.trim().toLowerCase().startsWith(typeaheadBuffer)) {
        activeRowIndex.value = idx;
        break;
      }
    }
  }
};

const getRowAriaLabel = (row: FlattenedTreeRow): string => {
  const inheritedFrom = activeSnapshot.value.inheritedAncestorByKey.get(row.key);
  if (inheritedFrom) {
    return `${row.node.label}, included with ${inheritedFrom.node.label}`;
  }
  return row.node.label;
};

const isLazyLoadingRow = (row: FlattenedTreeRow): boolean =>
  Boolean(
    row.isExpanded &&
      row.node.hasChildren &&
      (!row.node.children || row.node.children.length === 0)
  );

// ─── Global Click / Scroll Listeners ─────────────────────────────────────────
const handleOutsidePointer = (event: MouseEvent) => {
  if (!isOpen.value || props.presentation === 'panel') return;
  const target = event.target as Node | null;
  if (!target) return;
  if (wrapperRef.value?.contains(target)) return;
  if (popoverRef.value?.contains(target)) return;
  closeMenu(true, false);
};

const handleViewportSync = () => {
  if (isOpen.value && props.presentation !== 'panel') {
    updatePopoverPosition();
  }
};

onMounted(() => {
  document.addEventListener('mousedown', handleOutsidePointer);
  window.addEventListener('resize', handleViewportSync);
  window.addEventListener('scroll', handleViewportSync, true);
});

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', handleOutsidePointer);
  window.removeEventListener('resize', handleViewportSync);
  window.removeEventListener('scroll', handleViewportSync, true);
});
</script>

<template>
  <div
    ref="wrapperRef"
    class="form-control-wrapper qmt-tree-select"
    :class="[
      `qmt-tree-select--${props.size}`,
      `qmt-tree-select--${props.presentation}`,
      { 'qmt-tree-select--cell': props.variant === 'cell' }
    ]"
  >
    <!-- Field Label (Dropdown & Panel presentations) -->
    <label
      v-if="props.label && props.presentation !== 'popover' && props.variant !== 'cell'"
      :for="props.id"
      class="form-label"
    >
      {{ props.label }}
      <span v-if="props.required" class="required-asterisk">*</span>
    </label>

    <!-- 1. Dropdown Trigger (Figma 5438:1688 / 5438:1740 / 5438:1860) -->
    <div v-if="props.presentation === 'dropdown'" class="select-container">
      <button
        :id="props.id"
        ref="triggerRef"
        type="button"
        role="combobox"
        class="qmt-tree-select__trigger"
        :class="{
          'is-open': isOpen,
          'is-disabled': props.disabled,
          'is-error': Boolean(props.error),
          'is-placeholder': !hasCommittedValue && !props.loading,
          'is-multi-chips': effectiveMode === 'multiple' && props.valueDisplay === 'chips' && visibleChips.length > 0,
          'is-cell': props.variant === 'cell'
        }"
        :disabled="props.disabled"
        :aria-expanded="isOpen"
        aria-haspopup="dialog"
        :aria-label="props.ariaLabel || props.label || props.placeholder"
        @click="toggleMenu"
        @keydown="handleTriggerKeydown"
      >
        <Loader2
          v-if="props.loading"
          :size="16"
          class="qmt-tree-select__leading-icon qmt-tree-select__spinner"
        />
        <slot v-else name="leading-icon">
          <component
            :is="resolvedLeadingIcon"
            :size="16"
            class="qmt-tree-select__leading-icon"
          />
        </slot>

        <!-- Value Display -->
        <span v-if="props.loading" class="qmt-tree-select__value-text">
          {{ uiLabels.loadingTitle }}
        </span>
        <span
          v-else-if="!hasCommittedValue"
          class="qmt-tree-select__value-text is-placeholder"
        >
          {{ props.placeholder }}
        </span>
        <span
          v-else-if="effectiveMode === 'single'"
          class="qmt-tree-select__value-text"
        >
          {{ singleSelectedNode?.label ?? committedArray[0] }}
        </span>
        <span
          v-else-if="props.valueDisplay === 'summary'"
          class="qmt-tree-select__value-text"
        >
          {{ uiLabels.summaryCount(explicitSelectedNodes.length) }}
        </span>
        <span v-else class="qmt-tree-select__chips">
          <span
            v-for="chip in visibleChips"
            :key="treeKey(chip.value)"
            class="qmt-tree-select__chip"
          >
            <span class="qmt-tree-select__chip-text">{{ chip.label }}</span>
            <span
              v-if="!props.disabled && !props.readOnly"
              role="button"
              tabindex="-1"
              class="qmt-tree-select__chip-remove"
              :aria-label="`Remove ${chip.label}`"
              @click="handleRemoveChip(chip, $event)"
            >
              <X :size="12" />
            </span>
          </span>
          <span v-if="hiddenChipsCount > 0" class="qmt-tree-select__chip-more">
            <Plus :size="11" />
            <span>{{ hiddenChipsCount }} More</span>
          </span>
        </span>

        <span class="qmt-tree-select__spacer" />

        <span
          v-if="effectiveClearable && hasCommittedValue && !props.disabled && !props.readOnly"
          role="button"
          tabindex="-1"
          class="qmt-tree-select__clear-btn"
          aria-label="Clear selection"
          @click="handleClearField"
        >
          <X :size="14" />
        </span>

        <AlertCircle
          v-if="props.error"
          :size="16"
          class="qmt-tree-select__error-icon"
        />

        <ChevronDown
          :size="15"
          class="qmt-tree-select__chevron"
          :class="{ 'is-rotated': isOpen }"
        />
      </button>
    </div>

    <!-- 2. Popover Trigger (Figma 5438:2140) -->
    <button
      v-else-if="props.presentation === 'popover'"
      :id="props.id"
      ref="triggerRef"
      type="button"
      class="qmt-tree-select__popover-btn"
      :class="{ 'is-open': isOpen, 'is-disabled': props.disabled }"
      :disabled="props.disabled"
      :aria-expanded="isOpen"
      aria-haspopup="dialog"
      :aria-label="props.ariaLabel || props.label || props.placeholder"
      @click="toggleMenu"
      @keydown="handleTriggerKeydown"
    >
      <span class="qmt-tree-select__popover-label">
        {{ props.label || props.placeholder }}
      </span>
      <BaseBadge
        v-if="explicitSelectedNodes.length > 0"
        color="primary"
        size="sm"
        rounded="pill"
      >
        {{ explicitSelectedNodes.length }}
      </BaseBadge>
      <ChevronDown
        :size="15"
        class="qmt-tree-select__chevron"
        :class="{ 'is-rotated': isOpen }"
      />
    </button>

    <!-- 3. Inline Panel Presentation (Figma 5434:1202 / 5434:1680) -->
    <div
      v-if="props.presentation === 'panel'"
      class="qmt-tree-select__panel is-inline"
      role="group"
      :aria-label="props.ariaLabel || props.label || 'Organization hierarchy'"
    >
      <div v-if="props.searchable" class="qmt-tree-select__search-wrap">
        <div class="qmt-tree-select__search-field">
          <Search :size="20" class="qmt-tree-select__search-icon" />
          <input
            ref="searchInputRef"
            :value="searchQuery"
            type="text"
            class="qmt-tree-select__search-input"
            :placeholder="props.searchPlaceholder"
            @input="handleSearchInput"
            @keydown="handleSearchKeydown"
          />
          <button
            v-if="searchQuery"
            type="button"
            class="qmt-tree-select__search-clear"
            aria-label="Clear search"
            @click="searchQuery = ''"
          >
            <X :size="14" />
          </button>
        </div>
      </div>

      <!-- States -->
      <div v-if="props.loading && props.data.length === 0" class="qmt-tree-select__state" role="status">
        <Loader2 :size="22" class="qmt-tree-select__state-icon qmt-tree-select__spinner" />
        <p class="qmt-tree-select__state-title">{{ uiLabels.loadingTitle }}</p>
      </div>
      <div v-else-if="props.loadError" class="qmt-tree-select__state" role="alert">
        <AlertCircle :size="22" class="qmt-tree-select__state-icon is-error" />
        <p class="qmt-tree-select__state-title">{{ props.loadError }}</p>
        <BaseButton variant="secondary-gray" size="sm" @click="emit('retry')">
          {{ uiLabels.retry }}
        </BaseButton>
      </div>
      <div v-else-if="props.data.length === 0" class="qmt-tree-select__state" role="status">
        <Landmark :size="22" class="qmt-tree-select__state-icon" />
        <p class="qmt-tree-select__state-title">{{ uiLabels.emptyTitle }}</p>
      </div>
      <div v-else-if="visibleRows.length === 0" class="qmt-tree-select__state" role="status">
        <Search :size="22" class="qmt-tree-select__state-icon" />
        <p class="qmt-tree-select__state-title">{{ uiLabels.noResultsTitle }}</p>
        <p class="qmt-tree-select__state-text">{{ uiLabels.noResultsText }}</p>
      </div>

      <!-- Tree Body -->
      <div
        v-else
        ref="treeRef"
        role="tree"
        tabindex="0"
        class="qmt-tree-select__tree"
        :aria-multiselectable="effectiveMode === 'multiple' ? 'true' : undefined"
        :aria-label="props.ariaLabel || props.label || 'Entity hierarchy'"
        @keydown="handleTreeKeydown"
        @scroll="handleTreeScroll"
      >
        <div
          v-if="virtualWindow.topPadding > 0"
          :style="{ height: `${virtualWindow.topPadding}px`, flexShrink: 0 }"
          aria-hidden="true"
        />
        <template v-for="(row, wIdx) in virtualWindow.rows" :key="row.key">
          <div
            role="treeitem"
            :aria-label="getRowAriaLabel(row)"
            :aria-level="row.depth + 1"
            :aria-posinset="row.posInSet"
            :aria-setsize="row.setSize"
            :aria-expanded="row.hasChildren ? row.isExpanded : undefined"
            :aria-disabled="row.disabled ? 'true' : undefined"
            :aria-selected="
              effectiveMode === 'single'
                ? activeSnapshot.explicitKeys.has(row.key)
                : undefined
            "
            :aria-checked="
              effectiveMode === 'multiple'
                ? activeSnapshot.stateByKey.get(row.key) === 'indeterminate'
                  ? 'mixed'
                  : activeSnapshot.stateByKey.get(row.key) === 'checked'
                : undefined
            "
            class="qmt-tree-select__row"
            :class="{
              'is-selected': activeSnapshot.explicitKeys.has(row.key),
              'is-focused': activeRowIndex === virtualWindow.startOffset + wIdx,
              'is-disabled': row.disabled
            }"
            @click="handleRowClick(row, virtualWindow.startOffset + wIdx)"
          >
            <div class="qmt-tree-select__lead" aria-hidden="true">
              <span
                v-for="lvl in row.depth"
                :key="lvl"
                class="qmt-tree-select__guide"
              >
                <span class="qmt-tree-select__guide-line" />
              </span>
              <button
                v-if="row.hasChildren"
                type="button"
                tabindex="-1"
                class="qmt-tree-select__toggle"
                @click="toggleExpandRow(row, $event)"
              >
                <ChevronRight
                  :size="15"
                  class="qmt-tree-select__toggle-icon"
                  :class="{ 'is-expanded': row.isExpanded }"
                />
              </button>
              <span v-else class="qmt-tree-select__toggle-spacer" />
            </div>

            <!-- Multiple Mode Checkbox -->
            <span
              v-if="effectiveMode === 'multiple' && row.selectable"
              class="qmt-tree-select__checkbox"
              :class="{
                'is-checked': activeSnapshot.stateByKey.get(row.key) === 'checked',
                'is-indeterminate': activeSnapshot.stateByKey.get(row.key) === 'indeterminate',
                'is-disabled': row.disabled
              }"
              aria-hidden="true"
            >
              <Check
                v-if="activeSnapshot.stateByKey.get(row.key) === 'checked'"
                :size="11"
                :stroke-width="3"
              />
              <Minus
                v-else-if="activeSnapshot.stateByKey.get(row.key) === 'indeterminate'"
                :size="11"
                :stroke-width="3"
              />
            </span>

            <!-- Type Icon -->
            <component
              :is="getTypeIcon(row.node.type)"
              :size="16"
              class="qmt-tree-select__node-icon"
            />

            <!-- Label -->
            <span class="qmt-tree-select__node-label" :title="getRowAriaLabel(row)">
              <slot
                name="label"
                :node="row.node"
                :info="{
                  state: activeSnapshot.stateByKey.get(row.key) ?? 'unchecked',
                  explicit: activeSnapshot.explicitKeys.has(row.key),
                  inherited: activeSnapshot.inheritedAncestorByKey.has(row.key),
                  disabled: row.disabled,
                  depth: row.depth,
                  query: searchQuery
                }"
              >
                <template v-for="(seg, sIdx) in splitHighlight(row.node.label)" :key="sIdx">
                  <mark v-if="seg.match" class="qmt-tree-select__highlight">{{ seg.text }}</mark>
                  <template v-else>{{ seg.text }}</template>
                </template>
              </slot>
            </span>

            <!-- Type Badge -->
            <span
              v-if="props.showTypeBadges && row.node.type"
              class="qmt-tree-select__type-badge"
            >
              {{ getTypeLabel(row.node.type) }}
            </span>

            <!-- Parent Selection Count (Panel) -->
            <span
              v-if="
                effectiveShowCounts &&
                effectiveMode === 'multiple' &&
                row.hasChildren &&
                activeSnapshot.selectedLeafCountByKey.get(row.key)
              "
              class="qmt-tree-select__count tabular-nums"
            >
              {{ activeSnapshot.selectedLeafCountByKey.get(row.key)!.selected }}/{{
                activeSnapshot.selectedLeafCountByKey.get(row.key)!.total
              }}
              selected
            </span>

            <!-- Single-Select Checkmark -->
            <Check
              v-if="effectiveMode === 'single' && activeSnapshot.explicitKeys.has(row.key)"
              :size="16"
              class="qmt-tree-select__single-check"
            />
          </div>

          <!-- Lazy-loading child row while @load-children fetches -->
          <div
            v-if="isLazyLoadingRow(row)"
            class="qmt-tree-select__row is-loading-row"
            role="status"
          >
            <div class="qmt-tree-select__lead" aria-hidden="true">
              <span
                v-for="lvl in row.depth + 1"
                :key="lvl"
                class="qmt-tree-select__guide"
              >
                <span class="qmt-tree-select__guide-line" />
              </span>
              <span class="qmt-tree-select__toggle-spacer" />
            </div>
            <Loader2 :size="15" class="qmt-tree-select__node-icon qmt-tree-select__spinner" />
            <span class="qmt-tree-select__node-label">{{ uiLabels.loadingTitle }}</span>
          </div>
        </template>
        <div
          v-if="virtualWindow.bottomPadding > 0"
          :style="{ height: `${virtualWindow.bottomPadding}px`, flexShrink: 0 }"
          aria-hidden="true"
        />
      </div>

      <!-- Multiple Selection Footer -->
      <div
        v-if="effectiveMode === 'multiple' && props.data.length > 0 && !props.loadError"
        class="qmt-tree-select__footer"
      >
        <span class="qmt-tree-select__footer-count tabular-nums">
          {{ uiLabels.selectedCount(activeSnapshot.details.explicit.length) }}
        </span>
        <span class="qmt-tree-select__spacer" />
        <BaseButton
          v-if="effectiveClearable"
          variant="tertiary-gray"
          size="sm"
          :disabled="activeSnapshot.details.explicit.length === 0 || props.readOnly"
          @click="handleFooterClear"
        >
          {{ uiLabels.clear }}
        </BaseButton>
      </div>
    </div>

    <!-- Floating Menu (Dropdown & Popover Presentations — Figma 5434:759 & 5434:278) -->
    <Teleport v-if="props.presentation !== 'panel'" to="body" :disabled="!props.teleport || props.staticOpen">
      <div
        v-if="isOpen || props.staticOpen"
        ref="popoverRef"
        role="dialog"
        :aria-label="props.ariaLabel || props.label || 'Select entity'"
        class="qmt-tree-select__panel"
        :class="{ 'is-local': !props.teleport && !props.staticOpen, 'is-static-open': props.staticOpen }"
        :style="props.teleport && !props.staticOpen ? popoverStyle : undefined"
        @mousedown.stop
        @focusout="handlePopoverFocusOut"
      >
        <div v-if="props.searchable" class="qmt-tree-select__search-wrap">
          <div class="qmt-tree-select__search-field">
            <Search :size="20" class="qmt-tree-select__search-icon" />
            <input
              ref="searchInputRef"
              :value="searchQuery"
              type="text"
              class="qmt-tree-select__search-input"
              :placeholder="props.searchPlaceholder"
              @input="handleSearchInput"
              @keydown="handleSearchKeydown"
            />
            <button
              v-if="searchQuery"
              type="button"
              class="qmt-tree-select__search-clear"
              aria-label="Clear search"
              @click="searchQuery = ''"
            >
              <X :size="14" />
            </button>
          </div>
          <span v-if="searchQuery.trim()" class="sr-only" role="status">
            {{ searchState.matchCount }} results
          </span>
        </div>

        <!-- States -->
        <div
          v-if="props.loading && props.data.length === 0"
          class="qmt-tree-select__state"
          role="status"
        >
          <Loader2 :size="22" class="qmt-tree-select__state-icon qmt-tree-select__spinner" />
          <p class="qmt-tree-select__state-title">{{ uiLabels.loadingTitle }}</p>
        </div>
        <div v-else-if="props.loadError" class="qmt-tree-select__state" role="alert">
          <AlertCircle :size="22" class="qmt-tree-select__state-icon is-error" />
          <p class="qmt-tree-select__state-title">{{ props.loadError }}</p>
          <BaseButton variant="secondary-gray" size="sm" @click="emit('retry')">
            {{ uiLabels.retry }}
          </BaseButton>
        </div>
        <div v-else-if="props.data.length === 0" class="qmt-tree-select__state" role="status">
          <Landmark :size="22" class="qmt-tree-select__state-icon" />
          <p class="qmt-tree-select__state-title">{{ uiLabels.emptyTitle }}</p>
        </div>
        <div v-else-if="visibleRows.length === 0" class="qmt-tree-select__state" role="status">
          <Search :size="22" class="qmt-tree-select__state-icon" />
          <p class="qmt-tree-select__state-title">{{ uiLabels.noResultsTitle }}</p>
          <p class="qmt-tree-select__state-text">{{ uiLabels.noResultsText }}</p>
        </div>

        <!-- Tree Body -->
        <div
          v-else
          ref="treeRef"
          role="tree"
          tabindex="0"
          class="qmt-tree-select__tree"
          :aria-multiselectable="effectiveMode === 'multiple' ? 'true' : undefined"
          :aria-label="props.ariaLabel || props.label || 'Entity hierarchy'"
          @keydown="handleTreeKeydown"
          @scroll="handleTreeScroll"
        >
          <div
            v-if="virtualWindow.topPadding > 0"
            :style="{ height: `${virtualWindow.topPadding}px`, flexShrink: 0 }"
            aria-hidden="true"
          />
          <template v-for="(row, wIdx) in virtualWindow.rows" :key="row.key">
            <div
              role="treeitem"
              :aria-label="getRowAriaLabel(row)"
              :aria-level="row.depth + 1"
              :aria-posinset="row.posInSet"
              :aria-setsize="row.setSize"
              :aria-expanded="row.hasChildren ? row.isExpanded : undefined"
              :aria-disabled="row.disabled ? 'true' : undefined"
              :aria-selected="
                effectiveMode === 'single'
                  ? activeSnapshot.explicitKeys.has(row.key)
                  : undefined
              "
              :aria-checked="
                effectiveMode === 'multiple'
                  ? activeSnapshot.stateByKey.get(row.key) === 'indeterminate'
                    ? 'mixed'
                    : activeSnapshot.stateByKey.get(row.key) === 'checked'
                  : undefined
              "
              class="qmt-tree-select__row"
              :class="{
                'is-selected': activeSnapshot.explicitKeys.has(row.key),
                'is-focused': activeRowIndex === virtualWindow.startOffset + wIdx,
                'is-disabled': row.disabled
              }"
              @mouseenter="activeRowIndex = virtualWindow.startOffset + wIdx"
              @click="handleRowClick(row, virtualWindow.startOffset + wIdx)"
            >
              <!-- Indent Guides + Toggle Chevron -->
              <div class="qmt-tree-select__lead" aria-hidden="true">
                <span
                  v-for="lvl in row.depth"
                  :key="lvl"
                  class="qmt-tree-select__guide"
                >
                  <span class="qmt-tree-select__guide-line" />
                </span>
                <button
                  v-if="row.hasChildren"
                  type="button"
                  tabindex="-1"
                  class="qmt-tree-select__toggle"
                  @click="toggleExpandRow(row, $event)"
                >
                  <ChevronRight
                    :size="15"
                    class="qmt-tree-select__toggle-icon"
                    :class="{ 'is-expanded': row.isExpanded }"
                  />
                </button>
                <span v-else class="qmt-tree-select__toggle-spacer" />
              </div>

              <!-- Multiple Mode Checkbox -->
              <span
                v-if="effectiveMode === 'multiple' && row.selectable"
                class="qmt-tree-select__checkbox"
                :class="{
                  'is-checked': activeSnapshot.stateByKey.get(row.key) === 'checked',
                  'is-indeterminate': activeSnapshot.stateByKey.get(row.key) === 'indeterminate',
                  'is-disabled': row.disabled
                }"
                aria-hidden="true"
              >
                <Check
                  v-if="activeSnapshot.stateByKey.get(row.key) === 'checked'"
                  :size="11"
                  :stroke-width="3"
                />
                <Minus
                  v-else-if="activeSnapshot.stateByKey.get(row.key) === 'indeterminate'"
                  :size="11"
                  :stroke-width="3"
                />
              </span>

              <!-- Type Icon -->
              <component
                :is="getTypeIcon(row.node.type)"
                :size="16"
                class="qmt-tree-select__node-icon"
              />

              <!-- Label -->
              <span
                class="qmt-tree-select__node-label"
                :title="getRowAriaLabel(row)"
              >
                <slot
                  name="label"
                  :node="row.node"
                  :info="{
                    state: activeSnapshot.stateByKey.get(row.key) ?? 'unchecked',
                    explicit: activeSnapshot.explicitKeys.has(row.key),
                    inherited: activeSnapshot.inheritedAncestorByKey.has(row.key),
                    disabled: row.disabled,
                    depth: row.depth,
                    query: searchQuery
                  }"
                >
                  <template v-for="(seg, sIdx) in splitHighlight(row.node.label)" :key="sIdx">
                    <mark v-if="seg.match" class="qmt-tree-select__highlight">{{ seg.text }}</mark>
                    <template v-else>{{ seg.text }}</template>
                  </template>
                </slot>
              </span>

              <!-- Type Badge (QMT Gray Pill) -->
              <span
                v-if="props.showTypeBadges && row.node.type"
                class="qmt-tree-select__type-badge"
              >
                {{ getTypeLabel(row.node.type) }}
              </span>

              <!-- Optional Count -->
              <span
                v-if="
                  effectiveShowCounts &&
                  effectiveMode === 'multiple' &&
                  row.hasChildren &&
                  activeSnapshot.selectedLeafCountByKey.get(row.key)
                "
                class="qmt-tree-select__count tabular-nums"
              >
                {{ activeSnapshot.selectedLeafCountByKey.get(row.key)!.selected }}/{{
                  activeSnapshot.selectedLeafCountByKey.get(row.key)!.total
                }}
                selected
              </span>

              <!-- Single Mode Checkmark -->
              <Check
                v-if="effectiveMode === 'single' && activeSnapshot.explicitKeys.has(row.key)"
                :size="16"
                class="qmt-tree-select__single-check"
              />
            </div>

            <!-- Lazy-loading child row while @load-children fetches -->
            <div
              v-if="isLazyLoadingRow(row)"
              class="qmt-tree-select__row is-loading-row"
              role="status"
            >
              <div class="qmt-tree-select__lead" aria-hidden="true">
                <span
                  v-for="lvl in row.depth + 1"
                  :key="lvl"
                  class="qmt-tree-select__guide"
                >
                  <span class="qmt-tree-select__guide-line" />
                </span>
                <span class="qmt-tree-select__toggle-spacer" />
              </div>
              <Loader2 :size="15" class="qmt-tree-select__node-icon qmt-tree-select__spinner" />
              <span class="qmt-tree-select__node-label">{{ uiLabels.loadingTitle }}</span>
            </div>
          </template>
          <div
            v-if="virtualWindow.bottomPadding > 0"
            :style="{ height: `${virtualWindow.bottomPadding}px`, flexShrink: 0 }"
            aria-hidden="true"
          />
        </div>

        <!-- Multiple Selection Footer ("N selected" · Clear · Cancel · Apply) -->
        <div
          v-if="effectiveMode === 'multiple' && props.data.length > 0 && !props.loadError"
          class="qmt-tree-select__footer"
        >
          <span class="qmt-tree-select__footer-count tabular-nums">
            {{ uiLabels.selectedCount(activeSnapshot.details.explicit.length) }}
          </span>
          <span class="qmt-tree-select__spacer" />
          <BaseButton
            v-if="effectiveClearable"
            variant="tertiary-gray"
            size="sm"
            :disabled="activeSnapshot.details.explicit.length === 0 || props.readOnly"
            @click="handleFooterClear"
          >
            {{ uiLabels.clear }}
          </BaseButton>
          <BaseButton
            v-if="useDraftConfirm"
            variant="secondary-gray"
            size="sm"
            @click="handleFooterCancel"
          >
            {{ uiLabels.cancel }}
          </BaseButton>
          <BaseButton
            v-if="useDraftConfirm"
            variant="primary"
            size="sm"
            :disabled="props.readOnly"
            @click="handleFooterApply"
          >
            {{ uiLabels.apply }}
          </BaseButton>
        </div>
      </div>
    </Teleport>

    <!-- Hidden Form Inputs -->
    <template v-if="props.name">
      <input
        v-for="val in committedArray"
        :key="treeKey(val)"
        type="hidden"
        :name="props.name"
        :value="String(val)"
      />
    </template>

    <!-- Error / Helper Text -->
    <p v-if="props.error" class="form-error-msg">{{ props.error }}</p>
    <p v-else-if="displayHelper" class="form-helper-msg">{{ displayHelper }}</p>
  </div>
</template>

<style scoped>
.form-control-wrapper {
  --_input-height: var(--qmt-input-md-height, 44px);
  --_input-padding-x: var(--qmt-input-md-padding-x, 14px);
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--qmt-input-field-gap, 6px);
  width: 100%;
  min-width: 0;
  font-family: var(--qmt-font-family-sans);
}

.form-control-wrapper.qmt-tree-select--sm {
  --_input-height: var(--qmt-input-sm-height, 40px);
  --_input-padding-x: var(--qmt-input-sm-padding-x, 12px);
}

.form-control-wrapper.qmt-tree-select--lg {
  --_input-height: var(--qmt-input-lg-height, 48px);
  --_input-padding-x: var(--qmt-input-lg-padding-x, 16px);
}

.form-control-wrapper.qmt-tree-select--popover {
  width: auto;
  display: inline-flex;
}

.form-label {
  font-size: var(--qmt-input-label-size, 14px);
  font-weight: var(--qmt-input-label-weight, 600);
  line-height: var(--qmt-input-label-line-height, 20px);
  color: var(--qmt-input-label, #404040);
  user-select: none;
  display: inline-flex;
  align-items: center;
  gap: var(--qmt-input-label-gap, 2px);
  margin-bottom: 0;
}

.required-asterisk {
  color: var(--qmt-input-required, #c10007);
  font-weight: 600;
}

.select-container {
  position: relative;
  width: 100%;
  display: flex;
  align-items: center;
}

/* ─── Dropdown Trigger ─────────────────────────────────────────────────────── */
.qmt-tree-select__trigger {
  width: 100%;
  height: var(--_input-height);
  padding: 0 var(--_input-padding-x);
  display: flex;
  align-items: center;
  gap: var(--qmt-input-gap, 8px);
  background-color: var(--qmt-input-bg, #ffffff);
  border: var(--qmt-input-border-width, 1px) solid var(--qmt-input-border, #d4d4d4);
  border-radius: var(--qmt-input-radius, 8px);
  box-shadow: 0 1px 2px 0 var(--qmt-color-shadow-faint);
  color: var(--qmt-input-fg, #404040);
  font-family: inherit;
  font-size: var(--qmt-input-value-size, 16px);
  font-weight: 400;
  line-height: var(--qmt-input-value-line-height, 24px);
  text-align: left;
  cursor: pointer;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
}

.qmt-tree-select__trigger.is-multi-chips {
  height: auto;
  min-height: var(--_input-height);
  padding-top: 4px;
  padding-bottom: 4px;
}

.qmt-tree-select__panel.is-static-open {
  margin-top: 4px;
  width: 100%;
}

.qmt-tree-select__row.is-loading-row {
  color: var(--alias-color-text-tertiary, #737373);
  cursor: default;
}

@media (forced-colors: active) {
  .qmt-tree-select__row.is-selected,
  .qmt-tree-select__row.is-focused {
    outline: 2px solid Highlight;
    outline-offset: -2px;
  }
}

.qmt-tree-select__trigger.is-cell {
  border-color: transparent;
  box-shadow: none;
  background-color: transparent;
  height: 32px;
  padding: 0 8px;
}

.qmt-tree-select__trigger:focus-visible:not(.is-disabled),
.qmt-tree-select__trigger.is-open:not(.is-error) {
  border-color: var(--qmt-input-border-focus, #83bff6);
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-brand, #e1eefd),
    0 1px 2px 0 var(--qmt-color-shadow-faint);
}

.qmt-tree-select__trigger.is-error {
  border-color: var(--qmt-input-border-error, #ffa2a2);
}

.qmt-tree-select__trigger.is-error:focus-visible,
.qmt-tree-select__trigger.is-error.is-open {
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-error, #ffe2e2),
    0 1px 2px 0 var(--qmt-color-shadow-faint);
}

.qmt-tree-select__trigger.is-disabled {
  background-color: var(--qmt-input-bg-disabled, #fafafa);
  border-color: var(--qmt-input-border-disabled, #d4d4d4);
  color: var(--qmt-input-fg-disabled, #a1a1a1);
  cursor: not-allowed;
}

.qmt-tree-select__leading-icon {
  flex-shrink: 0;
  color: var(--qmt-input-icon, var(--alias-color-icon-tertiary, #737373));
}

.qmt-tree-select__trigger.is-disabled .qmt-tree-select__leading-icon,
.qmt-tree-select__trigger.is-disabled .qmt-tree-select__chevron {
  color: var(--alias-color-icon-disabled, #a1a1a1);
}

.qmt-tree-select__value-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: inherit;
}

.qmt-tree-select__value-text.is-placeholder {
  color: var(--qmt-input-placeholder, var(--alias-color-text-tertiary, #737373));
}

.qmt-tree-select__trigger.is-disabled .qmt-tree-select__value-text.is-placeholder {
  color: var(--qmt-input-fg-disabled, var(--alias-color-text-disabled, #a1a1a1));
}

.qmt-tree-select__spacer {
  flex: 1 1 auto;
  min-width: 0;
}

/* ─── Chips Display ────────────────────────────────────────────────────────── */
.qmt-tree-select__chips {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
}

.qmt-tree-select__chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px 2px 8px;
  border-radius: 9999px;
  background-color: var(--qmt-badge-brand-bg, #e1eefd);
  color: var(--qmt-badge-brand-fg, #0b529c);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 16px;
  max-width: 156px;
}

.qmt-tree-select__chip-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.qmt-tree-select__chip-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  color: inherit;
  cursor: pointer;
  opacity: 0.8;
}

.qmt-tree-select__chip-remove:hover {
  opacity: 1;
}

.qmt-tree-select__chip-more {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 8px 2px 6px;
  border-radius: 9999px;
  background-color: var(--qmt-badge-gray-bg, #e5e5e5);
  color: var(--qmt-badge-gray-fg, #404040);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
  flex-shrink: 0;
}

.qmt-tree-select__clear-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 4px;
  color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
  cursor: pointer;
}

.qmt-tree-select__clear-btn:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.qmt-tree-select__error-icon {
  color: var(--qmt-input-error-icon, #e7000b);
  flex-shrink: 0;
}

.qmt-tree-select__chevron {
  flex-shrink: 0;
  color: var(--qmt-input-icon, var(--alias-color-icon-tertiary, #737373));
  transition: transform var(--qmt-tree-select-transition-duration, 150ms) var(--qmt-tree-select-transition-easing, ease);
}

.qmt-tree-select__chevron.is-rotated {
  transform: rotate(180deg);
}

/* ─── Popover Trigger Button ───────────────────────────────────────────────── */
.qmt-tree-select__popover-btn {
  height: 40px;
  padding: 0 16px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background-color: var(--qmt-button-secondary-gray-bg, var(--alias-color-background-surface-elevated, #ffffff));
  border: 1px solid var(--qmt-button-secondary-gray-border, var(--alias-color-border-primary, #d4d4d4));
  border-radius: 8px;
  box-shadow: 0 1px 2px 0 var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05));
  color: var(--alias-color-text-secondary, #404040);
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-input-label-size, 14px);
  font-weight: 600;
  cursor: pointer;
}

.qmt-tree-select__popover-btn.is-disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

/* ─── Tree Menu / Panel Container ──────────────────────────────────────────── */
.qmt-tree-select__panel {
  background-color: var(--qmt-tree-select-panel-bg, var(--alias-color-background-surface-elevated, #ffffff));
  border: 1px solid var(--qmt-tree-select-panel-border, var(--alias-color-border-subtle, #e5e5e5));
  border-radius: var(--qmt-tree-select-panel-radius, 8px);
  padding: var(--qmt-tree-select-panel-padding, 4px);
  box-shadow:
    0 4px 6px -2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05)),
    0 12px 16px -4px var(--qmt-color-shadow-medium, rgba(10, 13, 18, 0.14));
  display: flex;
  flex-direction: column;
  gap: var(--qmt-tree-select-panel-gap, 4px);
  box-sizing: border-box;
  font-family: var(--qmt-font-family-sans);
  overflow: hidden;
}

.qmt-tree-select__panel.is-local {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  width: 100%;
  min-width: 300px;
  z-index: 9999;
}

.qmt-tree-select__panel.is-inline {
  width: 100%;
  box-shadow: none;
}

/* ─── Search Bar ───────────────────────────────────────────────────────────── */
.qmt-tree-select__search-wrap {
  padding: 4px;
  border-bottom: 1px solid var(--qmt-tree-select-panel-divider, var(--alias-color-border-subtle, #e5e5e5));
}

.qmt-tree-select__search-field {
  height: 40px;
  padding: 0 var(--qmt-input-sm-padding-x, 12px);
  display: flex;
  align-items: center;
  gap: var(--qmt-input-gap, 8px);
  background-color: var(--qmt-input-bg, var(--alias-color-background-surface-elevated, #ffffff));
  border: 1px solid var(--qmt-input-border, var(--alias-color-border-primary, #d4d4d4));
  border-radius: var(--qmt-input-radius, 8px);
  box-sizing: border-box;
}

.qmt-tree-select__search-field:focus-within {
  border-color: var(--qmt-input-border-focus, #83bff6);
  box-shadow: 0 0 0 2px var(--qmt-color-focus-ring-brand, #e1eefd);
}

.qmt-tree-select__search-icon {
  flex-shrink: 0;
  color: var(--alias-color-icon-tertiary, #737373);
}

.qmt-tree-select__search-input {
  flex: 1 1 auto;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-input-value-size, 16px);
  line-height: var(--qmt-input-value-line-height, 24px);
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-tree-select__search-input::placeholder {
  color: var(--qmt-input-placeholder, var(--alias-color-text-tertiary, #737373));
}

.qmt-tree-select__search-clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
}

.qmt-tree-select__search-clear:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

/* ─── Tree Rows (Figma 5433:395) ───────────────────────────────────────────── */
.qmt-tree-select__tree {
  display: flex;
  flex-direction: column;
  gap: var(--qmt-tree-select-row-spacing, 2px);
  max-height: 288px;
  overflow-y: auto;
  outline: none;
}

.qmt-tree-select__panel.is-inline .qmt-tree-select__tree {
  max-height: 360px;
}

.qmt-tree-select__row {
  display: flex;
  align-items: center;
  gap: var(--qmt-tree-select-row-gap, 8px);
  height: var(--qmt-tree-select-row-md-height, 36px);
  padding: 0 var(--qmt-tree-select-row-padding-x, 8px);
  border-radius: var(--qmt-tree-select-row-radius, 6px);
  color: var(--qmt-tree-select-row-fg, var(--alias-color-text-secondary, #404040));
  cursor: pointer;
  user-select: none;
  flex-shrink: 0;
  box-sizing: border-box;
  transition: background-color 120ms ease;
}

.qmt-tree-select--sm .qmt-tree-select__row {
  height: var(--qmt-tree-select-row-sm-height, 32px);
}

.qmt-tree-select--lg .qmt-tree-select__row {
  height: var(--qmt-tree-select-row-lg-height, 40px);
}

.qmt-tree-select__row:hover:not(.is-disabled) {
  background-color: var(--qmt-tree-select-row-bg-hover, var(--alias-color-background-hover, #f5f5f5));
}

.qmt-tree-select__row.is-selected {
  background-color: var(--qmt-tree-select-row-bg-selected, var(--alias-color-background-selected, #f5f5f5));
}

.qmt-tree-select__tree:focus-visible .qmt-tree-select__row.is-focused {
  outline: var(--qmt-tree-select-row-focus-width, 2px) solid var(--qmt-tree-select-row-focus, #0b529c);
  outline-offset: -2px;
}

.qmt-tree-select__row.is-disabled {
  color: var(--qmt-tree-select-row-fg-disabled, var(--alias-color-text-disabled, #a1a1a1));
  cursor: not-allowed;
}

/* ─── Indent Guides & Chevron Toggle (Figma 5431:10 & 5431:27) ─────────────── */
.qmt-tree-select__lead {
  display: inline-flex;
  align-items: center;
  height: 100%;
  flex-shrink: 0;
}

.qmt-tree-select__guide {
  position: relative;
  width: var(--qmt-tree-select-indent, 24px);
  height: 100%;
  flex-shrink: 0;
}

.qmt-tree-select__guide-line {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 10px;
  width: 1px;
  background-color: var(--qmt-tree-select-guide, var(--alias-color-border-subtle, #e5e5e5));
}

.qmt-tree-select__toggle {
  width: var(--qmt-tree-select-toggle-size, 20px);
  height: var(--qmt-tree-select-toggle-size, 20px);
  border: none;
  border-radius: var(--qmt-tree-select-toggle-radius, 4px);
  background: transparent;
  color: var(--qmt-tree-select-toggle-icon, var(--alias-color-icon-tertiary, #737373));
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  cursor: pointer;
  flex-shrink: 0;
}

.qmt-tree-select__toggle:hover {
  background-color: var(--qmt-tree-select-toggle-bg-hover, var(--alias-color-background-hover, #f5f5f5));
  color: var(--alias-color-icon-secondary, #404040);
}

.qmt-tree-select__toggle-icon {
  transition: transform var(--qmt-tree-select-transition-duration, 150ms) var(--qmt-tree-select-transition-easing, ease);
}

.qmt-tree-select__toggle-icon.is-expanded {
  transform: rotate(90deg);
}

.qmt-tree-select__toggle-spacer {
  width: var(--qmt-tree-select-toggle-size, 20px);
  height: var(--qmt-tree-select-toggle-size, 20px);
  flex-shrink: 0;
}

/* ─── Checkbox (Figma 3345:26132 inside 5434:278) ──────────────────────────── */
.qmt-tree-select__checkbox {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  border: 1px solid var(--qmt-checkbox-border, var(--alias-color-border-primary, #d4d4d4));
  background-color: var(--qmt-checkbox-bg, var(--alias-color-background-surface-elevated, #ffffff));
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-sizing: border-box;
  color: var(--alias-color-generic-white, #ffffff);
  transition: background-color 120ms ease, border-color 120ms ease;
}

.qmt-tree-select__row:hover:not(.is-disabled) .qmt-tree-select__checkbox:not(.is-checked):not(.is-indeterminate):not(.is-disabled) {
  background-color: var(--qmt-checkbox-bg-hover, #f1f7fe);
  border-color: var(--qmt-checkbox-border-hover, #0b529c);
}

.qmt-tree-select__checkbox.is-checked {
  background-color: var(--qmt-checkbox-bg-checked, #0b529c);
  border-color: var(--qmt-checkbox-border-checked, #0b529c);
  color: var(--alias-color-generic-white, #ffffff);
}

.qmt-tree-select__row:hover:not(.is-disabled) .qmt-tree-select__checkbox.is-checked:not(.is-disabled) {
  background-color: var(--qmt-checkbox-bg-checked-hover, #0d457f);
  border-color: var(--qmt-checkbox-bg-checked-hover, #0d457f);
}

.qmt-tree-select__checkbox.is-indeterminate {
  background-color: var(--qmt-checkbox-bg-indeterminate, #f1f7fe);
  border-color: var(--qmt-checkbox-border-indeterminate, #bddbfa);
  color: var(--alias-color-icon-brand, #0b529c);
}

.qmt-tree-select__checkbox.is-disabled {
  opacity: 0.5;
}

/* ─── Node Icon, Label, Type Badge, Check ──────────────────────────────────── */
.qmt-tree-select__node-icon {
  flex-shrink: 0;
  color: var(--qmt-tree-select-icon-color, var(--alias-color-icon-tertiary, #737373));
}

.qmt-tree-select__row.is-disabled .qmt-tree-select__node-icon {
  color: var(--qmt-tree-select-icon-color-disabled, var(--alias-color-icon-disabled, #a1a1a1));
}

.qmt-tree-select__node-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  line-height: 18px;
}

.qmt-tree-select__highlight {
  background-color: var(--qmt-tree-select-match-bg, #f1f7fe);
  color: var(--qmt-tree-select-match-fg, var(--alias-color-text-secondary, #404040));
  border-radius: 2px;
  padding: 0 1px;
  font-weight: 500;
}

.qmt-tree-select__type-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px 8px;
  border-radius: 9999px;
  background-color: var(--qmt-badge-gray-bg, var(--alias-color-background-tertiary, #e5e5e5));
  color: var(--qmt-badge-gray-fg, var(--alias-color-text-secondary, #404040));
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
  flex-shrink: 0;
  mix-blend-mode: multiply;
}

:global([data-theme="dark"]) .qmt-tree-select__type-badge {
  mix-blend-mode: normal;
}

.qmt-tree-select__count {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  line-height: 16px;
  color: var(--qmt-tree-select-count-fg, var(--alias-color-text-tertiary, #737373));
  white-space: nowrap;
  flex-shrink: 0;
}

.qmt-tree-select__single-check {
  flex-shrink: 0;
  color: var(--qmt-tree-select-row-check, var(--alias-color-icon-brand, #0b529c));
}

/* ─── Empty / Loading / Error States ───────────────────────────────────────── */
.qmt-tree-select__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--qmt-tree-select-state-gap, 8px);
  padding: var(--qmt-tree-select-state-padding, 24px);
  text-align: center;
}

.qmt-tree-select__state-icon {
  color: var(--qmt-tree-select-state-icon, var(--alias-color-icon-tertiary, #737373));
}

.qmt-tree-select__state-icon.is-error {
  color: var(--qmt-tree-select-state-icon-error, #e7000b);
}

.qmt-tree-select__state-title {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  line-height: 18px;
  color: var(--qmt-tree-select-state-title-fg, var(--alias-color-text-secondary, #404040));
}

.qmt-tree-select__state-text {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  line-height: 16px;
  color: var(--qmt-tree-select-state-text-fg, var(--alias-color-text-tertiary, #737373));
}

/* ─── Footer (Multiple Mode — Figma 5434:705) ──────────────────────────────── */
.qmt-tree-select__footer {
  display: flex;
  align-items: center;
  gap: var(--qmt-tree-select-footer-gap, 8px);
  padding: var(--qmt-tree-select-footer-padding, 8px);
  border-top: 1px solid var(--qmt-tree-select-panel-divider, var(--alias-color-border-subtle, #e5e5e5));
}

.qmt-tree-select__footer-count {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--qmt-tree-select-footer-fg, var(--alias-color-text-secondary, #404040));
}

/* ─── Helper & Error Copy ──────────────────────────────────────────────────── */
.form-error-msg {
  font-size: var(--qmt-input-caption-size, var(--qmt-font-size-xs, 11px));
  line-height: var(--qmt-input-caption-line-height, 18px);
  color: var(--qmt-input-hint-error, #c10007);
  margin: 0;
}

.form-helper-msg {
  font-size: var(--qmt-input-caption-size, var(--qmt-font-size-xs, 11px));
  line-height: var(--qmt-input-caption-line-height, 18px);
  color: var(--qmt-input-hint, #737373);
  margin: 0;
}

.qmt-tree-select__spinner {
  animation: qmtTreeSpin 0.9s linear infinite;
}

@keyframes qmtTreeSpin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .qmt-tree-select__chevron,
  .qmt-tree-select__toggle-icon {
    transition: none;
  }
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>

