<!--
  Authoritative QMT FormEntitySelect Component (Figma 5431:2 Tree Select — Entity Standard)
  =========================================================================================
  MANDATORY RULES Across Haleta ERP:
  1. Uses the QMT Tree Select design system (Business Group -> Organization -> Branch -> Branch Shop -> Outlet hierarchy with indent guides,
     expand/collapse chevrons, Building2/Layers/GitBranch/Store/Monitor icons from Common/Company Setup, exact type pills,
     single-select Check and multi-select cascading checkboxes + indeterminate '-' + Apply/Cancel/Clear footer).
  2. Slot-1 Placement Law: Whenever a form includes an Entity selection field, `<FormEntitySelect>` MUST be
     the FIRST selection field on the form (Slot 1).
  3. Permission Enforcement Law (`useEntityPermission()`):
     - `'all'` (Full Access): All entities, branches, and outlets are selectable (`single` or `multiple`).
     - `'scoped'` (Scoped Branch Permission or `allowedEntities` prop): Unauthorized nodes render `disabled: true`
       inside the hierarchy tree; per Figma Tree Select rules, disabled nodes and their subtrees cannot be toggled,
       and selecting a parent with a disabled child selects only its permitted selectable children.
     - `'locked'` (`!canSelectEntity`): `<FormEntitySelect>` automatically locks to the user's assigned entity
       (when blank) and renders DISABLED.
-->
<script setup lang="ts">
import type { Component } from 'vue';
import { computed, watch } from 'vue';
import FormTreeSelect, { type TreeSelectLabels } from './FormTreeSelect.vue';
import {
  getDefaultCompanyEntityTree,
  optionsToEntityTree,
  type FlatEntityLikeOption,
  type TreeNode,
  type TreeSelectionDetails,
  type TreeTypeMeta
} from './treeSelectModel';
import {
  useEntityPermission,
  type EntityPermissionMode
} from '../../../composables/useEntityPermission';

interface Props {
  modelValue?: any;
  expanded?: Array<string | number>;
  data?: TreeNode[];
  options?: Array<FlatEntityLikeOption | string>;
  selectionMode?: 'single' | 'multiple';
  /** Convenience boolean alias (`<FormEntitySelect multiple />`) for multi-entity/branch selection. */
  multiple?: boolean;
  presentation?: 'dropdown' | 'popover' | 'panel';
  cascade?: boolean;
  confirm?: boolean;
  valueDisplay?: 'chips' | 'summary';
  maxChips?: number;
  defaultExpanded?: 'roots' | 'all' | 'none' | Array<string | number>;
  types?: Record<string, TreeTypeMeta>;
  showTypeBadges?: boolean;
  showCounts?: boolean;
  label?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  defaultQuery?: string;
  filter?: (node: TreeNode, query: string) => boolean;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  /** Explicit override for entity-selection permission; defaults to `useEntityPermission().canSelectEntity`. */
  canSelectEntity?: boolean;
  /** Optional explicit permission mode (`'all' | 'scoped' | 'locked'`). */
  permissionMode?: EntityPermissionMode;
  /** Optional list of permitted entity/branch IDs or labels (unlisted nodes become `disabled: true` in the tree). */
  allowedEntities?: Array<string | number>;
  /** Set true on filter bars or counterparty/target selectors where entity permission should not lock browsing. */
  ignorePermissionLock?: boolean;
  clearable?: boolean;
  clearValue?: string | number | null;
  searchable?: boolean;
  loading?: boolean;
  loadError?: string;
  virtualize?: boolean | number;
  staticOpen?: boolean;
  leadingIcon?: Component;
  ariaLabel?: string;
  error?: string;
  hint?: string;
  helperText?: string;
  size?: 'sm' | 'md' | 'lg';
  id?: string;
  name?: string;
  teleport?: boolean;
  variant?: 'default' | 'cell';
  labels?: Partial<TreeSelectLabels>;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  expanded: undefined,
  data: undefined,
  options: undefined,
  selectionMode: undefined,
  multiple: false,
  presentation: 'dropdown',
  cascade: true,
  confirm: true,
  valueDisplay: 'chips',
  maxChips: 2,
  defaultExpanded: 'all',
  types: undefined,
  showTypeBadges: true,
  showCounts: undefined,
  label: 'Entity',
  placeholder: 'Select Entity',
  searchPlaceholder: 'Search group, organization, branch, or outlet…',
  defaultQuery: '',
  filter: undefined,
  required: false,
  disabled: false,
  readOnly: false,
  canSelectEntity: undefined,
  permissionMode: undefined,
  allowedEntities: undefined,
  ignorePermissionLock: false,
  clearable: undefined,
  clearValue: undefined,
  searchable: true,
  loading: false,
  loadError: '',
  virtualize: 120,
  staticOpen: false,
  leadingIcon: undefined,
  ariaLabel: '',
  error: '',
  hint: '',
  helperText: '',
  size: 'md',
  id: undefined,
  name: undefined,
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

const {
  entityPermissionMode: globalPermissionMode,
  canSelectEntity: globalCanSelectEntity,
  applyEntityNodePermissions,
  resolveLockedEntityValue
} = useEntityPermission();

const effectiveMode = computed<'single' | 'multiple'>(() => {
  if (props.multiple) return 'multiple';
  if (props.selectionMode) return props.selectionMode;
  if (Array.isArray(props.modelValue)) return 'multiple';
  return 'single';
});

// Strip accidental trailing "*" or ":" from legacy labels since `required` renders `*`
const normalizedLabel = computed(() => {
  if (!props.label) return '';
  return props.label.replace(/\s*\*\s*$/, '').replace(/:\s*$/, '').trim();
});

const inferredRequired = computed(
  () => props.required || /\*\s*$/.test(props.label || '')
);

const parsedOptions = computed(() => {
  if (props.data && props.data.length > 0) {
    return { tree: props.data, clearOption: null };
  }
  if (props.options && props.options.length > 0) {
    return optionsToEntityTree(props.options);
  }
  return { tree: getDefaultCompanyEntityTree(), clearOption: null };
});

const resolvedPermissionMode = computed<EntityPermissionMode>(() => {
  if (props.ignorePermissionLock) return 'all';
  if (props.permissionMode) return props.permissionMode;
  if (props.canSelectEntity === false) return 'locked';
  if (props.canSelectEntity === true && globalPermissionMode.value === 'locked') return 'all';
  return globalPermissionMode.value;
});

const hasEntityPermission = computed(() => {
  if (props.ignorePermissionLock) return true;
  if (props.canSelectEntity !== undefined) return props.canSelectEntity;
  return resolvedPermissionMode.value !== 'locked' && globalCanSelectEntity.value;
});

const treeNodes = computed<TreeNode[]>(() => {
  const baseTree = parsedOptions.value.tree;
  if (props.ignorePermissionLock && (!props.allowedEntities || props.allowedEntities.length === 0)) {
    return baseTree;
  }
  return applyEntityNodePermissions(baseTree, {
    mode: resolvedPermissionMode.value,
    allowedValues: props.allowedEntities
  });
});

const effectiveClearValue = computed(() => {
  if (props.clearValue !== undefined) return props.clearValue;
  if (parsedOptions.value.clearOption) return parsedOptions.value.clearOption.value;
  return '';
});

const effectiveClearable = computed<boolean>(() => {
  if (props.clearable !== undefined) return Boolean(props.clearable || parsedOptions.value.clearOption);
  if (parsedOptions.value.clearOption) return true;
  return effectiveMode.value === 'multiple';
});

const effectivePlaceholder = computed(() => {
  if (parsedOptions.value.clearOption && (!props.placeholder || props.placeholder === 'Select')) {
    return parsedOptions.value.clearOption.label;
  }
  if (!props.placeholder || props.placeholder === 'Select') {
    return effectiveMode.value === 'multiple' ? 'Select Entities' : 'Select Entity';
  }
  return props.placeholder;
});

const effectiveDisabled = computed(() => Boolean(props.disabled || !hasEntityPermission.value));

const isModelEmpty = (val: any): boolean => {
  if (effectiveMode.value === 'multiple') {
    return !Array.isArray(val) || val.length === 0;
  }
  if (val === '' || val === null || val === undefined) return true;
  if (
    effectiveClearValue.value !== '' &&
    String(val) === String(effectiveClearValue.value)
  ) {
    return true;
  }
  return false;
};

// When user lacks permission to select entity, automatically bind their assigned entity if empty
watch(
  [hasEntityPermission, treeNodes, () => props.modelValue, effectiveMode],
  ([allowed, nodes, currentVal, mode]) => {
    if (allowed || props.ignorePermissionLock) return;
    if (!isModelEmpty(currentVal)) return;
    const lockedVal = resolveLockedEntityValue(nodes);
    if (lockedVal === undefined) return;
    if (mode === 'multiple') {
      emit('update:modelValue', [lockedVal]);
    } else {
      emit('update:modelValue', lockedVal);
    }
  },
  { immediate: true }
);
</script>

<template>
  <FormTreeSelect
    :id="props.id"
    :name="props.name"
    :model-value="props.modelValue"
    :expanded="props.expanded"
    :data="treeNodes"
    :selection-mode="effectiveMode"
    :multiple="props.multiple"
    :presentation="props.presentation"
    :cascade="props.cascade"
    :confirm="props.confirm"
    :value-display="props.valueDisplay"
    :max-chips="props.maxChips"
    :default-expanded="props.defaultExpanded"
    :types="props.types"
    :show-type-badges="props.showTypeBadges"
    :show-counts="props.showCounts"
    :label="normalizedLabel"
    :placeholder="effectivePlaceholder"
    :search-placeholder="props.searchPlaceholder"
    :default-query="props.defaultQuery"
    :filter="props.filter"
    :required="inferredRequired"
    :disabled="effectiveDisabled"
    :read-only="props.readOnly"
    :clearable="effectiveClearable"
    :clear-value="effectiveClearValue"
    :searchable="props.searchable"
    :loading="props.loading"
    :load-error="props.loadError"
    :virtualize="props.virtualize"
    :static-open="props.staticOpen"
    :leading-icon="props.leadingIcon"
    :aria-label="props.ariaLabel"
    :error="props.error"
    :hint="props.hint"
    :helper-text="props.helperText"
    :size="props.size"
    :teleport="props.teleport"
    :variant="props.variant"
    :labels="props.labels"
    @update:model-value="(val, details) => emit('update:modelValue', val, details)"
    @update:expanded="(val) => emit('update:expanded', val)"
    @change="(val, details) => emit('change', val, details)"
    @apply="(val, details) => emit('apply', val, details)"
    @cancel="emit('cancel')"
    @query-change="(q) => emit('queryChange', q)"
    @load-children="(node) => emit('loadChildren', node)"
    @retry="emit('retry')"
  />
</template>
