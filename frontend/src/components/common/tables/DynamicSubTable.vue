<!--
  ══════════════════════════════════════════════════════════════════════════════
  AUTHORITATIVE ARCHITECTURAL CONTRACT FOR AGENTS & DEVELOPERS:
  1. SCANNING COLUMNS ONLY: In-table columns (:columns) MUST be strictly restricted
     to 3 to 5 core mandatory scanning attributes. NEVER dump all entity fields inline.
  2. ROW EXPANSION MODAL: Secondary attributes, scopes, and optional metadata MUST be
     placed inside the #expand-modal="{ row, index }" template slot (<DynamicTableModal>).
  3. CONTAINER INSET PADDING: The parent card container hosting this component MUST
     apply 24px padding (padding: 24px). NEVER wrap this table in an unpadded container (padding: 0).
  4. EMPTY START: Tables open empty on Web; never seed a blank or sample row on Create.
  ══════════════════════════════════════════════════════════════════════════════
-->
<script setup lang="ts">
import {
  ref,
  computed,
  watch,
  onMounted,
  onUnmounted,
  nextTick } from 'vue';
import {
  Plus,
  Maximize2,
  Copy,
  FileDown,
  FileUp,
  X,
  Search,
  Info,
  Percent,
  AlertCircle,
  TableProperties,
  ChevronUp,
  ChevronDown,
  ChevronRight,
} from 'lucide-vue-next';
import TableFloatingBar from './TableFloatingBar.vue';
import BaseBadge from '../ui/BaseBadge.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseTooltip from '../ui/BaseTooltip.vue';
import FormCheckbox from '../forms/FormCheckbox.vue';
import FormToggle from '../forms/FormToggle.vue';
import FormInput from '../forms/FormInput.vue';
import FormSelect from '../forms/FormSelect.vue';
import IconColumnSolid from '../ui/IconColumnSolid.vue';
import DynamicTableModal from './DynamicTableModal.vue';
import MoneyValue from '../ui/MoneyValue.vue';
import { useConfirmDelete } from '../../../composables/useConfirmDelete';
import { useFormFieldSync } from '../../../composables/useUnsavedFormGuard';
import { splitCurrencyValue } from '../../../utils/currencyFormat';

const { confirmDelete } = useConfirmDelete();

export interface DynamicTableColumn {
  key: string;
  label: string;
  width?: string;
  minWidth?: string;
  align?: 'left' | 'center' | 'right';
  tooltipTitle?: string;
  tooltipDesc?: string;
  type?: 'text' | 'number' | 'select' | 'switch' | 'badge' | 'avatar' | 'readonly' | 'date' | 'checkbox' | 'custom';
  options?: Array<any>;
  placeholder?: string | ((row: Record<string, any>) => string);
  visible?: boolean;
  subtitleKey?: string;
  searchable?: boolean;
  min?: number | ((row: Record<string, any>) => number | undefined);
  max?: number | ((row: Record<string, any>) => number | undefined);
  step?: number | ((row: Record<string, any>) => number);
  unit?: string | ((row: Record<string, any>) => string);
  subtitle?: (row: Record<string, any>) => string;
  /** Tree mode: turns this column's line amber, with this text on an info icon. */
  subtitleWarning?: (row: Record<string, any>) => string;
  disabled?: boolean | ((row: Record<string, any>) => boolean);
  disabledTitle?: string | ((row: Record<string, any>) => string | undefined);
  rowOptions?: (row: Record<string, any>) => Array<any>;
  /** When true on a `select` column, excludes values already chosen in other rows so duplicates cannot be picked. */
  unique?: boolean;
  /** On a `select` column: a search without a match offers `Add "<search>"` and calls this with the text. */
  onCreate?: (row: Record<string, any>, text: string) => void;
  searchPlaceholder?: string;
  /** Optional inline row-level validation error shown directly on this cell (never as a table-top alert banner). */
  error?: (row: Record<string, any>) => string | undefined;
  /** Optional inline row-level soft warning shown directly on this cell (e.g. unqualified supplier). */
  warning?: (row: Record<string, any>) => string | undefined;
  /** Optional expanded-row modal title override (defaults to `label`). */
  modalLabel?: string;
  /** Optional expanded-row modal description shown on FormCheckbox for boolean columns. */
  modalDescription?: string;
}

export interface CatalogItem {
  id: string | number;
  label: string;
  [key: string]: any;
}

interface Props {
  modelValue: any[];
  columns: DynamicTableColumn[];
  entityName?: string;
  entityNamePlural?: string;
  emptyText?: string;
  canAddRow?: boolean;
  /** When set, Add Row is disabled and this short reason shows beside it. */
  addRowDisabledText?: string;
  canAddMultiple?: boolean;
  canExport?: boolean;
  canImport?: boolean;
  canExpand?: boolean;
  canDelete?: boolean;
  canDuplicate?: boolean;
  useCustomModal?: boolean;
  multiSelectCatalog?: CatalogItem[];
  newRowFactory?: () => any;
  defaultInitialRow?: boolean;
  /** Optional predicate returning true when a row cannot be selected or deleted (e.g. referenced by child sections). */
  isRowLocked?: (row: any, index: number) => boolean;
  /** Optional tooltip shown when a row's selection checkbox is locked. */
  rowLockedTitle?: string;
  /**
   * Opt-in two-level tree. Rows stay one flat list in which each child row follows its parent.
   * Setting `isChildRow` adds numbering (1, 1.1), expand/collapse and block selection (a parent takes
   * its children). `childRowFactory` also adds an add-sub-row button on parents; leave it out when
   * the sub-rows are given, such as one answer per criterion.
   */
  isChildRow?: (row: any) => boolean;
  childRowFactory?: (parent: any, siblings: any[]) => any;
  childLabel?: string;
  /** Rows before this page, so numbering carries on when the page does its own paging. */
  rowNumberStart?: number;
  /** The rows are given, such as one per rating level: no tick boxes, adding, copying or deleting. */
  fixedRows?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
  columns: () => [],
  entityName: 'Item',
  entityNamePlural: 'Items',
  emptyText: 'No rows',
  canAddRow: true,
  addRowDisabledText: '',
  canAddMultiple: false,
  canExport: false,
  canImport: false,
  canExpand: true,
  canDelete: true,
  canDuplicate: true,
  useCustomModal: false,
  multiSelectCatalog: () => [],
  newRowFactory: undefined,
  defaultInitialRow: false,
  isRowLocked: undefined,
  rowLockedTitle: undefined,
  fixedRows: false,
  isChildRow: undefined,
  childRowFactory: undefined,
  childLabel: 'Sub-row',
  rowNumberStart: 0
});

const emit = defineEmits<{
  (e: 'update:modelValue', val: any[]): void;
  (e: 'addRow', newRow: any): void;
  (e: 'addMultiple', selectedCatalogItems: CatalogItem[]): void;
  (e: 'deleteRow', index: number, row: any): void;
  (e: 'batchDelete', indices: number[], rows: any[]): void;
  (e: 'exportCsv'): void;
  (e: 'importCsv', importedRows: any[]): void;
  (e: 'createCatalogItem'): void;
  (e: 'expandRow', index: number, row: any): void;
}>();

// ─── Optional Two-Level Tree ────────────────────────────────────────────────
const isTree = computed(() => Boolean(props.isChildRow));
const isChild = (row: any): boolean => isTree.value && Boolean(row && props.isChildRow?.(row));
const collapsedIds = ref(new Set<string | number>());

/** Indices of a parent's children: the child rows that directly follow it. */
const childIndicesOf = (index: number): number[] => {
  const out: number[] = [];
  if (!isTree.value || isChild(props.modelValue[index])) return out;
  for (let i = index + 1; i < props.modelValue.length && isChild(props.modelValue[i]); i++) out.push(i);
  return out;
};

const rowMeta = computed(() => {
  let parentNo = props.rowNumberStart;
  let childNo = 0;
  let parentId: string | number | null = null;
  return props.modelValue.map((row, i) => {
    if (isChild(row)) {
      childNo += 1;
      return { no: `${parentNo}.${childNo}`, child: true, last: !isChild(props.modelValue[i + 1]), hidden: parentId !== null && collapsedIds.value.has(parentId), childCount: 0 };
    }
    parentNo += 1;
    childNo = 0;
    parentId = row.id;
    return { no: `${parentNo}`, child: false, hidden: false, childCount: childIndicesOf(i).length };
  });
});

const toggleCollapse = (id: string | number) => {
  const next = new Set(collapsedIds.value);
  if (!next.delete(id)) next.add(id);
  collapsedIds.value = next;
};

/** The column whose cell carries a parent's sub-row line: the one with a subtitle, else the first. */
const treeInfoKey = computed(() => {
  const visible = props.columns.filter((c) => isColumnVisible(c.key));
  return (visible.find((c) => c.subtitle || c.subtitleKey) ?? visible[0])?.key;
});

/** Any column may carry a line when it has text; a parent's name column always does, for the sub-row link. */
const showsTreeInfo = (col: DynamicTableColumn, index: number): boolean => {
  if (!isTree.value) return false;
  if (resolveCellSubtitle(col, props.modelValue[index])) return true;
  return col.key === treeInfoKey.value && !rowMeta.value[index]?.child;
};

/** The expand link shows once, in the name column. */
const showsSubLink = (col: DynamicTableColumn, index: number): boolean =>
  col.key === treeInfoKey.value && Boolean(rowMeta.value[index]?.childCount);

const handleAddChild = (index: number) => {
  if (!props.childRowFactory) return;
  const parent = props.modelValue[index];
  const siblingIndices = childIndicesOf(index);
  const row = props.childRowFactory(parent, siblingIndices.map((i) => props.modelValue[i]));
  const next = [...props.modelValue];
  next.splice(index + siblingIndices.length + 1, 0, row);
  selectedIndices.value = [];
  if (collapsedIds.value.has(parent.id)) toggleCollapse(parent.id);
  emit('update:modelValue', next);
  emit('addRow', row);
  markSubtableDirty();
};

/** Ticking a parent ticks its children; unticking a child unticks its parent. */
const setTreeSelection = (index: number, checked: boolean) => {
  const chosen = new Set(selectedIndices.value);
  const block = [index, ...childIndicesOf(index)];
  block.forEach((i) => (checked ? chosen.add(i) : chosen.delete(i)));
  if (!checked && isChild(props.modelValue[index])) {
    let p = index - 1;
    while (p >= 0 && isChild(props.modelValue[p])) p -= 1;
    chosen.delete(p);
  }
  selectedIndices.value = [...chosen];
};

// ─── Selection State ────────────────────────────────────────────────────────
const selectedIndices = ref<number[]>([]);

const isRowSelectionLocked = (row: any, index: number): boolean => {
  if (!row || !props.isRowLocked) return false;
  return Boolean(props.isRowLocked(row, index));
};

const selectableIndices = computed(() =>
  props.modelValue
    .map((row, i) => (isRowSelectionLocked(row, i) ? -1 : i))
    .filter((i) => i >= 0)
);

const isAllSelected = computed(() => {
  return (
    selectableIndices.value.length > 0 &&
    selectableIndices.value.every((i) => selectedIndices.value.includes(i))
  );
});

watch(
  () => props.modelValue.map((row, i) => isRowSelectionLocked(row, i)),
  () => {
    if (selectedIndices.value.length === 0) return;
    selectedIndices.value = selectedIndices.value.filter(
      (i) => i < props.modelValue.length && !isRowSelectionLocked(props.modelValue[i], i)
    );
  }
);

const toggleSelectAll = () => {
  if (isAllSelected.value) {
    selectedIndices.value = [];
  } else {
    selectedIndices.value = [...selectableIndices.value];
  }
};

const handleSelectAllChange = (checked: boolean | (string | number)[]) => {
  if (Boolean(checked)) {
    selectedIndices.value = [...selectableIndices.value];
  } else {
    selectedIndices.value = [];
  }
};

const toggleRowSelection = (index: number) => {
  if (isRowSelectionLocked(props.modelValue[index], index)) return;
  const pos = selectedIndices.value.indexOf(index);
  if (isTree.value) {
    setTreeSelection(index, pos < 0);
    return;
  }
  if (pos >= 0) {
    selectedIndices.value.splice(pos, 1);
  } else {
    selectedIndices.value.push(index);
  }
};

const handleRowCheckboxChange = (index: number, checked: boolean) => {
  if (isRowSelectionLocked(props.modelValue[index], index)) return;
  if (isTree.value) {
    setTreeSelection(index, checked);
    return;
  }
  const pos = selectedIndices.value.indexOf(index);
  if (checked && pos === -1) {
    selectedIndices.value.push(index);
  } else if (!checked && pos !== -1) {
    selectedIndices.value.splice(pos, 1);
  }
};

const handleSelectAllTotal = () => {
  selectedIndices.value = [...selectableIndices.value];
};

// ─── Column Visibility State (Figma 6095:96580 & 3345:71204) ────────────────
const isColumnsMenuOpen = ref(false);
const columnsMenuRef = ref<HTMLElement | null>(null);
const columnsDropdownRef = ref<HTMLElement | null>(null);
const columnsDropdownStyle = ref<Record<string, string>>({});
const columnVisibility = ref<Record<string, boolean>>({});

// Initialize visibility from props
watch(
  () => props.columns,
  (cols) => {
    cols.forEach(col => {
      if (columnVisibility.value[col.key] === undefined) {
        columnVisibility.value[col.key] = col.visible !== false;
      }
    });
  },
  { immediate: true, deep: true }
);

const isColumnVisible = (key: string): boolean => {
  return columnVisibility.value[key] !== false;
};

const toggleColumnVisibility = (key: string) => {
  columnVisibility.value[key] = !isColumnVisible(key);
};

const setColumnVisibility = (key: string, visible: boolean) => {
  columnVisibility.value[key] = visible;
};

const visibleColumnsCount = computed(() => {
  return props.columns.filter(c => isColumnVisible(c.key)).length;
});

const updateColumnsMenuPosition = () => {
  if (!columnsMenuRef.value) return;
  const rect = columnsMenuRef.value.getBoundingClientRect();
  const menuWidth = 220;
  
  let left = rect.right - menuWidth;
  if (left < 12) left = 12;
  if (left + menuWidth > window.innerWidth - 12) {
    left = window.innerWidth - menuWidth - 12;
  }
  
  const spaceBelow = window.innerHeight - rect.bottom;
  const openAbove = spaceBelow < 260 && rect.top > 260;
  
  columnsDropdownStyle.value = {
    position: 'fixed',
    top: openAbove ? 'auto' : `${rect.bottom + 6}px`,
    bottom: openAbove ? `${window.innerHeight - rect.top + 6}px` : 'auto',
    left: `${left}px`,
    width: `${menuWidth}px`,
    zIndex: '99999'
  };
};

const toggleColumnsMenu = () => {
  isColumnsMenuOpen.value = !isColumnsMenuOpen.value;
  if (isColumnsMenuOpen.value) {
    nextTick(updateColumnsMenuPosition);
  }
};

const handleClickOutside = (event: MouseEvent) => {
  const target = event.target as Node;
  if (
    isColumnsMenuOpen.value &&
    columnsMenuRef.value &&
    !columnsMenuRef.value.contains(target) &&
    (!columnsDropdownRef.value || !columnsDropdownRef.value.contains(target))
  ) {
    isColumnsMenuOpen.value = false;
  }
};

const handleWindowScrollOrResize = () => {
  if (isColumnsMenuOpen.value) {
    updateColumnsMenuPosition();
  }
};

const subtableRootRef = ref<HTMLElement | null>(null);
let isSubtableInitialized = false;
const { notifyUserEdit } = useFormFieldSync({
  kind: 'subtable',
  getLabel: () => props.entityNamePlural || props.entityName || 'lines',
  getValue: () => props.modelValue,
  setValue: (val) => {
    if (Array.isArray(val)) {
      emit('update:modelValue', val);
    }
  },
  getElement: () => subtableRootRef.value
});

// Only mark form dirty on genuine user interactions (never on mount, hydration, or derived watchers)
const markSubtableDirty = () => {
  if (isSubtableInitialized) {
    notifyUserEdit();
  }
};

onMounted(() => {
  document.addEventListener('click', handleClickOutside);
  window.addEventListener('scroll', handleWindowScrollOrResize, true);
  window.addEventListener('resize', handleWindowScrollOrResize);

  // Tables open empty; a starting row is added only when a screen explicitly opts in
  if (props.defaultInitialRow && props.modelValue.length === 0) {
    handleAddRow();
  }
  setTimeout(() => {
    isSubtableInitialized = true;
  }, 150);
});

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside);
  window.removeEventListener('scroll', handleWindowScrollOrResize, true);
  window.removeEventListener('resize', handleWindowScrollOrResize);
});

// ─── Numeric Cell Bounds & Spinner Helpers (Aligned with FormInput.vue) ──────
const resolveNumericBound = (
  bound: number | ((row: Record<string, any>) => number | undefined) | undefined,
  row: Record<string, any> | undefined
): number | undefined => {
  if (bound === undefined) return undefined;
  if (typeof bound === 'function') {
    if (!row) return undefined;
    try {
      return bound(row);
    } catch {
      return undefined;
    }
  }
  return bound;
};

const resolveCellUnit = (col: DynamicTableColumn, row: Record<string, any>): string => {
  if (!col.unit) return '';
  if (typeof col.unit === 'function') {
    try {
      return col.unit(row) || '';
    } catch {
      return '';
    }
  }
  return col.unit;
};

const isStaticColumnUnit = (col: DynamicTableColumn): boolean =>
  typeof col.unit === 'string' && col.unit.trim().length > 0;

const getHeaderUnit = (col: DynamicTableColumn): string =>
  isStaticColumnUnit(col) ? (col.unit as string).trim() : '';

const isPercentUnit = (unit: string): boolean =>
  /^(%|percent|pct)$/i.test((unit || '').trim());

const formatUnitTag = (unit: string): string => {
  const clean = (unit || '').trim();
  if (!clean) return '';
  if (clean.toLowerCase() === 'pts' || clean.toLowerCase() === 'points') return 'PTS';
  return clean;
};

const getHeaderDisplayLabel = (col: DynamicTableColumn): string => {
  if (!isStaticColumnUnit(col)) return col.label;
  const unit = getHeaderUnit(col);
  if (isPercentUnit(unit)) {
    return col.label.replace(/\s*\(\s*(%|percent|pct)\s*\)\s*$/i, '').trim() || col.label;
  }
  const escaped = unit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return col.label.replace(new RegExp(`\\s*\\(\\s*${escaped}\\s*\\)\\s*$`, 'i'), '').trim() || col.label;
};

const getRowDisplayUnit = (col: DynamicTableColumn, row: Record<string, any>): string => {
  if (isStaticColumnUnit(col)) return '';
  return resolveCellUnit(col, row);
};

const countDecimalPlaces = (num: number): number => {
  if (!Number.isFinite(num)) return 0;
  const str = String(num);
  if (str.includes('e-')) {
    const [base, exp] = str.split('e-');
    const frac = base.includes('.') ? base.split('.')[1].length : 0;
    return frac + Number(exp);
  }
  const dot = str.indexOf('.');
  return dot >= 0 ? str.length - dot - 1 : 0;
};

const stepCellNumber = (row: Record<string, any>, col: DynamicTableColumn, dir: 1 | -1) => {
  if (!row || isCellDisabled(col, row)) return;
  const rawStep = resolveNumericBound(col.step, row);
  const stepVal = rawStep !== undefined && rawStep > 0 ? rawStep : 1;
  const minVal = resolveNumericBound(col.min, row);
  const maxVal = resolveNumericBound(col.max, row);

  const raw = row[col.key];
  const hasCurrent =
    raw !== '' && raw !== null && raw !== undefined && !Number.isNaN(Number(raw));
  const current = hasCurrent ? Number(raw) : 0;

  let next = hasCurrent
    ? current + stepVal * dir
    : dir > 0
      ? minVal !== undefined && minVal > 0
        ? minVal
        : stepVal
      : minVal !== undefined
        ? Math.max(minVal, 0)
        : -stepVal;

  const decimals = Math.max(countDecimalPlaces(current), countDecimalPlaces(stepVal));
  next = Number(next.toFixed(Math.min(decimals, 8)));

  if (minVal !== undefined && next < minVal) next = minVal;
  if (maxVal !== undefined && next > maxVal) next = maxVal;

  row[col.key] = next;
  markSubtableDirty();
};

const resolveCellSubtitle = (col: DynamicTableColumn, row: Record<string, any>): string => {
  if (typeof col.subtitle === 'function') {
    try {
      return col.subtitle(row) || '';
    } catch {
      return '';
    }
  }
  if (col.subtitleKey && row?.[col.subtitleKey]) return String(row[col.subtitleKey]);
  return '';
};

const getCellNumberWarning = (row: Record<string, any>, col: DynamicTableColumn): string => {
  if (col.type !== 'number' || !row) return '';
  const raw = row[col.key];
  if (raw === '' || raw === null || raw === undefined) return '';
  const val = Number(raw);
  if (Number.isNaN(val)) return '';
  const minVal = resolveNumericBound(col.min, row);
  const maxVal = resolveNumericBound(col.max, row);
  if (minVal !== undefined && val < minVal) {
    return `Value is below the minimum (${minVal.toLocaleString()})`;
  }
  if (maxVal !== undefined && val > maxVal) {
    return `Value exceeds the maximum (${maxVal.toLocaleString()})`;
  }
  return '';
};

const isCellDisabled = (col: DynamicTableColumn, row: Record<string, any>): boolean => {
  if (col.disabled === undefined) return false;
  if (typeof col.disabled === 'function') {
    try {
      return Boolean(col.disabled(row));
    } catch {
      return false;
    }
  }
  return Boolean(col.disabled);
};

// Strict Table Left-Alignment Law: ALL DynamicSubTable text/number/money columns align left (never right).
const resolveColumnAlign = (col: DynamicTableColumn): 'left' | 'center' => {
  if ((col.type === 'checkbox' || col.type === 'switch') && col.align === 'center') {
    return 'center';
  }
  return 'left';
};

const getCellDisabledTitle = (col: DynamicTableColumn, row: Record<string, any>): string | undefined => {
  if (!isCellDisabled(col, row) || !col.disabledTitle) return undefined;
  if (typeof col.disabledTitle === 'function') {
    try {
      return col.disabledTitle(row);
    } catch {
      return undefined;
    }
  }
  return col.disabledTitle;
};

const getCellError = (row: Record<string, any>, col: DynamicTableColumn): string => {
  let customErr = '';
  if (typeof col.error === 'function') {
    try {
      customErr = col.error(row) || '';
    } catch {
      customErr = '';
    }
  }
  if (customErr) return customErr;
  return getCellNumberWarning(row, col);
};

const getCellWarning = (row: Record<string, any>, col: DynamicTableColumn): string => {
  if (getCellError(row, col)) return '';
  if (typeof col.warning === 'function') {
    try {
      return col.warning(row) || '';
    } catch {
      return '';
    }
  }
  return '';
};

const extractOptionValue = (opt: any): string => {
  if (opt === null || opt === undefined) return '';
  if (typeof opt === 'object') {
    const v = opt.value ?? opt.id ?? '';
    return v === null || v === undefined ? '' : String(v);
  }
  return String(opt);
};

const resolveSelectOptions = (col: DynamicTableColumn, row: Record<string, any>): Array<any> => {
  let base: Array<any> = [];
  if (typeof col.rowOptions === 'function') {
    try {
      base = col.rowOptions(row) || [];
    } catch {
      base = col.options || [];
    }
  } else {
    base = col.options || [];
  }
  if (!col.unique || !row) return base;
  const currentVal = row[col.key] === null || row[col.key] === undefined ? '' : String(row[col.key]);
  const usedInOtherRows = new Set<string>();
  for (const other of props.modelValue) {
    if (other === row) continue;
    const raw = other?.[col.key];
    if (raw !== null && raw !== undefined && String(raw).trim() !== '') {
      usedInOtherRows.add(String(raw));
    }
  }
  return base.filter((opt) => {
    const val = extractOptionValue(opt);
    return val === '' || val === currentVal || !usedInOtherRows.has(val);
  });
};

const resolvePlaceholder = (col: DynamicTableColumn, row: Record<string, any>): string =>
  (typeof col.placeholder === 'function' ? col.placeholder(row) : col.placeholder) ?? '';

const resolveSelectOptionsByKey = (colKey: string, row: Record<string, any>): Array<any> => {
  const col = props.columns.find((c) => c.key === colKey);
  if (!col) return [];
  return resolveSelectOptions(col, row);
};

// ─── Default Row Factory ───────────────────────────────────────────────────
const createDefaultRow = (): any => {
  if (props.newRowFactory) {
    return props.newRowFactory();
  }
  const row: Record<string, any> = { id: Date.now() + Math.random() };
  for (const col of props.columns) {
    if (col.type === 'switch' || col.type === 'checkbox') {
      row[col.key] = false;
    } else if (col.type === 'number') {
      row[col.key] = 0;
    } else {
      row[col.key] = '';
    }
  }
  return row;
};

// ─── Add Row Action ────────────────────────────────────────────────────────
const isBlankValue = (v: unknown) => v === null || v === undefined || String(v).trim() === '';

/** A `unique` picker with every option taken leaves a new row nothing to choose. */
const uniquePickerFullText = computed(() => {
  for (const col of props.columns) {
    if (!col.unique || col.type !== 'select' || typeof col.rowOptions === 'function') continue;
    const values = (col.options || []).map(extractOptionValue).filter((v) => v !== '');
    if (values.length === 0) continue;
    const used = new Set(
      props.modelValue.map((r) => r?.[col.key]).filter((v) => !isBlankValue(v)).map(String)
    );
    const free = values.filter((v) => !used.has(v)).length;
    const blankRows = props.modelValue.filter((r) => isBlankValue(r?.[col.key])).length;
    if (free === 0) return `All ${props.entityNamePlural.toLowerCase()} are already added.`;
    if (free <= blankRows) return 'Complete the empty row first.';
  }
  return '';
});

const addRowBlockedText = computed(() => props.addRowDisabledText || uniquePickerFullText.value);

const handleAddRow = () => {
  if (addRowBlockedText.value) return;
  const row = createDefaultRow();
  const next = [...props.modelValue, row];
  emit('update:modelValue', next);
  emit('addRow', row);
  markSubtableDirty();
};

// ─── Keyboard Enter Cell Traversal (ERPNext Grid Pattern) ──────────────────
const handleCellEnter = (rowIndex: number, columnKey: string) => {
  if (rowIndex < props.modelValue.length - 1) {
    nextTick(() => {
      const nextInput = document.querySelector(`[data-cell-row="${rowIndex + 1}"][data-cell-key="${columnKey}"]`) as HTMLInputElement;
      nextInput?.focus();
    });
  } else if (props.canAddRow && !addRowBlockedText.value) {
    handleAddRow();
    nextTick(() => {
      const nextInput = document.querySelector(`[data-cell-row="${rowIndex + 1}"][data-cell-key="${columnKey}"]`) as HTMLInputElement;
      nextInput?.focus();
    });
  }
};

// ─── Batch Delete Action ───────────────────────────────────────────────────
const handleBatchDelete = async () => {
  const deletableIndices = selectedIndices.value.filter(
    (i) => i < props.modelValue.length && !isRowSelectionLocked(props.modelValue[i], i)
  );
  if (deletableIndices.length === 0) return;
  const count = deletableIndices.length;
  const ok = await confirmDelete({
    entityType: count === 1 ? 'Table Row' : 'Table Rows',
    entityName: count === 1 ? `Row #${rowMeta.value[deletableIndices[0]].no}` : `${count} selected rows`,
    count
  });
  if (!ok) return;
  const deletedRows = deletableIndices.map(i => props.modelValue[i]);
  const deletedIndices = [...deletableIndices];
  const next = props.modelValue.filter((_, i) => !deletableIndices.includes(i));
  selectedIndices.value = [];
  emit('update:modelValue', next);
  emit('batchDelete', deletedIndices, deletedRows);
  markSubtableDirty();
};

// ─── Expand Row Modal State ────────────────────────────────────────────────
const isExpandModalOpen = ref(false);
const activeRowIndex = ref<number>(-1);
const activeRowData = ref<any>({});

const openExpandModal = (index: number) => {
  if (index < 0 || index >= props.modelValue.length) return;
  emit('expandRow', index, props.modelValue[index]);
  if (!props.useCustomModal) {
    activeRowIndex.value = index;
    // Clone active row data so edits or inspection are focused
    activeRowData.value = { ...props.modelValue[index] };
    isExpandModalOpen.value = true;
  }
};

/** Lets a page open a row's details popup, e.g. from a problem checklist. */
defineExpose({ openRow: openExpandModal });

const handleSaveExpandModal = () => {
  if (activeRowIndex.value >= 0 && activeRowIndex.value < props.modelValue.length) {
    const next = [...props.modelValue];
    next[activeRowIndex.value] = { ...activeRowData.value };
    emit('update:modelValue', next);
  }
  isExpandModalOpen.value = false;
  activeRowIndex.value = -1;
};

const closeExpandModal = () => {
  if (activeRowIndex.value >= 0 && activeRowIndex.value < props.modelValue.length) {
    const next = [...props.modelValue];
    next[activeRowIndex.value] = { ...activeRowData.value };
    emit('update:modelValue', next);
  }
  isExpandModalOpen.value = false;
  activeRowIndex.value = -1;
};

// Sync activeRowData when switching row index
watch(activeRowIndex, (newIdx) => {
  if (newIdx >= 0 && newIdx < props.modelValue.length) {
    activeRowData.value = { ...props.modelValue[newIdx] };
  }
});

const handleModalFieldChange = (key: string, value: any) => {
  if (!activeRowData.value || typeof activeRowData.value !== 'object') return;
  activeRowData.value[key] = value;
};

// Real-time synchronization of modal field edits into modelValue
watch(
  activeRowData,
  (val) => {
    if (activeRowIndex.value >= 0 && activeRowIndex.value < props.modelValue.length) {
      const next = [...props.modelValue];
      next[activeRowIndex.value] = { ...val };
      emit('update:modelValue', next);
    }
  },
  { deep: true }
);

// Modal Row Navigation Controls (Center Arrows: Down and Up)
const canNavigateDown = computed(() => {
  return activeRowIndex.value >= 0 && activeRowIndex.value < props.modelValue.length - 1;
});

const canNavigateUp = computed(() => {
  return activeRowIndex.value > 0;
});

const handleNavigateDown = () => {
  if (!canNavigateDown.value) return;
  // Save current
  const next = [...props.modelValue];
  next[activeRowIndex.value] = { ...activeRowData.value };
  emit('update:modelValue', next);

  activeRowIndex.value += 1;
};

const handleNavigateUp = () => {
  if (!canNavigateUp.value) return;
  // Save current
  const next = [...props.modelValue];
  next[activeRowIndex.value] = { ...activeRowData.value };
  emit('update:modelValue', next);

  activeRowIndex.value -= 1;
};

// Modal Row Actions (Right Group)
const handleModalDuplicateRow = () => {
  if (activeRowIndex.value < 0) return;
  const clone = {
    ...activeRowData.value,
    id: Date.now() + Math.random()
  };
  const next = [...props.modelValue];
  next.splice(activeRowIndex.value + 1, 0, clone);
  emit('update:modelValue', next);
  activeRowIndex.value += 1;
};

const handleModalInsertAbove = () => {
  if (activeRowIndex.value < 0) return;
  const blank = createDefaultRow();
  const next = [...props.modelValue];
  next.splice(activeRowIndex.value, 0, blank);
  emit('update:modelValue', next);
  activeRowIndex.value += 1; // Keep current focused or stay on created
};

const handleModalInsertBelow = () => {
  if (activeRowIndex.value < 0) return;
  const blank = createDefaultRow();
  const next = [...props.modelValue];
  next.splice(activeRowIndex.value + 1, 0, blank);
  emit('update:modelValue', next);
};

const handleModalDeleteRow = async () => {
  if (activeRowIndex.value < 0) return;
  if (isRowSelectionLocked(props.modelValue[activeRowIndex.value], activeRowIndex.value)) return;
  const childCount = childIndicesOf(activeRowIndex.value).length;
  const ok = await confirmDelete({
    entityType: 'Table Row',
    entityName: childCount
      ? `Row #${rowMeta.value[activeRowIndex.value].no} and its ${childCount} ${props.childLabel.toLowerCase()}${childCount === 1 ? '' : 's'}`
      : `Row #${rowMeta.value[activeRowIndex.value].no}`
  });
  if (!ok) return;
  const deletedIndex = activeRowIndex.value;
  const deletedRow = props.modelValue[deletedIndex];
  const next = [...props.modelValue];
  next.splice(deletedIndex, 1 + childIndicesOf(deletedIndex).length);
  emit('update:modelValue', next);
  emit('deleteRow', deletedIndex, deletedRow);

  if (next.length === 0) {
    isExpandModalOpen.value = false;
    activeRowIndex.value = -1;
  } else if (activeRowIndex.value >= next.length) {
    activeRowIndex.value = next.length - 1;
  } else {
    activeRowData.value = { ...next[activeRowIndex.value] };
  }
};

// ─── Multi-Selection Modal ("+ Add Multiple") ──────────────────────────────
const isAddMultipleModalOpen = ref(false);
const catalogSearchQuery = ref('');
const selectedCatalogIds = ref<(string | number)[]>([]);

const filteredCatalog = computed(() => {
  if (!catalogSearchQuery.value.trim()) return props.multiSelectCatalog;
  const q = catalogSearchQuery.value.toLowerCase();
  return props.multiSelectCatalog.filter(item =>
    item.label.toLowerCase().includes(q)
  );
});

const openAddMultipleModal = () => {
  catalogSearchQuery.value = '';
  selectedCatalogIds.value = [];
  isAddMultipleModalOpen.value = true;
};

const closeAddMultipleModal = () => {
  isAddMultipleModalOpen.value = false;
};

const toggleCatalogSelection = (id: string | number) => {
  const pos = selectedCatalogIds.value.indexOf(id);
  if (pos >= 0) {
    selectedCatalogIds.value.splice(pos, 1);
  } else {
    selectedCatalogIds.value.push(id);
  }
};

const setCatalogSelection = (id: string | number, selected: boolean) => {
  const pos = selectedCatalogIds.value.indexOf(id);
  if (selected && pos === -1) {
    selectedCatalogIds.value.push(id);
  } else if (!selected && pos !== -1) {
    selectedCatalogIds.value.splice(pos, 1);
  }
};

const handleConfirmAddMultiple = () => {
  if (selectedCatalogIds.value.length === 0) {
    closeAddMultipleModal();
    return;
  }
  const chosenItems = props.multiSelectCatalog.filter(c => selectedCatalogIds.value.includes(c.id));
  const newRows = chosenItems.map(item => {
    const row = createDefaultRow();
    // Copy item label / id if appropriate
    row.catalog_id = item.id;
    row.name = item.label;
    return row;
  });

  const next = [...props.modelValue, ...newRows];
  emit('update:modelValue', next);
  emit('addMultiple', chosenItems);
  closeAddMultipleModal();
};

const handleCreateNewCatalogItem = () => {
  emit('createCatalogItem');
};

// ─── Export CSV ────────────────────────────────────────────────────────────
const handleExportCsv = () => {
  emit('exportCsv');
  if (props.modelValue.length === 0) return;

  const visibleCols = props.columns.filter(c => c.type !== 'custom');
  const headers = ['No.', ...visibleCols.map(c => `"${c.label.replace(/"/g, '""')}"`)];
  const rows = props.modelValue.map((r, i) => {
    const cells = [
      String(i + 1),
      ...visibleCols.map(c => {
        const val = r[c.key];
        if (val === null || val === undefined) return '""';
        return `"${String(val).replace(/"/g, '""')}"`;
      })
    ];
    return cells.join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${props.entityNamePlural.toLowerCase().replace(/\s+/g, '_')}_export.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

// ─── Import CSV ────────────────────────────────────────────────────────────
const fileInputRef = ref<HTMLInputElement | null>(null);

const triggerImportClick = () => {
  if (fileInputRef.value) {
    fileInputRef.value.value = '';
    fileInputRef.value.click();
  }
};

const handleFileImport = (event: Event) => {
  const input = event.target as HTMLInputElement;
  if (!input.files || input.files.length === 0) return;
  const file = input.files[0];
  const reader = new FileReader();
  reader.onload = (e) => {
    const text = e.target?.result as string;
    if (!text) return;
    parseAndImportCsv(text);
  };
  reader.readAsText(file);
};

const parseAndImportCsv = (text: string) => {
  const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
  if (lines.length < 2) return;

  const headerCells = lines[0].split(',').map(h => h.replace(/^"|"$/g, '').trim());
  const parsedRows: any[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(',').map(c => c.replace(/^"|"$/g, '').trim());
    const row = createDefaultRow();
    props.columns.forEach(col => {
      const idx = headerCells.indexOf(col.label);
      if (idx >= 0 && idx < cells.length) {
        if (col.type === 'switch' || col.type === 'checkbox') {
          row[col.key] = cells[idx].toLowerCase() === 'true' || cells[idx].toLowerCase() === 'yes';
        } else if (col.type === 'number') {
          row[col.key] = Number(cells[idx]) || 0;
        } else {
          row[col.key] = cells[idx];
        }
      }
    });
    parsedRows.push(row);
  }

  const next = [...props.modelValue, ...parsedRows];
  emit('update:modelValue', next);
  emit('importCsv', parsedRows);
};
</script>

<template>
  <div ref="subtableRootRef" class="dynamic-subtable-root" @input.capture="markSubtableDirty" @change.capture="markSubtableDirty">
    <!-- ─── Table Container (Card Box with subtle border) ─── -->
    <div class="table-container-card" :class="{ 'is-tree': isTree }">
      <div class="table-scroll-wrap">
        <table class="dynamic-table">
          <thead>
            <tr class="table-header-row">
              <!-- Lead Checkbox + Sequence Header (Figma 7009:114120) -->
              <th class="th-cell th-lead" @click.stop="toggleSelectAll">
                <div class="lead-th-content">
                  <FormCheckbox
                    v-if="!fixedRows"
                    :model-value="isAllSelected"
                    :indeterminate="selectedIndices.length > 0 && !isAllSelected"
                    size="sm"
                    @click.stop
                    @change="handleSelectAllChange"
                    aria-label="Select all rows"
                  />
                  <span class="lead-th-label">No.</span>
                </div>
              </th>

              <!-- Dynamic Scanning Columns -->
              <template v-for="col in columns" :key="col.key">
                <th
                  v-if="isColumnVisible(col.key)"
                  class="th-cell"
                  :style="{
                    width: col.width,
                    minWidth: col.minWidth || '140px',
                    textAlign: resolveColumnAlign(col)
                  }"
                >
                  <div class="th-inner" :class="`align-${resolveColumnAlign(col)}`">
                    <span>{{ getHeaderDisplayLabel(col) }}</span>
                    <BaseTooltip
                      v-if="isStaticColumnUnit(col)"
                      :text="`Unit: ${formatUnitTag(getHeaderUnit(col))}`"
                      placement="top"
                      theme="dark"
                      :arrow="true"
                    >
                      <span class="th-unit-indicator">
                        <Percent v-if="isPercentUnit(getHeaderUnit(col))" :size="12" aria-label="percent" />
                        <span v-else>{{ formatUnitTag(getHeaderUnit(col)) }}</span>
                      </span>
                    </BaseTooltip>
                    <!-- Info / Help Tooltip Icon (Figma 3345:33314 / 3345:33475) -->
                    <BaseTooltip
                      v-if="col.tooltipTitle || col.tooltipDesc"
                      :text="col.tooltipTitle || col.label"
                      :supporting-text="col.tooltipDesc"
                      placement="top"
                      theme="dark"
                      :arrow="true"
                    >
                      <button
                        type="button"
                        class="th-info-btn"
                        :aria-label="`Help for ${col.label}`"
                      >
                        <Info :size="13" />
                      </button>
                    </BaseTooltip>
                  </div>
                </th>
              </template>

              <!-- Column Layout / Density / Column Hider Header (Figma 6095:96580 & 6095:96606) -->
              <th class="th-cell th-density">
                <div class="columns-menu-anchor" ref="columnsMenuRef">
                  <button
                    type="button"
                    class="btn-density"
                    :class="{ 'btn-density-active': isColumnsMenuOpen }"
                    @click.stop="toggleColumnsMenu"
                    title="Hide / Show Columns"
                    aria-label="Hide or show columns"
                  >
                    <IconColumnSolid :size="16" />
                  </button>
                </div>
              </th>
            </tr>
          </thead>

          <tbody>
            <!-- Empty State: Uniform Compact Icon + Hint -->
            <tr v-if="modelValue.length === 0" class="empty-state-row">
              <td :colspan="visibleColumnsCount + 2" class="empty-cell">
                <div class="empty-state-content">
                  <TableProperties :size="15" class="empty-state-icon" />
                  <span class="empty-text">No rows yet</span>
                </div>
              </td>
            </tr>

            <!-- Populated Rows with Inline Editing -->
            <tr
              v-else
              v-for="(row, idx) in modelValue"
              :key="row.id || idx"
              v-show="!rowMeta[idx]?.hidden"
              class="table-body-row"
              :data-row-index="idx"
              :class="{ 'row-selected': selectedIndices.includes(idx), 'row-child': rowMeta[idx]?.child }"
            >
              <!-- Lead Checkbox + Sequence Cell (Figma 7009:114120) -->
              <td
                class="td-cell td-lead"
                @click.stop="!fixedRows && toggleRowSelection(idx)"
              >
                <!-- Branch lines from a parent to its children, drawn like the sidebar's -->
                <span
                  v-if="rowMeta[idx]?.child"
                  class="tree-line"
                  :class="{ 'is-last': rowMeta[idx].last }"
                  aria-hidden="true"
                ></span>
                <span
                  v-else-if="rowMeta[idx]?.childCount && !collapsedIds.has(row.id)"
                  class="tree-stem"
                  aria-hidden="true"
                ></span>
                <div class="lead-td-content">
                  <BaseTooltip
                    v-if="isRowSelectionLocked(row, idx) && props.rowLockedTitle"
                    :text="props.rowLockedTitle"
                    placement="right"
                    theme="dark"
                    :arrow="true"
                  >
                    <span class="locked-checkbox-wrap" @click.stop>
                      <FormCheckbox
                        :model-value="selectedIndices.includes(idx)"
                        :disabled="true"
                        size="sm"
                        aria-label="Row locked"
                      />
                    </span>
                  </BaseTooltip>
                  <FormCheckbox
                    v-else-if="!fixedRows"
                    :model-value="selectedIndices.includes(idx)"
                    size="sm"
                    @click.stop
                    @change="(val) => handleRowCheckboxChange(idx, Boolean(val))"
                    aria-label="Select row"
                  />
                  <template v-if="isTree">
                    <button
                      v-if="!rowMeta[idx]?.child && rowMeta[idx]?.childCount"
                      type="button"
                      class="tree-toggle"
                      :aria-expanded="!collapsedIds.has(row.id)"
                      :aria-label="`${collapsedIds.has(row.id) ? 'Show' : 'Hide'} ${rowMeta[idx].childCount} sub-rows`"
                      :title="`${rowMeta[idx].childCount} sub-rows`"
                      @click.stop="toggleCollapse(row.id)"
                    >
                      <ChevronRight v-if="collapsedIds.has(row.id)" :size="14" />
                      <ChevronDown v-else :size="14" />
                    </button>
                    <span v-else-if="!rowMeta[idx]?.child" class="tree-toggle-space"></span>
                  </template>
                  <span class="lead-td-num">{{ rowMeta[idx]?.no }}</span>
                </div>
              </td>

              <!-- Attribute Cells with Scoped Slots & QMT 3345:71204 Standard Cell Variants (ERPNext Grid Cell Pattern) -->
              <template v-for="col in columns" :key="col.key">
                <td
                  v-if="isColumnVisible(col.key)"
                  class="td-cell"
                  :class="[
                    `td-col-${col.type || 'text'}`,
                    {
                      'td-editable': !col.type || col.type === 'text' || col.type === 'number' || col.type === 'select' || col.type === 'date' || col.type === 'custom',
                      'td-readonly': col.type === 'readonly',
                      'td-badge-cell': col.type === 'badge',
                      'td-checkbox-cell': col.type === 'checkbox' || col.type === 'switch',
                      'td-tree-info': showsTreeInfo(col, idx)
                    }
                  ]"
                  :style="{ textAlign: resolveColumnAlign(col) }"
                >
                  <slot
                    :name="`cell-${col.key}`"
                    :row="row"
                    :index="idx"
                    :value="row[col.key]"
                  >
                    <slot
                      :name="col.key"
                      :row="row"
                      :index="idx"
                      :value="row[col.key]"
                    >
                      <!-- 1. Text Cell with Optional Supporting Subtitle & Inline Row Feedback (ERPNext Grid Cell) -->
                      <div
                        v-if="!col.type || col.type === 'text'"
                        class="cell-grid-wrap"
                        :class="{
                          'is-cell-error': !!getCellError(row, col),
                          'is-cell-warning': !!getCellWarning(row, col),
                          'is-cell-disabled': isCellDisabled(col, row)
                        }"
                        :title="getCellDisabledTitle(col, row) || getCellError(row, col) || getCellWarning(row, col) || undefined"
                      >
                        <input
                          type="text"
                          v-model="row[col.key]"
                          :disabled="isCellDisabled(col, row)"
                          class="cell-grid-input"
                          :data-cell-row="idx"
                          :data-cell-key="col.key"
                          :placeholder="resolvePlaceholder(col, row) || ''"
                          @keydown.enter="handleCellEnter(idx, col.key)"
                        />
                        <span v-if="getCellError(row, col)" class="cell-inline-feedback cell-inline-feedback--error">
                          {{ getCellError(row, col) }}
                        </span>
                        <span v-else-if="getCellWarning(row, col)" class="cell-inline-feedback cell-inline-feedback--warning">
                          {{ getCellWarning(row, col) }}
                        </span>
                        <span
                          v-else-if="resolveCellSubtitle(col, row) && !showsTreeInfo(col, idx)"
                          class="cell-supporting-text"
                        >
                          {{ resolveCellSubtitle(col, row) }}
                        </span>
                      </div>

                      <!-- 2. Number Cell (Strictly Left-Aligned, QMT Chevron Stepper Matching FormInput 5274:6434) -->
                      <div
                        v-else-if="col.type === 'number'"
                        class="cell-grid-wrap cell-grid-number-wrap"
                        :class="{
                          'is-cell-error': !!getCellError(row, col),
                          'is-cell-warning': !!getCellWarning(row, col),
                          'is-cell-disabled': isCellDisabled(col, row)
                        }"
                        :title="getCellDisabledTitle(col, row) || getCellError(row, col) || getCellWarning(row, col) || undefined"
                      >
                        <div class="cell-number-input-row">
                          <input
                            type="number"
                            v-model.number="row[col.key]"
                            :min="resolveNumericBound(col.min, row)"
                            :max="resolveNumericBound(col.max, row)"
                            :step="resolveNumericBound(col.step, row) ?? 1"
                            :disabled="isCellDisabled(col, row)"
                            class="cell-grid-input cell-grid-number-input"
                            :class="{
                              'with-cell-error': !!getCellError(row, col),
                              'with-cell-unit': !!getRowDisplayUnit(col, row)
                            }"
                            :data-cell-row="idx"
                            :data-cell-key="col.key"
                            :placeholder="resolvePlaceholder(col, row)"
                            @keydown.enter="handleCellEnter(idx, col.key)"
                          />
                          <span
                            v-if="getRowDisplayUnit(col, row)"
                            class="cell-number-unit"
                            :class="{ 'with-cell-error': !!getCellError(row, col) }"
                            :title="`Unit: ${formatUnitTag(getRowDisplayUnit(col, row))}`"
                          >
                            <Percent v-if="isPercentUnit(getRowDisplayUnit(col, row))" :size="13" aria-label="percent" />
                            <template v-else>{{ formatUnitTag(getRowDisplayUnit(col, row)) }}</template>
                          </span>
                          <AlertCircle
                            v-if="getCellError(row, col)"
                            :size="14"
                            class="cell-number-error-icon"
                            aria-hidden="true"
                          />
                          <div class="cell-number-spinner">
                            <button
                              type="button"
                              class="cell-spinner-btn cell-spinner-up"
                              :disabled="isCellDisabled(col, row)"
                              tabindex="-1"
                              aria-label="Increase value"
                              @click.stop="stepCellNumber(row, col, 1)"
                            >
                              <ChevronUp :size="12" stroke-width="2.2" />
                            </button>
                            <button
                              type="button"
                              class="cell-spinner-btn cell-spinner-down"
                              :disabled="isCellDisabled(col, row)"
                              tabindex="-1"
                              aria-label="Decrease value"
                              @click.stop="stepCellNumber(row, col, -1)"
                            >
                              <ChevronDown :size="12" stroke-width="2.2" />
                            </button>
                          </div>
                        </div>
                        <span v-if="getCellError(row, col)" class="cell-inline-feedback cell-inline-feedback--error">
                          {{ getCellError(row, col) }}
                        </span>
                        <span v-else-if="getCellWarning(row, col)" class="cell-inline-feedback cell-inline-feedback--warning">
                          {{ getCellWarning(row, col) }}
                        </span>
                        <span
                          v-else-if="resolveCellSubtitle(col, row) && !showsTreeInfo(col, idx)"
                          class="cell-supporting-text"
                        >
                          {{ resolveCellSubtitle(col, row) }}
                        </span>
                      </div>

                      <!-- 3. FormSelect Dropdown Cell (Unique-Option Filtering & Inline Row Feedback) -->
                      <div
                        v-else-if="col.type === 'select'"
                        class="cell-grid-select-wrap"
                        :class="{
                          'is-cell-error': !!getCellError(row, col),
                          'is-cell-warning': !!getCellWarning(row, col)
                        }"
                        :title="getCellDisabledTitle(col, row) || getCellError(row, col) || getCellWarning(row, col) || undefined"
                      >
                        <FormSelect
                          v-model="row[col.key]"
                          :options="resolveSelectOptions(col, row)"
                          :placeholder="resolvePlaceholder(col, row) || `Select ${col.label}`"
                          :searchable="col.searchable ?? ((resolveSelectOptions(col, row)?.length || 0) > 6)"
                          :disabled="isCellDisabled(col, row)"
                          variant="cell"
                          :teleport="true"
                          class="cell-grid-select"
                          :data-cell-row="idx"
                          :data-cell-key="col.key"
                          :search-placeholder="col.searchPlaceholder"
                          :create-label="col.onCreate ? 'Add' : ''"
                          @create="(text: string) => { col.onCreate?.(row, text); markSubtableDirty(); }"
                          @update:model-value="markSubtableDirty"
                        />
                        <span v-if="getCellError(row, col)" class="cell-inline-feedback cell-inline-feedback--error">
                          {{ getCellError(row, col) }}
                        </span>
                        <span v-else-if="getCellWarning(row, col)" class="cell-inline-feedback cell-inline-feedback--warning">
                          {{ getCellWarning(row, col) }}
                        </span>
                      </div>

                      <!-- 4. Date Cell (ERPNext Grid Cell) -->
                      <div
                        v-else-if="col.type === 'date'"
                        class="cell-grid-wrap"
                        :class="{
                          'is-cell-error': !!getCellError(row, col),
                          'is-cell-warning': !!getCellWarning(row, col)
                        }"
                        :title="getCellDisabledTitle(col, row) || getCellError(row, col) || getCellWarning(row, col) || undefined"
                      >
                        <input
                          type="date"
                          v-model="row[col.key]"
                          :disabled="isCellDisabled(col, row)"
                          class="cell-grid-input cell-grid-date"
                          :data-cell-row="idx"
                          :data-cell-key="col.key"
                          :placeholder="resolvePlaceholder(col, row) || ''"
                          @keydown.enter="handleCellEnter(idx, col.key)"
                        />
                        <span v-if="getCellError(row, col)" class="cell-inline-feedback cell-inline-feedback--error">
                          {{ getCellError(row, col) }}
                        </span>
                        <span v-else-if="getCellWarning(row, col)" class="cell-inline-feedback cell-inline-feedback--warning">
                          {{ getCellWarning(row, col) }}
                        </span>
                      </div>

                      <!-- 5. Boolean Checkbox Cell (Unified QMT Checkbox + Yes / No) -->
                      <div
                        v-else-if="col.type === 'checkbox' || col.type === 'switch'"
                        class="checkbox-cell-wrapper"
                        :class="{
                          'is-centered': resolveColumnAlign(col) === 'center'
                        }"
                        :title="getCellDisabledTitle(col, row)"
                        @click.stop
                      >
                        <FormToggle
                          :model-value="Boolean(row[col.key])"
                          size="sm"
                          :label="row[col.key] ? 'Yes' : 'No'"
                          :aria-label="`${col.label}: ${row[col.key] ? 'Yes' : 'No'}`"
                          :disabled="isCellDisabled(col, row)"
                          @update:model-value="(val) => { row[col.key] = Boolean(val); markSubtableDirty(); }"
                        />
                      </div>

                      <!-- 7. Status Badge Cell (QMT 3345:21147) -->
                      <BaseBadge v-else-if="col.type === 'badge'" size="sm" color="blue">
                        {{ row[col.key] }}
                      </BaseBadge>

                      <!-- 8. Readonly Text / Money Cell (Always Left-Aligned; Auto-Formats Currency Prefix) -->
                      <div v-else-if="col.type === 'readonly'" class="cell-readonly-text">
                        <span class="cell-primary-text">
                          <MoneyValue v-if="splitCurrencyValue(row[col.key])" :value="row[col.key]" />
                          <template v-else>{{ row[col.key] || '—' }}</template>
                        </span>
                        <span v-if="col.subtitleKey && row[col.subtitleKey]" class="cell-supporting-text">
                          {{ row[col.subtitleKey] }}
                        </span>
                      </div>
                    </slot>
                  </slot>
                  <!-- Under a row's name: plain text; on a parent, the sub-row count is the expand link -->
                  <div
                    v-if="showsTreeInfo(col, idx) && (resolveCellSubtitle(col, row) || showsSubLink(col, idx))"
                    class="tree-info"
                    @click.stop
                  >
                    <span
                      v-if="resolveCellSubtitle(col, row)"
                      :class="{ 'tree-info-warning': col.subtitleWarning?.(row) }"
                    >{{ resolveCellSubtitle(col, row) }}</span>
                    <BaseTooltip
                      v-if="col.subtitleWarning?.(row)"
                      :text="col.subtitleWarning(row)"
                      placement="top"
                      theme="dark"
                      :arrow="true"
                    >
                      <button type="button" class="tree-warning-icon" :aria-label="col.subtitleWarning(row)">
                        <Info :size="13" />
                      </button>
                    </BaseTooltip>
                    <span v-if="resolveCellSubtitle(col, row) && showsSubLink(col, idx)" aria-hidden="true">-</span>
                    <button
                      v-if="showsSubLink(col, idx)"
                      type="button"
                      class="tree-link"
                      :aria-expanded="!collapsedIds.has(row.id)"
                      @click="toggleCollapse(row.id)"
                    >
                      {{ rowMeta[idx].childCount }} sub
                    </button>
                  </div>
                </td>
              </template>

              <!-- Expand Row Action Icon (↗) -->
              <td class="td-cell td-expand">
                <BaseTooltip
                  v-if="isTree && childRowFactory && !rowMeta[idx]?.child"
                  :text="`Add ${childLabel.toLowerCase()}`"
                  placement="top"
                  theme="dark"
                  :arrow="true"
                >
                  <button
                    type="button"
                    class="btn-expand-row"
                    :aria-label="`Add ${childLabel.toLowerCase()}`"
                    @click="handleAddChild(idx)"
                  >
                    <Plus :size="14" />
                  </button>
                </BaseTooltip>
                <span v-else-if="isTree && childRowFactory" class="tree-action-space"></span>
                <button
                  v-if="canExpand"
                  type="button"
                  class="btn-expand-row"
                  @click="openExpandModal(idx)"
                  title="Expand Row Details"
                >
                  <Maximize2 :size="13" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ─── Action Strip Directly Below Table ─── -->
    <div v-if="!fixedRows && canAddRow || canAddMultiple || canExport || canImport" class="table-bottom-bar">
      <!-- Left Group: + Add Row & + Add Multiple -->
      <div class="bottom-bar-left">
        <BaseButton
          v-if="!fixedRows && canAddRow"
          variant="secondary-gray"
          size="md"
          :disabled="Boolean(addRowBlockedText)"
          @click="handleAddRow"
        >
          <template #icon-left>
            <Plus :size="14" class="icon-bold" />
          </template>
          Add Row
        </BaseButton>

        <BaseButton
          v-if="canAddMultiple"
          variant="secondary-gray"
          size="md"
          @click="openAddMultipleModal"
        >
          <template #icon-left>
            <Plus :size="14" class="icon-bold" />
          </template>
          Add Multiple
        </BaseButton>
        <span v-if="!fixedRows && canAddRow && addRowBlockedText" class="add-row-note">{{ addRowBlockedText }}</span>
      </div>

      <!-- Right Group: Export & Import in CSV format (Dynamically shown only when enabled) -->
      <div v-if="canExport || canImport" class="bottom-bar-right">
        <BaseButton
          v-if="canExport"
          variant="secondary-gray"
          size="md"
          title="Export data in CSV format"
          @click="handleExportCsv"
        >
          <template #icon-left>
            <FileDown :size="14" class="icon-bold" />
          </template>
          Export
        </BaseButton>

        <BaseButton
          v-if="canImport"
          variant="secondary-gray"
          size="md"
          title="Import data in CSV format"
          @click="triggerImportClick"
        >
          <template #icon-left>
            <FileUp :size="14" class="icon-bold" />
          </template>
          Import
        </BaseButton>

        <!-- Hidden CSV File Input -->
        <input
          ref="fileInputRef"
          type="file"
          accept=".csv,text/csv"
          class="hidden"
          style="display: none;"
          @change="handleFileImport"
        />
      </div>
    </div>

    <!-- ─── Floating Bulk Action Bar (when 1+ rows selected) ─── -->
    <TableFloatingBar
      :show="selectedIndices.length > 0"
      :selected-count="selectedIndices.length"
      :total-count="modelValue.length"
      :show-duplicate="false"
      :show-edit="false"
      :show-change-status="false"
      @selectAll="handleSelectAllTotal"
      @delete="handleBatchDelete"
      @close="selectedIndices = []"
    >
      <template #extra-actions>
        <slot name="bulk-actions" :selected-indices="selectedIndices" :selected-rows="selectedIndices.map(i => modelValue[i])"></slot>
      </template>
    </TableFloatingBar>

    <!-- ─── Expand Row Detail Modal (Authoritative Figma Spec 6095:96369 & 6095:96370) ─── -->
    <DynamicTableModal
      :show="isExpandModalOpen"
      :title="`Create ${entityName}`"
      :row-index="activeRowIndex"
      :total-rows="modelValue.length"
      :can-delete="canDelete && !fixedRows && activeRowIndex >= 0 && !isRowSelectionLocked(modelValue[activeRowIndex], activeRowIndex)"
      :can-navigate-down="canNavigateDown"
      :can-navigate-up="canNavigateUp"
      :can-duplicate="canDuplicate && !fixedRows && !isTree && !addRowBlockedText"
      :can-insert-above="canAddRow && !isTree && !addRowBlockedText"
      :can-insert-below="canAddRow && !isTree && !addRowBlockedText"
      @delete="handleModalDeleteRow"
      @navigateDown="handleNavigateDown"
      @navigateUp="handleNavigateUp"
      @duplicate="handleModalDuplicateRow"
      @insertAbove="handleModalInsertAbove"
      @insertBelow="handleModalInsertBelow"
      @close="closeExpandModal"
    >
      <slot
        name="expand-modal"
        :row="activeRowData"
        :index="activeRowIndex"
        :on-change="handleModalFieldChange"
        :get-row-options="(key: string) => resolveSelectOptionsByKey(key, activeRowData)"
      >
        <!-- Default Grid of Inputs if no custom slot provided -->
        <div class="default-modal-grid">
          <div
            v-for="col in columns"
            :key="col.key"
            class="modal-field-wrap"
            :class="{ 'modal-field-wrap--checkbox': col.type === 'switch' || col.type === 'checkbox' }"
          >
            <label
              v-if="col.type !== 'switch' && col.type !== 'checkbox'"
              class="modal-field-label"
            >{{ col.modalLabel || col.label }}</label>
            <!-- Render custom slot if provided for this column in modal -->
            <slot
              v-if="col.type === 'custom'"
              :name="`modal-${col.key}`"
              :row="activeRowData"
              :index="activeRowIndex"
            >
              <slot
                :name="col.key"
                :row="activeRowData"
                :index="activeRowIndex"
              />
            </slot>
            <div v-else-if="col.type === 'readonly'" class="modal-readonly-block">
              {{ activeRowData[col.key] || '—' }}
            </div>
            <FormSelect
              v-else-if="col.type === 'select'"
              v-model="activeRowData[col.key]"
              :options="resolveSelectOptions(col, activeRowData)"
              :placeholder="resolvePlaceholder(col, activeRowData) || `Select ${col.label}`"
              :searchable="col.searchable ?? ((resolveSelectOptions(col, activeRowData)?.length || 0) > 6)"
              :disabled="isCellDisabled(col, activeRowData)"
              :error="getCellError(activeRowData, col)"
              :search-placeholder="col.searchPlaceholder"
              :create-label="col.onCreate ? 'Add' : ''"
              :teleport="true"
              @create="(text: string) => activeRowData && col.onCreate?.(activeRowData, text)"
            />
            <!-- Expanded row modal boolean rule: ALWAYS FormCheckbox with concise Title + Description -->
            <div v-else-if="col.type === 'switch' || col.type === 'checkbox'" class="modal-checkbox-field">
              <FormCheckbox
                v-model="activeRowData[col.key]"
                :label="col.modalLabel || col.label"
                :description="col.modalDescription || `Enable ${col.label.toLowerCase()} for this row.`"
                :disabled="isCellDisabled(col, activeRowData)"
              />
            </div>
            <FormInput
              v-else-if="col.type === 'date'"
              v-model="activeRowData[col.key]"
              type="date"
            />
            <FormInput
              v-else-if="col.type === 'number'"
              v-model.number="activeRowData[col.key]"
              type="number"
              :min="resolveNumericBound(col.min, activeRowData)"
              :max="resolveNumericBound(col.max, activeRowData)"
              :step="resolveNumericBound(col.step, activeRowData) ?? 1"
              :disabled="isCellDisabled(col, activeRowData)"
              :error="getCellError(activeRowData, col)"
            />
            <FormInput
              v-else
              v-model="activeRowData[col.key]"
              type="text"
              :disabled="isCellDisabled(col, activeRowData)"
              :error="getCellError(activeRowData, col)"
            />
          </div>
        </div>
      </slot>
    </DynamicTableModal>

    <!-- ─── Column Hide / Show Popover Menu (Teleported to avoid clipping & section scrollbars) ─── -->
    <Teleport to="body">
      <div
        v-if="isColumnsMenuOpen"
        ref="columnsDropdownRef"
        class="columns-dropdown-popover columns-dropdown-teleported"
        :style="columnsDropdownStyle"
        @click.stop
      >
        <div class="columns-dropdown-header">
          <span class="columns-dropdown-title">Display Columns</span>
        </div>
        <div class="columns-checklist">
          <div
            v-for="col in columns"
            :key="col.key"
            class="column-check-row"
          >
            <FormCheckbox
              :model-value="isColumnVisible(col.key)"
              :label="col.label"
              size="sm"
              @change="(val) => setColumnVisibility(col.key, Boolean(val))"
            />
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ─── Multi-Selection Modal ("+ Add Multiple") ─── -->
    <Teleport to="body">
      <Transition name="modal-fade">
        <div v-if="isAddMultipleModalOpen" class="modal-backdrop" @click="closeAddMultipleModal">
          <div class="add-multiple-modal-box" @click.stop>
            <div class="expand-modal-header">
              <h3 class="modal-title">Select {{ entityNamePlural }}</h3>
              <button
                type="button"
                class="btn-modal-close"
                @click="closeAddMultipleModal"
                aria-label="Close"
              >
                <X :size="16" />
              </button>
            </div>

            <div class="add-multiple-modal-body">
              <!-- Search Input -->
              <div class="search-input-wrap">
                <Search :size="15" class="search-icon" />
                <input
                  type="text"
                  v-model="catalogSearchQuery"
                  class="catalog-search-input"
                  :placeholder="`Search ${entityNamePlural.toLowerCase()}...`"
                />
              </div>

              <!-- Scrollable Checklist -->
              <div class="catalog-checklist-container">
                <div
                  v-for="item in filteredCatalog"
                  :key="item.id"
                  class="catalog-checklist-item"
                  :class="{ 'item-active': selectedCatalogIds.includes(item.id) }"
                  @click="toggleCatalogSelection(item.id)"
                >
                  <FormCheckbox
                    :model-value="selectedCatalogIds.includes(item.id)"
                    :label="item.label"
                    size="sm"
                    @click.stop
                    @change="(val) => setCatalogSelection(item.id, Boolean(val))"
                  />
                </div>

                <div v-if="filteredCatalog.length === 0" class="catalog-empty">
                  No matching {{ entityNamePlural.toLowerCase() }} found
                </div>
              </div>

              <!-- Persistent Bottom Action: + Create a new [Entity] -->
              <button
                type="button"
                class="btn-create-catalog-shortcut"
                @click="handleCreateNewCatalogItem"
              >
                <Plus :size="14" />
                <span>Create a new {{ entityName }}</span>
              </button>
            </div>

            <div class="add-multiple-modal-footer">
              <BaseButton
                type="button"
                variant="secondary-gray"
                size="md"
                @click="closeAddMultipleModal"
              >
                Close
              </BaseButton>
              <BaseButton
                type="button"
                variant="primary"
                size="md"
                :disabled="selectedCatalogIds.length === 0"
                @click="handleConfirmAddMultiple"
              >
                Save
              </BaseButton>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.dynamic-subtable-root {
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-md, 12px);
  width: 100%;
}

/* ─── Table Container Box ─────────────────────────────────────────────────── */
.table-container-card {
  width: 100%;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-xl, 12px);
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(10, 13, 18, 0.04);
}

.table-scroll-wrap {
  width: 100%;
  overflow-x: auto;
}

.dynamic-table {
  width: 100%;
  /* Separate, not collapsed: positioned cells with a background paint over collapsed borders */
  border-collapse: separate;
  border-spacing: 0;
  text-align: left;
  font-family: inherit;
  font-size: var(--qmt-font-size-sm, 13px);
}

/* ─── Header Styling ──────────────────────────────────────────────────────── */
.table-header-row {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.table-header-row > th,
.table-body-row > td {
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.table-body-row:last-child > td {
  border-bottom: none;
}

.th-cell {
  padding: var(--qmt-table-head-compact-padding-y, 9px) 14px;
  height: 38px;
  box-sizing: border-box;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: var(--qmt-font-weight-semibold, 600);
  line-height: var(--qmt-line-height-xs, 16px);
  letter-spacing: 0;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  user-select: none;
  border-right: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
}

.is-cell-disabled {
  background-color: var(--alias-color-background-primary, #fafafa);
  cursor: not-allowed;
}

.is-cell-disabled .cell-grid-input:disabled {
  color: var(--alias-color-text-tertiary, #737373);
  cursor: not-allowed;
  opacity: 0.85;
}

.th-cell:last-child {
  border-right: none;
}

/* ─── Lead Column (Checkbox + Sequence No.) — Figma Frame 7009:114120 ──────── */
.dynamic-table th.th-lead,
.dynamic-table td.td-lead {
  position: sticky;
  left: 0;
  width: 68px;
  min-width: 68px;
  max-width: 68px;
  padding: 0 11px !important;
  vertical-align: middle;
  box-sizing: border-box;
  border-right: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  user-select: none;
  cursor: pointer;
}

.dynamic-table th.th-lead {
  height: 36px;
  z-index: 10;
  background-color: var(--alias-color-background-primary, #fafafa);
}

.dynamic-table td.td-lead {
  height: 44px;
  z-index: 8;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.lead-th-content,
.lead-td-content {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 100%;
  width: 100%;
  box-sizing: border-box;
}

.lead-th-content :deep(.qmt-checkbox-wrapper),
.lead-td-content :deep(.qmt-checkbox-wrapper) {
  padding: 0 !important;
  margin: 0 !important;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.lead-th-content :deep(.qmt-checkbox-box),
.lead-td-content :deep(.qmt-checkbox-box) {
  width: 16px !important;
  height: 16px !important;
  border-radius: 4px !important;
  margin: 0 !important;
}

.lead-th-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  line-height: var(--qmt-line-height-xs, 16px);
  min-width: 18px;
  display: inline-block;
  user-select: none;
}

.is-tree .dynamic-table th.th-lead,
.is-tree .dynamic-table td.td-lead {
  width: 104px;
  min-width: 104px;
  max-width: 104px;
}

.tree-toggle,
.tree-toggle-space {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.is-tree .td-expand {
  white-space: nowrap;
  width: 76px;
}

.tree-action-space {
  display: inline-block;
  width: 24px;
}

.tree-info {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 14px 6px;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  cursor: default;
}

.tree-info-warning {
  color: var(--alias-color-text-warning, #e17100);
}

.tree-warning-icon {
  display: inline-flex;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--alias-color-text-warning, #e17100);
  cursor: help;
}

.tree-link {
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  color: var(--alias-color-brand-default, #0b529c);
  text-decoration: underline;
  cursor: pointer;
}

.td-tree-info .cell-grid-wrap,
.td-tree-info .cell-grid-input {
  height: auto;
  min-height: 32px;
}

.tree-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
}

/* Trunk sits under the parent's checkbox centre (11px cell padding + half of 16px). */
.tree-line,
.tree-stem {
  position: absolute;
  left: 19px;
  pointer-events: none;
}

.tree-stem {
  top: calc(50% + 10px);
  bottom: -1px;
  border-left: 1px solid var(--alias-color-border-primary, #d4d4d4);
}

.tree-line {
  top: -1px;
  height: calc(50% + 1.5px);
  width: 15px;
  box-sizing: border-box;
  border-left: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-bottom: 1px solid var(--alias-color-border-primary, #d4d4d4);
}

.tree-line.is-last {
  border-bottom-left-radius: 9px;
}

.row-child:has(.tree-line:not(.is-last)) > td.td-lead::after {
  content: '';
  position: absolute;
  left: 19px;
  top: 50%;
  bottom: -1px;
  border-left: 1px solid var(--alias-color-border-primary, #d4d4d4);
  pointer-events: none;
}

.row-child .lead-td-content {
  padding-left: 26px;
}

.lead-td-num {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 400;
  line-height: var(--qmt-line-height-sm, 18px);
  font-variant-numeric: tabular-nums;
  min-width: 18px;
  display: inline-block;
  user-select: none;
}

.th-check {
  width: 44px;
  text-align: center;
  padding: 10px 8px;
  vertical-align: middle;
}

.th-check :deep(.qmt-checkbox-wrapper),
.td-check :deep(.qmt-checkbox-wrapper) {
  margin: 0 auto;
  display: inline-flex;
  vertical-align: middle;
}

.th-no {
  width: 52px;
  color: var(--alias-color-text-tertiary, #737373);
  font-weight: 500;
}

.th-density {
  position: sticky;
  right: 0;
  z-index: 10;
  width: 48px;
  text-align: center;
  padding-right: 14px;
  background-color: var(--alias-color-background-primary, #fafafa);
}

.th-density:focus-within {
  z-index: 25;
}

.th-inner {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.th-inner.align-center {
  justify-content: center;
  width: 100%;
}

.th-inner.align-right {
  justify-content: flex-end;
  width: 100%;
}

.th-info-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  padding: 0;
  cursor: pointer;
  color: var(--alias-color-icon-tertiary, #737373);
  transition: color 0.15s ease;
}

.th-info-btn:hover {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.btn-density {
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 4px;
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  transition: all 0.15s ease;
}

.btn-density:hover,
.btn-density-active {
  color: var(--alias-color-text-brand-primary, #0b529c) !important;
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
}

/* ─── Column Hider Popover Menu (Figma 6095:96580) ────────────────────────── */
.columns-menu-anchor {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.columns-dropdown-popover {
  width: 220px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-lg, 8px);
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.05);
  padding: 8px 0;
  display: flex;
  flex-direction: column;
}

.columns-dropdown-teleported {
  position: fixed;
  z-index: 99999;
}

.columns-dropdown-header {
  padding: 6px 12px 8px 12px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.columns-dropdown-title {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  text-transform: uppercase;
  letter-spacing: 0;
}

.columns-checklist {
  display: flex;
  flex-direction: column;
  max-height: 220px;
  overflow-y: auto;
  padding: 4px 0;
}

.column-check-row {
  display: flex;
  align-items: center;
  padding: 4px 12px;
  cursor: pointer;
  transition: background-color 0.1s ease;
  user-select: none;
}

.column-check-row:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.column-check-row :deep(.qmt-checkbox-wrapper) {
  width: 100%;
  margin: 0;
  padding: 2px 0;
  align-items: center;
}

.column-check-row :deep(.qmt-checkbox-label) {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 400;
}

/* ─── Body Rows Styling ───────────────────────────────────────────────────── */
.table-body-row {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  transition: background-color 0.12s ease;
}

.table-body-row:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.table-body-row.row-selected,
.table-body-row.row-selected > .td-cell {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.td-cell {
  padding: 0;
  color: var(--alias-color-text-secondary, #404040);
  vertical-align: middle;
  border-right: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  height: 42px;
  position: relative;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  transition: background-color 0.12s ease;
}

.td-cell:last-child {
  border-right: none;
}

.td-check {
  width: 44px;
  text-align: center;
  padding: 0 8px;
  vertical-align: middle;
}

.td-no {
  width: 52px;
  padding: 0 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
  vertical-align: middle;
}

.td-expand {
  position: sticky;
  right: 0;
  z-index: 8;
  width: 48px;
  text-align: center;
  padding: 0 14px;
  vertical-align: middle;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.table-body-row:hover > td.td-lead,
.table-body-row:hover > td.td-expand {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.table-body-row.row-selected > td.td-lead,
.table-body-row.row-selected > td.td-expand {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.td-readonly,
.td-badge-cell,
.td-switch-cell {
  padding: 8px 14px;
}

/* ─── ERPNext Grid Cell Pattern: The Cell ITSELF is the Input ────────────── */
.td-editable {
  padding: 0;
  cursor: text;
}

.td-editable:hover:not(:focus-within) {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.td-editable:focus-within {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  box-shadow: inset 0 0 0 2px var(--alias-color-brand-default, #0b529c);
  z-index: 5;
}

.cell-grid-wrap {
  width: 100%;
  height: 100%;
  min-height: 42px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  position: relative;
}

.cell-grid-input,
.cell-inline-input {
  width: 100%;
  height: 100%;
  min-height: 42px;
  padding: 8px 14px;
  border: none;
  outline: none;
  background: transparent;
  font-size: var(--qmt-font-size-sm, 13px);
  font-family: inherit;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 20px;
  box-sizing: border-box;
}

.cell-grid-input::placeholder,
.cell-inline-input::placeholder {
  color: var(--alias-color-text-disabled, #a1a1a1);
}

.cell-grid-number-wrap {
  flex-direction: column;
  align-items: stretch;
}

.cell-grid-wrap.is-cell-error,
.cell-grid-select-wrap.is-cell-error {
  background-color: var(--alias-color-background-error-surface, #fef2f2);
  box-shadow: inset 0 0 0 1.5px var(--qmt-input-border-error, #ffa2a2);
}

.cell-grid-wrap.is-cell-warning,
.cell-grid-select-wrap.is-cell-warning {
  background-color: var(--alias-color-background-warning-surface, #fffbeb);
  box-shadow: inset 0 0 0 1px var(--alias-color-border-warning-subtle, #fde68a);
}

.cell-number-input-row {
  position: relative;
  width: 100%;
  min-height: 42px;
  display: flex;
  align-items: center;
}

.cell-inline-feedback {
  display: block;
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 1.3;
  font-weight: 500;
  padding: 0 12px 5px 12px;
  white-space: normal;
}

.cell-inline-feedback--error {
  color: var(--qmt-input-hint-error, #c10007);
}

.cell-inline-feedback--warning {
  color: var(--qmt-badge-warning-fg, #bb4d00);
}

.th-unit-indicator {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 1;
  flex-shrink: 0;
}

.cell-grid-number-input {
  text-align: left;
  padding-right: 30px;
  font-variant-numeric: tabular-nums;
  appearance: textfield;
  -moz-appearance: textfield;
}

.cell-grid-number-input.with-cell-unit {
  padding-right: 68px;
}

.cell-grid-number-input.with-cell-error {
  padding-right: 48px;
}

.cell-grid-number-input.with-cell-unit.with-cell-error {
  padding-right: 86px;
}

.cell-number-unit {
  position: absolute;
  right: 28px;
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  pointer-events: none;
  user-select: none;
  white-space: nowrap;
}

.cell-number-unit.with-cell-error {
  right: 46px;
}

.cell-grid-number-input::-webkit-outer-spin-button,
.cell-grid-number-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.cell-number-error-icon {
  position: absolute;
  right: 28px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--qmt-input-error-icon, #e7000b);
  pointer-events: none;
  flex-shrink: 0;
}

.cell-number-spinner {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  width: 16px;
  height: 26px;
  display: flex;
  flex-direction: column;
  background: transparent;
  gap: 0;
}

.cell-spinner-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  cursor: pointer;
  color: var(--qmt-input-icon, #737373);
  padding: 0;
  line-height: 1;
  border-radius: 2px;
  transition: background-color 0.1s ease, color 0.1s ease;
}

.cell-spinner-btn:hover:not(:disabled) {
  background-color: var(--qmt-input-option-bg-active, #f5f5f5);
  color: var(--qmt-input-fg, #404040);
}

.cell-spinner-btn:active:not(:disabled) {
  background-color: var(--qmt-input-popover-border, #e5e5e5);
}

.cell-spinner-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.cell-grid-date,
.cell-inline-input[type="date"] {
  color: var(--alias-color-text-secondary, #404040);
}

.cell-grid-select-wrap {
  width: 100%;
  height: 100%;
  min-height: 42px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  position: relative;
}

.cell-grid-select {
  width: 100%;
  height: 100%;
}

.cell-supporting-text {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  padding: 0 14px 4px 14px;
}

.cell-readonly-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

.cell-badge-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border-radius: 9999px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

/* ─── Boolean Checkbox Cell (Unified QMT Checkbox + Yes / No) ──────────────── */
.td-checkbox-cell {
  padding: 0 14px !important;
}

.checkbox-cell-wrapper {
  display: flex;
  align-items: center;
  white-space: nowrap;
  height: 100%;
}

.checkbox-cell-wrapper.is-centered {
  justify-content: center;
}

.checkbox-cell-wrapper.is-right {
  justify-content: flex-end;
}

/* ─── Expand Icon Button ──────────────────────────────────────────────────── */
.btn-expand-row {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  border-radius: var(--alias-radius-md, 6px);
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-expand-row:hover {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

/* ─── Empty State ─────────────────────────────────────────────────────────── */
.empty-state-row td {
  padding: 14px 16px;
  height: auto;
  text-align: center;
  border-bottom: none;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.empty-state-content {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px;
}

.empty-state-icon {
  color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.empty-text {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
  font-weight: 400;
}

/* ─── Bottom Action Strip (Always Below Table) ────────────────────────────── */
.table-bottom-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.add-row-note {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.bottom-bar-left,
.bottom-bar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.qmt-pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 16px;
  border-radius: 100px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(10, 13, 18, 0.04);
  transition: all 0.15s ease;
}

.qmt-pill-btn:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
  color: var(--alias-color-text-secondary, #404040);
}

/* ─── Expand Row & Multi-Select Modal Backdrop (Common Top Anchor) ────────── */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background-color: rgba(10, 13, 18, 0.4);
  backdrop-filter: blur(2px);
  z-index: 1000;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: var(--qmt-modal-top-offset, clamp(48px, 7vh, 72px)) 24px var(--qmt-modal-bottom-offset, 40px);
}

.expand-modal-box {
  width: 100%;
  max-width: 820px;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: var(--alias-radius-2xl, 16px);
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.expand-modal-header {
  padding: 20px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.modal-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.row-tag {
  color: var(--alias-color-text-tertiary, #737373);
  font-weight: 400;
  font-size: var(--qmt-font-size-md, 14px);
  margin-left: 4px;
}

.btn-modal-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: var(--alias-radius-lg, 8px);
  border: none;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-modal-close:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.expand-modal-body {
  padding: 24px;
  overflow-y: auto;
  flex: 1;
}

.default-modal-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px;
}

.modal-field-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.modal-field-wrap--checkbox {
  grid-column: 1 / -1;
  padding-top: 4px;
}

.modal-checkbox-field {
  display: flex;
  align-items: flex-start;
}

.modal-field-label {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.modal-input,
.modal-select {
  height: 38px;
  padding: 0 12px;
  border: 1px solid var(--alias-color-border-subtle, #d4d4d4);
  border-radius: 10px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  outline: none;
  box-shadow: 0px 1px 2px 0px rgba(10, 13, 18, 0.05);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.modal-input:focus,
.modal-select:focus {
  border-color: var(--alias-color-brand-default, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.1);
}

.modal-readonly-block {
  min-height: 38px;
  display: flex;
  align-items: center;
  padding: 0 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #d4d4d4);
  border-radius: 10px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

/* Modal Row Navigation Controls */
.modal-nav-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background-color: var(--alias-color-background-hover, #f5f5f5);
  padding: 2px 6px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.modal-nav-counter {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  padding: 0 4px;
  user-select: none;
}

.btn-modal-nav {
  width: 26px;
  height: 26px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: var(--alias-color-text-secondary, #404040);
  border-radius: 4px;
  cursor: pointer;
  outline: none !important;
  box-shadow: none !important;
  transition: all 0.15s ease;
}

.btn-modal-nav:hover:not(:disabled) {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.btn-modal-nav:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

/* ─── Modal Footer (Left Delete, Center Nav, Right Actions) ───────────────── */
.expand-modal-footer {
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  align-items: center;
  justify-content: space-between;
  background-color: var(--alias-color-background-primary, #fafafa);
  gap: 12px;
}

.footer-left {
  display: flex;
  align-items: center;
}

.btn-modal-delete {
  height: 38px;
  padding: 0 20px;
  border-radius: 100px;
  border: none;
  background-color: var(--alias-color-error-default, #e7000b);
  color: #ffffff;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.btn-modal-delete:hover {
  background-color: var(--alias-color-background-error-hover, #c10007);
}

.footer-center {
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-nav-arrow {
  width: 38px;
  height: 38px;
  border-radius: var(--alias-radius-md, 8px);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-nav-arrow:hover:not(:disabled) {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
  color: var(--alias-color-text-secondary, #404040);
}

.btn-nav-arrow:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.footer-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-modal-action {
  height: 38px;
  padding: 0 14px;
  border-radius: var(--alias-radius-md, 8px);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-modal-action:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
  color: var(--alias-color-text-secondary, #404040);
}

/* ─── Add Multiple Modal Box ──────────────────────────────────────────────── */
.add-multiple-modal-box {
  width: 100%;
  max-width: 520px;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: var(--alias-radius-2xl, 16px);
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.add-multiple-modal-body {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}

.search-input-wrap {
  position: relative;
  width: 100%;
}

.search-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--alias-color-icon-tertiary, #737373);
  pointer-events: none;
}

.catalog-search-input {
  width: 100%;
  height: 38px;
  padding: 0 12px 0 36px;
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-md, 8px);
  font-size: var(--qmt-font-size-sm, 13px);
  outline: none;
}

.catalog-search-input:focus {
  border-color: var(--alias-color-brand-default, #0b529c);
  box-shadow: 0 0 0 3px rgba(11, 82, 156, 0.1);
}

.catalog-checklist-container {
  max-height: 260px;
  overflow-y: auto;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-md, 8px);
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.catalog-checklist-item {
  display: flex;
  align-items: center;
  padding: 6px 10px;
  border-radius: var(--alias-radius-sm, 6px);
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.catalog-checklist-item:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.catalog-checklist-item.item-active {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.catalog-checklist-item :deep(.qmt-checkbox-wrapper) {
  width: 100%;
  margin: 0;
  padding: 0;
  align-items: center;
}

.catalog-checklist-item :deep(.qmt-checkbox-label) {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.catalog-empty {
  padding: 24px;
  text-align: center;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.btn-create-catalog-shortcut {
  background: transparent;
  border: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  padding: 4px 0;
  align-self: flex-start;
}

.btn-create-catalog-shortcut:hover {
  text-decoration: underline;
}

.add-multiple-modal-footer {
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

.btn-confirm-add {
  background-color: var(--alias-color-brand-default, #0b529c);
  border-color: var(--alias-color-brand-default, #0b529c);
  color: #ffffff;
}

.btn-confirm-add:hover:not(:disabled) {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
  color: #ffffff;
}

.btn-confirm-add:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

@media (max-width: 768px) {
  .table-bottom-bar {
    flex-wrap: wrap;
    gap: 8px;
  }

  .bottom-bar-left,
  .bottom-bar-right {
    flex-wrap: wrap;
    gap: 8px;
  }

  .modal-backdrop {
    align-items: flex-end;
    padding: 44px 0 0 0;
  }

  .expand-modal-box,
  .add-multiple-modal-box {
    max-width: 100%;
    width: 100%;
    height: calc(100dvh - 44px);
    max-height: calc(100dvh - 44px);
    border-radius: 16px 16px 0 0;
  }

  .expand-modal-header {
    padding: 16px;
  }

  .expand-modal-body {
    padding: 16px;
  }

  .add-multiple-modal-footer {
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px));
  }
}
</style>
