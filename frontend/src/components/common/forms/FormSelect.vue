<!--
  Authoritative QMT FormSelect Component (Figma 3345:19141)
  ============================================================
  WHEN TO USE (SCENARIOS & PLACES):
  - Primary dropdown selector across the entire ERP for ALL lookups, enums, status pickers, categories, and foreign keys.
  - Features: Teleported custom popover listbox, search filtering, option grouping, single & multi-select, custom icons.
  - Placeholder Rule: Use concise action-led placeholder (`Select Method`, `Select Scope`, `Select Unit`), never verbose explanations.

  WHEN NOT TO USE:
  - NEVER use native browser `<select>` tags or transparent select overlays.
  - DO NOT use when inline creation of missing records is required (use `FormCombobox.vue` with "Create and Continue").
  - DO NOT use for binary on/off options (use `FormCheckbox.vue` or `FormToggle.vue`).
-->
<script setup lang="ts">
import type { Component } from 'vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useSlots } from 'vue';
import { AlertCircle, Check, ChevronDown, HelpCircle, Info, Loader2, Plus, Search, X } from 'lucide-vue-next';
import BaseAvatar from '../ui/BaseAvatar.vue';
import BaseTooltip from '../ui/BaseTooltip.vue';
import { useFormFieldSync } from '../../../composables/useUnsavedFormGuard';

export interface SelectOption {
  value: string | number | boolean | null;
  label: string;
  description?: string;
  group?: string;
  icon?: Component;
  avatar?: string;
  avatarName?: string;
  tooltip?: string;
  disabled?: boolean;
  destructive?: boolean;
}

interface Props {
  modelValue?: any;
  label?: string;
  required?: boolean;
  optional?: boolean;
  optionalText?: string;
  requiredIndicator?: 'default' | 'asterisk' | 'optional';
  size?: 'sm' | 'md' | 'lg';
  placeholder?: string;
  searchPlaceholder?: string;
  options?: Array<SelectOption | string>;
  disabled?: boolean;
  readonly?: boolean;
  error?: string;
  helperText?: string;
  hint?: string;
  hintText?: boolean;
  /** `info` marks a hint that says what this choice just opened or filled elsewhere. */
  hintTone?: 'default' | 'info';
  helpIcon?: boolean;
  helpText?: string;
  searchable?: boolean;
  multiple?: boolean;
  loading?: boolean;
  clearable?: boolean;
  clearValue?: string | number | boolean | null;
  emptyText?: string;
  /**
   * Lets the user add what they searched for: a search without an exact match offers
   * `<createLabel> "<search>"` and emits `create`. Needs `searchable`.
   */
  createLabel?: string;
  icon?: Component;
  id?: string;
  teleport?: boolean;
  variant?: 'default' | 'cell';
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  label: '',
  required: false,
  optional: false,
  optionalText: '(Optional)',
  requiredIndicator: undefined,
  size: 'md',
  placeholder: 'Select',
  searchPlaceholder: 'Search options...',
  options: () => [],
  disabled: false,
  readonly: false,
  error: '',
  helperText: '',
  hint: '',
  hintText: true,
  hintTone: 'default',
  helpIcon: false,
  helpText: '',
  searchable: false,
  multiple: false,
  loading: false,
  clearable: false,
  clearValue: undefined,
  emptyText: 'No results found',
  createLabel: '',
  icon: undefined,
  id: undefined,
  teleport: true,
  variant: 'default'
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: any): void;
  (e: 'change', event: Event): void;
  (e: 'search', query: string): void;
  (e: 'create', query: string): void;
}>();

const slots = useSlots();
const hasCustomSlotOptions = computed(() => Boolean(slots.default));
const displayHelper = computed(() => (props.hintText ? (props.hint || props.helperText || '') : ''));

const resolvedRequiredIndicator = computed<'default' | 'asterisk' | 'optional'>(() => {
  if (props.requiredIndicator) return props.requiredIndicator;
  if (props.required) return 'asterisk';
  if (props.optional) return 'optional';
  return 'default';
});

const instanceUid = Math.random().toString(36).slice(2, 9);
const listboxId = computed(() => (props.id ? `${props.id}-listbox` : `qmt-select-lb-${instanceUid}`));
const getOptionDomId = (idx: number) => `${listboxId.value}-opt-${idx}`;

const typeAheadBuffer = ref('');
let typeAheadTimer: ReturnType<typeof setTimeout> | null = null;

const isOpen = ref(false);
const searchQuery = ref('');
const highlightedIndex = ref(-1);
const wrapperRef = ref<HTMLElement | null>(null);
const { notifyUserEdit } = useFormFieldSync({
  kind: 'select',
  getLabel: () => props.label || props.placeholder || props.id || 'select',
  getValue: () => props.modelValue,
  setValue: (val) => emit('update:modelValue', val),
  getElement: () => wrapperRef.value
});
const triggerRef = ref<HTMLButtonElement | null>(null);
const searchInputRef = ref<HTMLInputElement | null>(null);
const popoverRef = ref<HTMLElement | null>(null);
const popoverStyle = ref<Record<string, string>>({});

const updatePopoverPosition = () => {
  if (!props.teleport || !triggerRef.value) return;
  const rect = triggerRef.value.getBoundingClientRect();
  const popoverWidth = Math.max(rect.width, 200);
  const spaceBelow = window.innerHeight - rect.bottom;
  const openAbove = spaceBelow < 250 && rect.top > 250;
  
  let left = rect.left;
  if (left + popoverWidth > window.innerWidth - 12) {
    left = Math.max(12, window.innerWidth - popoverWidth - 12);
  }

  popoverStyle.value = {
    position: 'fixed',
    top: openAbove ? 'auto' : `${rect.bottom + 4}px`,
    bottom: openAbove ? `${window.innerHeight - rect.top + 4}px` : 'auto',
    left: `${left}px`,
    width: `${rect.width > 0 ? rect.width : popoverWidth}px`,
    zIndex: '99999'
  };
};

const extractOptionsFromVNodes = (nodes: any[]): SelectOption[] => {
  const result: SelectOption[] = [];
  for (const node of nodes) {
    if (!node) continue;
    if (node.type === 'option') {
      const val = node.props?.value ?? '';
      let text = '';
      if (typeof node.children === 'string') {
        text = node.children;
      } else if (Array.isArray(node.children)) {
        text = node.children.map((c: any) => (typeof c === 'string' ? c : c?.children || '')).join('');
      } else if (typeof node.children === 'object' && node.children?.default) {
        try {
          const rendered = node.children.default();
          text = rendered.map((c: any) => (typeof c === 'string' ? c : '')).join('');
        } catch {
          text = '';
        }
      }
      result.push({
        value: val,
        label: text.trim() || String(val),
        disabled: Boolean(node.props?.disabled)
      });
    } else if (Array.isArray(node.children)) {
      result.push(...extractOptionsFromVNodes(node.children));
    }
  }
  return result;
};

const slotOptions = computed<SelectOption[]>(() => {
  if (!slots.default) return [];
  try {
    return extractOptionsFromVNodes(slots.default());
  } catch {
    return [];
  }
});

const normalizedOptions = computed<SelectOption[]>(() => {
  const explicit = props.options.map((opt) => (typeof opt === 'string' ? { value: opt, label: opt } : opt));
  if (explicit.length > 0) return explicit;
  return slotOptions.value;
});

const filteredOptions = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!props.searchable || !q) return normalizedOptions.value;
  return normalizedOptions.value.filter(
    (opt) =>
      String(opt.label ?? '').toLowerCase().includes(q) ||
      (opt.description && String(opt.description).toLowerCase().includes(q)) ||
      (opt.group && String(opt.group).toLowerCase().includes(q))
  );
});

const groupedOptions = computed(() => {
  const groups: Array<{ group: string; items: SelectOption[] }> = [];
  for (const opt of filteredOptions.value) {
    const groupKey = opt.group || '';
    const existing = groups.find((g) => g.group === groupKey);
    if (existing) {
      existing.items.push(opt);
    } else {
      groups.push({ group: groupKey, items: [opt] });
    }
  }
  return groups;
});

const valuesEqual = (a: any, b: any) => {
  if (a === b) return true;
  if (a === null || a === undefined || b === null || b === undefined) return false;
  return String(a) === String(b);
};

const isOptionSelected = (opt: SelectOption) => {
  if (props.multiple) {
    const arr = Array.isArray(props.modelValue) ? props.modelValue : [];
    return arr.some((item) => valuesEqual(item, opt.value));
  }
  return valuesEqual(props.modelValue, opt.value);
};

const hasValue = computed(() => {
  if (props.multiple) {
    return Array.isArray(props.modelValue) && props.modelValue.length > 0;
  }
  if (props.modelValue === '' || props.modelValue === null || props.modelValue === undefined) {
    return false;
  }
  if (props.clearValue !== undefined && valuesEqual(props.modelValue, props.clearValue)) {
    return false;
  }
  return true;
});

const displayText = computed(() => {
  if (props.multiple) {
    const arr = Array.isArray(props.modelValue) ? props.modelValue : [];
    if (arr.length === 0) return props.placeholder;
    const labels = arr.map((val) => {
      const found = normalizedOptions.value.find((o) => valuesEqual(o.value, val));
      return found ? found.label : String(val);
    });
    return labels.join(', ');
  }
  if (!hasValue.value) {
    if (props.clearValue !== undefined) {
      const clearOpt = normalizedOptions.value.find((opt) => valuesEqual(opt.value, props.modelValue));
      if (clearOpt) return clearOpt.label;
    }
    return props.placeholder;
  }
  const matched = normalizedOptions.value.find((opt) => valuesEqual(opt.value, props.modelValue));
  return matched ? matched.label : String(props.modelValue);
});

const scrollHighlightedIntoView = () => {
  nextTick(() => {
    if (!popoverRef.value || highlightedIndex.value < 0) return;
    const el = popoverRef.value.querySelector<HTMLElement>(`#${getOptionDomId(highlightedIndex.value)}`);
    el?.scrollIntoView({ block: 'nearest' });
  });
};

const activeDescendantId = computed(() => {
  if (!isOpen.value || highlightedIndex.value < 0) return undefined;
  return getOptionDomId(highlightedIndex.value);
});

const openMenu = () => {
  if (props.disabled || props.readonly) return;
  isOpen.value = true;
  searchQuery.value = '';
  const selectedIdx = filteredOptions.value.findIndex((o) => isOptionSelected(o) && !o.disabled);
  highlightedIndex.value = selectedIdx >= 0 ? selectedIdx : filteredOptions.value.findIndex((o) => !o.disabled);
  if (props.teleport) {
    updatePopoverPosition();
    nextTick(updatePopoverPosition);
  }
  scrollHighlightedIntoView();
  if (props.searchable) {
    nextTick(() => searchInputRef.value?.focus());
  }
};

const closeMenu = () => {
  isOpen.value = false;
  highlightedIndex.value = -1;
};

const toggleMenu = () => {
  if (props.disabled || props.readonly) return;
  if (isOpen.value) closeMenu();
  else openMenu();
};

const emitSyntheticChange = (val: any) => {
  const synthetic = { target: { value: val } } as unknown as Event;
  emit('change', synthetic);
};

const selectOption = (opt: SelectOption) => {
  if (opt.disabled || props.readonly) return;
  if (props.multiple) {
    const current = Array.isArray(props.modelValue) ? [...props.modelValue] : [];
    const existingIdx = current.findIndex((v) => valuesEqual(v, opt.value));
    if (existingIdx >= 0) {
      current.splice(existingIdx, 1);
    } else {
      current.push(opt.value);
    }
    emit('update:modelValue', current);
    emitSyntheticChange(current);
    notifyUserEdit(current);
  } else {
    emit('update:modelValue', opt.value);
    emitSyntheticChange(opt.value);
    notifyUserEdit(opt.value);
    closeMenu();
    triggerRef.value?.focus();
  }
};

/** The search text that can be added, or empty when it already matches an option. */
const creatableText = computed(() => {
  const text = searchQuery.value.trim();
  if (!props.createLabel || !props.searchable || !text) return '';
  const exists = normalizedOptions.value.some(
    (o) => String(o.label ?? '').trim().toLowerCase() === text.toLowerCase()
  );
  return exists ? '' : text;
});

const createFromSearch = () => {
  if (!creatableText.value) return;
  emit('create', creatableText.value);
  notifyUserEdit(creatableText.value);
  closeMenu();
  triggerRef.value?.focus();
};

const clearSelection = () => {
  if (props.disabled || props.readonly) return;
  const emptyVal = props.multiple ? [] : (props.clearValue !== undefined ? props.clearValue : '');
  emit('update:modelValue', emptyVal);
  emitSyntheticChange(emptyVal);
  notifyUserEdit(emptyVal);
};

const handleSearchInput = () => {
  highlightedIndex.value = filteredOptions.value.findIndex((o) => !o.disabled);
  emit('search', searchQuery.value);
};

const moveHighlight = (step: number) => {
  const opts = filteredOptions.value;
  if (!opts.length) return;
  let next = highlightedIndex.value;
  for (let i = 0; i < opts.length; i++) {
    next = (next + step + opts.length) % opts.length;
    if (!opts[next].disabled) {
      highlightedIndex.value = next;
      scrollHighlightedIntoView();
      break;
    }
  }
};

const jumpToEdge = (edge: 'start' | 'end') => {
  const opts = filteredOptions.value;
  if (!opts.length) return;
  if (edge === 'start') {
    const idx = opts.findIndex((o) => !o.disabled);
    if (idx >= 0) {
      highlightedIndex.value = idx;
      scrollHighlightedIntoView();
    }
  } else {
    for (let i = opts.length - 1; i >= 0; i--) {
      if (!opts[i].disabled) {
        highlightedIndex.value = i;
        scrollHighlightedIntoView();
        break;
      }
    }
  }
};

const handleTypeAhead = (char: string) => {
  const opts = filteredOptions.value;
  if (!opts.length) return;
  if (typeAheadTimer) clearTimeout(typeAheadTimer);
  typeAheadBuffer.value += char.toLowerCase();
  typeAheadTimer = setTimeout(() => {
    typeAheadBuffer.value = '';
  }, 500);

  const q = typeAheadBuffer.value;
  const start = highlightedIndex.value >= 0 ? highlightedIndex.value : -1;
  let found = opts.findIndex(
    (o, i) => i > start && !o.disabled && String(o.label ?? '').toLowerCase().startsWith(q)
  );
  if (found < 0) {
    found = opts.findIndex((o) => !o.disabled && String(o.label ?? '').toLowerCase().startsWith(q));
  }
  if (found >= 0) {
    highlightedIndex.value = found;
    if (isOpen.value) {
      scrollHighlightedIntoView();
    } else if (!props.multiple) {
      selectOption(opts[found]);
    }
  }
};

const handleKeyDown = (e: KeyboardEvent) => {
  if (props.disabled || props.readonly) return;
  const isPrintable = e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
  if (!isOpen.value) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openMenu();
    } else if (e.key === 'Home') {
      e.preventDefault();
      openMenu();
      nextTick(() => jumpToEdge('start'));
    } else if (e.key === 'End') {
      e.preventDefault();
      openMenu();
      nextTick(() => jumpToEdge('end'));
    } else if (isPrintable && !props.searchable) {
      handleTypeAhead(e.key);
    }
    return;
  }

  if (e.key === 'Escape') {
    e.preventDefault();
    closeMenu();
    triggerRef.value?.focus();
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    moveHighlight(1);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    moveHighlight(-1);
  } else if (e.key === 'Home') {
    if (!props.searchable || document.activeElement !== searchInputRef.value) {
      e.preventDefault();
      jumpToEdge('start');
    }
  } else if (e.key === 'End') {
    if (!props.searchable || document.activeElement !== searchInputRef.value) {
      e.preventDefault();
      jumpToEdge('end');
    }
  } else if (e.key === 'Enter' || (e.key === ' ' && document.activeElement !== searchInputRef.value)) {
    e.preventDefault();
    const target = filteredOptions.value[highlightedIndex.value];
    if (target && !target.disabled) {
      selectOption(target);
    } else {
      createFromSearch();
    }
  } else if (e.key === 'Tab') {
    closeMenu();
  } else if (isPrintable && !props.searchable) {
    handleTypeAhead(e.key);
  }
};

const handleNativeChange = (e: Event) => {
  const target = e.target as HTMLSelectElement;
  emit('update:modelValue', target.value);
  emit('change', e);
  notifyUserEdit(target.value);
};

const handleClickOutside = (e: MouseEvent) => {
  const target = e.target as Node;
  if (
    wrapperRef.value &&
    !wrapperRef.value.contains(target) &&
    (!popoverRef.value || !popoverRef.value.contains(target))
  ) {
    closeMenu();
  }
};

const onScrollOrResize = () => {
  if (isOpen.value && props.teleport) {
    updatePopoverPosition();
  }
};

onMounted(() => {
  document.addEventListener('mousedown', handleClickOutside);
  window.addEventListener('scroll', onScrollOrResize, true);
  window.addEventListener('resize', onScrollOrResize);
});

onBeforeUnmount(() => {
  if (typeAheadTimer) clearTimeout(typeAheadTimer);
  document.removeEventListener('mousedown', handleClickOutside);
  window.removeEventListener('scroll', onScrollOrResize, true);
  window.removeEventListener('resize', onScrollOrResize);
});
</script>

<template>
  <div
    ref="wrapperRef"
    class="form-control-wrapper"
    :class="[
      `is-size-${size}`,
      {
        'has-error': !!error,
        'is-disabled': disabled,
        'is-readonly': readonly && !disabled,
        'is-loading': loading,
        'is-open': isOpen,
        'is-cell-variant': variant === 'cell'
      }
    ]"
  >
    <!-- Form Label (Figma _Label 5288:9243) -->
    <label v-if="label" :for="id" class="form-label">
      <span>{{ label }}</span>
      <span
        v-if="resolvedRequiredIndicator === 'asterisk'"
        class="required-asterisk"
        aria-hidden="true"
      >*</span>
      <span
        v-else-if="resolvedRequiredIndicator === 'optional'"
        class="optional-indicator"
      >{{ optionalText }}</span>
    </label>

    <!-- Custom QMT Select Trigger & Popover Menu (Figma 5280:10336) -->
    <div class="select-container">
      <button
        :id="id"
        ref="triggerRef"
        type="button"
        role="combobox"
        class="qmt-select-trigger"
        :class="{ 'is-placeholder': !hasValue }"
        :disabled="disabled"
        :aria-readonly="readonly ? 'true' : undefined"
        :aria-busy="loading ? 'true' : undefined"
        :aria-invalid="error ? 'true' : undefined"
        :aria-expanded="isOpen"
        :aria-controls="isOpen ? listboxId : undefined"
        :aria-activedescendant="activeDescendantId"
        aria-haspopup="listbox"
        @click="toggleMenu"
        @keydown="handleKeyDown"
      >
        <span class="qmt-select-trigger__content">
          <component :is="icon" v-if="icon" :size="variant === 'cell' ? 16 : 20" class="qmt-select-trigger__leading-icon" />
          <span class="qmt-select-trigger__text">{{ displayText }}</span>
        </span>
        <span class="select-trailing">
          <span
            v-if="clearable && hasValue && !disabled && !readonly"
            role="button"
            tabindex="0"
            class="select-clear-btn"
            aria-label="Clear selection"
            @click.stop="clearSelection"
            @keydown.enter.stop.prevent="clearSelection"
          >
            <X :size="14" />
          </span>
          <Loader2 v-if="loading" :size="16" class="select-spinner" aria-hidden="true" />
          <AlertCircle v-else-if="error" :size="16" class="select-error-icon" aria-hidden="true" />
          <BaseTooltip
            v-else-if="helpText"
            :text="helpText"
            placement="top"
            theme="dark"
            :arrow="true"
          >
            <span class="select-help-icon">
              <HelpCircle :size="16" />
            </span>
          </BaseTooltip>
          <span
            v-else-if="helpIcon"
            class="select-help-icon"
          >
            <HelpCircle :size="16" />
          </span>
          <ChevronDown
            :size="variant === 'cell' ? 15 : 20"
            class="select-arrow"
            :class="{ 'is-rotated': isOpen }"
          />
        </span>
      </button>

      <!-- Select Menu Popover -->
      <Teleport to="body" :disabled="!teleport">
        <div
          v-if="isOpen"
          :id="listboxId"
          ref="popoverRef"
          class="qmt-select-popover"
          :class="{ 'is-teleported': teleport }"
          :style="teleport ? popoverStyle : undefined"
          role="listbox"
          :aria-multiselectable="multiple"
        >
          <div v-if="searchable" class="qmt-select-search">
            <Search :size="15" class="qmt-select-search__icon" />
            <input
              ref="searchInputRef"
              v-model="searchQuery"
              type="text"
              class="qmt-select-search__input"
              :placeholder="searchPlaceholder"
              @input="handleSearchInput"
              @keydown="handleKeyDown"
            />
          </div>

          <div v-if="loading" class="qmt-select-state">
            <Loader2 :size="15" class="select-spinner" />
            <span>Loading...</span>
          </div>

          <div v-else-if="filteredOptions.length === 0" class="qmt-select-state">
            <span>{{ emptyText }}</span>
          </div>

          <div v-else class="qmt-select-options">
            <template v-for="(grp, gIdx) in groupedOptions" :key="grp.group || `g-${gIdx}`">
              <div v-if="grp.group" class="qmt-select-group-label">{{ grp.group }}</div>
              <BaseTooltip
                v-for="opt in grp.items"
                :key="String(opt.value)"
                :text="opt.tooltip"
                :disabled="!opt.tooltip"
                placement="right"
                theme="dark"
                :arrow="true"
                :delay="120"
                block
              >
                <button
                  :id="getOptionDomId(filteredOptions.indexOf(opt))"
                  type="button"
                  role="option"
                  :aria-selected="isOptionSelected(opt)"
                  :disabled="opt.disabled"
                  class="qmt-select-option"
                  :class="{
                    'is-selected': isOptionSelected(opt),
                    'is-highlighted': filteredOptions[highlightedIndex]?.value === opt.value,
                    'is-disabled': opt.disabled,
                    'is-destructive': opt.destructive
                  }"
                  @click="selectOption(opt)"
                  @mouseenter="highlightedIndex = filteredOptions.indexOf(opt)"
                >
                  <span
                    v-if="multiple"
                    class="qmt-select-checkbox"
                    :class="{ 'is-checked': isOptionSelected(opt) }"
                    aria-hidden="true"
                  >
                    <Check v-if="isOptionSelected(opt)" :size="12" stroke-width="2.6" />
                  </span>
                  <BaseAvatar
                    v-else-if="opt.avatar || opt.avatarName"
                    :src="opt.avatar"
                    :name="opt.avatarName || opt.label"
                    size="sm"
                    class="qmt-select-option__avatar"
                  />
                  <component :is="opt.icon" v-else-if="opt.icon" :size="16" class="qmt-select-option__icon" />
                  <span class="qmt-select-option__body">
                    <span class="qmt-select-option__label">{{ opt.label }}</span>
                    <span v-if="opt.description" class="qmt-select-option__desc">{{ opt.description }}</span>
                  </span>
                  <Check
                    v-if="!multiple && isOptionSelected(opt)"
                    :size="16"
                    class="qmt-select-option__check"
                  />
                </button>
              </BaseTooltip>
            </template>
          </div>

          <button v-if="creatableText" type="button" class="qmt-select-create" @click="createFromSearch">
            <Plus :size="14" aria-hidden="true" />
            <span>{{ createLabel }} "{{ creatableText }}"</span>
          </button>

          <div v-if="slots['popover-footer']" class="qmt-select-footer">
            <slot name="popover-footer" :search-query="searchQuery" :close="closeMenu" />
          </div>
        </div>
      </Teleport>
    </div>

    <!-- Error Message or Helper Text -->
    <p v-if="error" class="error-text">{{ error }}</p>
    <p v-else-if="displayHelper && hintTone === 'info'" class="helper-text helper-text--info" role="status">
      <Info :size="14" aria-hidden="true" />
      <span>{{ displayHelper }}</span>
    </p>
    <p v-else-if="displayHelper" class="helper-text">{{ displayHelper }}</p>
  </div>
</template>

<style scoped>
.qmt-select-create {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin-top: 6px;
  padding: 9px 12px;
  border: none;
  border-radius: var(--alias-radius-md, 8px);
  background: transparent;
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  text-align: left;
  cursor: pointer;
}

.qmt-select-create svg {
  flex-shrink: 0;
}

.qmt-select-create:hover,
.qmt-select-create:focus-visible {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
}

.form-control-wrapper {
  --_input-height: var(--qmt-input-md-height, 44px);
  --_input-padding-x: var(--qmt-input-md-padding-x, 14px);
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--qmt-input-field-gap, 6px);
  width: 100%;
  font-family: var(--qmt-font-family-sans);
}

.form-control-wrapper.is-size-sm {
  --_input-height: var(--qmt-input-sm-height, 40px);
  --_input-padding-x: var(--qmt-input-sm-padding-x, 12px);
}

.form-control-wrapper.is-size-lg {
  --_input-height: var(--qmt-input-lg-height, 48px);
  --_input-padding-x: var(--qmt-input-lg-padding-x, 16px);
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

.optional-indicator {
  color: var(--qmt-input-optional-fg, #737373);
  font-weight: 400;
}

.select-container {
  position: relative;
  width: 100%;
  display: flex;
  align-items: center;
}

/* Native fallback styling */
.form-select {
  width: 100%;
  height: var(--_input-height);
  padding: 0 34px 0 var(--_input-padding-x);
  background-color: var(--qmt-input-bg, #ffffff);
  border: var(--qmt-input-border-width, 1px) solid var(--qmt-input-border, #d4d4d4);
  border-radius: var(--qmt-input-radius, 8px);
  font-size: var(--qmt-input-value-size, 16px);
  line-height: var(--qmt-input-value-line-height, 24px);
  color: var(--qmt-input-fg, #404040);
  outline: none;
  appearance: none;
  cursor: pointer;
  box-shadow: 0 1px 2px 0 var(--qmt-color-shadow-faint);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
  font-family: inherit;
}

.form-select.with-error-icon {
  padding-right: 56px;
}

.form-select:focus {
  border-color: var(--qmt-input-border-focus, #83bff6);
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-brand, #e1eefd),
    0 1px 2px 0 var(--qmt-color-shadow-faint);
}

/* Custom QMT Select Trigger (Figma sm 40 · md 44 · lg 48) */
.qmt-select-trigger {
  width: 100%;
  height: var(--_input-height);
  padding: 0 var(--_input-padding-x);
  background-color: var(--qmt-input-bg, #ffffff);
  border: var(--qmt-input-border-width, 1px) solid var(--qmt-input-border, #d4d4d4);
  border-radius: var(--qmt-input-radius, 8px);
  font-size: var(--qmt-input-value-size, 16px);
  line-height: var(--qmt-input-value-line-height, 24px);
  color: var(--qmt-input-fg, #404040);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--qmt-input-gap, 8px);
  text-align: left;
  cursor: pointer;
  outline: none;
  box-shadow: 0 1px 2px 0 var(--qmt-color-shadow-faint);
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
  font-family: inherit;
}

.is-readonly .qmt-select-trigger {
  background-color: var(--qmt-input-bg-readonly, #f5f5f5);
  box-shadow: none;
  cursor: default;
}

.is-readonly .qmt-select-trigger:focus-visible {
  box-shadow: none;
  border-color: var(--qmt-input-border, #d4d4d4);
}

.qmt-select-trigger:focus-visible,
.is-open .qmt-select-trigger {
  border-color: var(--qmt-input-border-focus, #83bff6);
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-brand, #e1eefd),
    0 1px 2px 0 var(--qmt-color-shadow-faint);
}

.qmt-select-trigger.is-placeholder .qmt-select-trigger__text {
  color: var(--qmt-input-placeholder, #737373);
}

.qmt-select-trigger__content {
  display: flex;
  align-items: center;
  gap: var(--qmt-input-gap, 8px);
  min-width: 0;
  flex: 1;
}

.qmt-select-trigger__leading-icon {
  color: var(--qmt-input-icon, #737373);
  flex-shrink: 0;
}

.qmt-select-trigger__text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.select-trailing {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.select-container > .select-trailing {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  pointer-events: none;
}

.select-clear-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  padding: 2px;
  border-radius: 4px;
  color: var(--qmt-input-icon, #737373);
  cursor: pointer;
}

.select-clear-btn:hover {
  background-color: var(--qmt-input-option-bg-active, #f5f5f5);
  color: var(--qmt-input-fg, #404040);
}

.select-error-icon {
  color: var(--qmt-input-error-icon, #e7000b);
  flex-shrink: 0;
}

.select-help-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--qmt-input-help-icon, #737373);
  cursor: help;
  flex-shrink: 0;
}

.select-spinner {
  color: var(--qmt-input-icon, #737373);
  flex-shrink: 0;
  animation: qmt-select-spin 0.75s linear infinite;
}

@keyframes qmt-select-spin {
  to {
    transform: rotate(360deg);
  }
}

.select-arrow {
  color: var(--qmt-input-icon, #737373);
  flex-shrink: 0;
  transition: transform 0.15s ease;
}

.select-arrow.is-rotated {
  transform: rotate(180deg);
}

/* QMT Select Menu Popover (Figma 5338:672) */
.qmt-select-popover {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  z-index: 60;
  background-color: var(--qmt-input-popover-bg, #ffffff);
  border: 1px solid var(--qmt-input-popover-border, #e5e5e5);
  border-radius: var(--qmt-input-popover-radius, 8px);
  padding: var(--qmt-input-popover-padding, 4px);
  box-shadow:
    0 12px 16px -4px var(--qmt-color-shadow-medium, rgba(10, 13, 18, 0.14)),
    0 4px 6px -2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05));
}

.qmt-select-search {
  position: relative;
  display: flex;
  align-items: center;
  padding: 4px 4px 6px 4px;
  border-bottom: 1px solid var(--qmt-input-popover-divider, #e5e5e5);
  margin-bottom: 4px;
}

.qmt-select-search__icon {
  position: absolute;
  left: 14px;
  color: var(--qmt-input-icon, #737373);
  pointer-events: none;
}

.qmt-select-search__input {
  width: 100%;
  height: 34px;
  padding: 0 10px 0 32px;
  background-color: var(--qmt-input-bg, #ffffff);
  border: 1px solid var(--qmt-input-border, #d4d4d4);
  border-radius: 6px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--qmt-input-fg, #404040);
  outline: none;
  font-family: inherit;
}

.qmt-select-search__input:focus {
  border-color: var(--qmt-input-border-focus, #83bff6);
  box-shadow: 0 0 0 3px var(--qmt-color-focus-ring-brand, #e1eefd);
}

.qmt-select-options {
  max-height: 220px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: var(--qmt-input-option-spacing, 2px);
}

.qmt-select-group-label {
  padding: 6px var(--qmt-input-option-padding-x, 10px) 4px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--qmt-input-option-group-fg, #737373);
}

.qmt-select-option {
  width: 100%;
  display: flex;
  align-items: center;
  gap: var(--qmt-input-option-gap, 8px);
  padding: var(--qmt-input-option-padding-y, 8px) var(--qmt-input-option-padding-x, 10px);
  border: none;
  border-radius: var(--qmt-input-option-radius, 6px);
  background: transparent;
  color: var(--qmt-input-option-fg, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.12s ease;
  font-family: inherit;
}

.qmt-select-option:hover:not(:disabled),
.qmt-select-option.is-highlighted:not(:disabled),
.qmt-select-option.is-selected:not(:disabled) {
  background-color: var(--qmt-input-option-bg-active, #f5f5f5);
}

.qmt-select-option.is-disabled {
  color: var(--qmt-input-option-fg-disabled, #a1a1a1);
  cursor: not-allowed;
}

.qmt-select-option.is-destructive {
  color: var(--qmt-input-hint-error, #c10007);
}

.qmt-select-option__icon {
  color: var(--qmt-input-icon, #737373);
  flex-shrink: 0;
}

.qmt-select-option__avatar {
  flex-shrink: 0;
}

.qmt-select-footer {
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px solid var(--qmt-input-popover-divider, #e5e5e5);
}

.qmt-select-option__body {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.qmt-select-option__label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.35;
}

.qmt-select-option__desc {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  color: var(--qmt-input-hint, #737373);
  line-height: 1.3;
}

.qmt-select-option__check {
  color: var(--qmt-input-option-icon-check, #0b529c);
  flex-shrink: 0;
}

.qmt-select-checkbox {
  width: var(--qmt-checkbox-sm-box-size, 16px);
  height: var(--qmt-checkbox-sm-box-size, 16px);
  border-radius: var(--qmt-checkbox-sm-radius, 4px);
  border: var(--qmt-checkbox-border-width, 1px) solid var(--qmt-checkbox-border, #d4d4d4);
  background-color: var(--qmt-checkbox-bg, #ffffff);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--qmt-checkbox-mark, #ffffff);
  flex-shrink: 0;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.qmt-select-option:hover:not(:disabled) .qmt-select-checkbox:not(.is-checked) {
  background-color: var(--qmt-checkbox-bg-hover, #f1f7fe);
  border-color: var(--qmt-checkbox-border-hover, #0b529c);
}

.qmt-select-checkbox.is-checked {
  background-color: var(--qmt-checkbox-bg-checked, #0b529c);
  border-color: var(--qmt-checkbox-border-checked, #0b529c);
}

.qmt-select-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 14px 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--qmt-input-hint, #737373);
}

/* ERROR STATE (QMT Destructive=True) */
.has-error .form-select,
.has-error .qmt-select-trigger {
  border-color: var(--qmt-input-border-error, #ffa2a2);
}

.has-error .form-select:focus,
.has-error .qmt-select-trigger:focus-visible,
.has-error.is-open .qmt-select-trigger {
  border-color: var(--qmt-input-border-error, #ffa2a2);
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-error, #ffe2e2),
    0 1px 2px 0 var(--qmt-color-shadow-faint);
}

.error-text {
  font-size: var(--qmt-input-hint-size, 12px);
  line-height: var(--qmt-input-hint-line-height, 18px);
  color: var(--qmt-input-hint-error, #c10007);
  margin: 0;
}

.helper-text {
  font-size: var(--qmt-input-hint-size, 12px);
  line-height: var(--qmt-input-hint-line-height, 18px);
  color: var(--qmt-input-hint, #737373);
  margin: 0;
}

.helper-text--info {
  display: flex;
  align-items: flex-start;
  gap: 4px;
}

.helper-text--info svg {
  flex-shrink: 0;
  margin-top: 2px;
}

/* DISABLED STATE */
.is-disabled .form-select,
.is-disabled .qmt-select-trigger {
  background-color: var(--qmt-input-bg-disabled, #fafafa);
  color: var(--qmt-input-fg-disabled, #a1a1a1);
  cursor: not-allowed;
  border-color: var(--qmt-input-border-disabled, #d4d4d4);
}

/* ─── Cell Variant (for Dynamic Sub-Tables / Inline Grid Cells) ─── */
.form-control-wrapper.is-cell-variant {
  height: 100%;
  width: 100%;
  gap: 0;
}

.is-cell-variant .select-container {
  height: 100%;
  width: 100%;
}

.is-cell-variant .qmt-select-trigger {
  width: 100%;
  height: 100%;
  min-height: 42px;
  padding: 0 14px;
  border: none !important;
  border-radius: 0 !important;
  background-color: transparent !important;
  box-shadow: none !important;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  color: var(--alias-color-text-secondary, #404040);
}

.is-cell-variant .qmt-select-trigger:focus,
.is-cell-variant .qmt-select-trigger:focus-visible,
.is-cell-variant.is-open .qmt-select-trigger {
  border: none !important;
  box-shadow: none !important;
  outline: none !important;
}

.is-cell-variant .select-arrow {
  color: var(--alias-color-icon-tertiary, #737373);
  opacity: 0.6;
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.is-cell-variant:hover .select-arrow,
.is-cell-variant.is-open .select-arrow {
  opacity: 1;
  color: var(--alias-color-brand-default, #0b529c);
}

.qmt-select-popover.is-teleported {
  box-shadow: 0 12px 28px -4px rgba(10, 13, 18, 0.18), 0 4px 10px -2px rgba(10, 13, 18, 0.08);
}
</style>
