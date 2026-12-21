<!--
  Authoritative QMT FormCombobox Component (Figma QMT · Input family 5275:7252)
  ==============================================================================
  WHEN TO USE (SCENARIOS & PLACES):
  - Editable combobox with list autocomplete (APG): typing filters, ↑ ↓ move the highlight (`aria-activedescendant`),
    Home/End jump to edges, Enter chooses, Escape closes / clears. Supports server search (`filter={false}` + `loading`).
  - Dynamic searchable selector with inline creation ("Create and Continue").
  - Supports sizes `sm` (40px) · `md` (44px) · `lg` (48px), `requiredIndicator` (`default` | `asterisk` | `optional`),
    `readonly` (`#f5f5f5`, no shadow), `loading` (spinner + `aria-busy`), and `helpIcon`.

  WHEN NOT TO USE:
  - DO NOT use for standard, closed enum lists or static schema lookups where creating new items on-the-fly
    is not permitted or makes no business sense (use `FormSelect.vue` instead).
  - DO NOT use for simple single-line text inputs (use `FormInput.vue`).
-->
<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { Search, ChevronDown, Plus, AlertCircle, HelpCircle, Loader2 } from 'lucide-vue-next';
import { useFormFieldSync } from '../../../composables/useUnsavedFormGuard';

export interface ComboboxOption {
  id: number | string;
  title: string;
  subtitle?: string;
  badge?: string;
  raw?: any;
}

interface Props {
  modelValue?: string;
  selectedId?: number | string | null;
  label?: string;
  required?: boolean;
  optional?: boolean;
  optionalText?: string;
  requiredIndicator?: 'default' | 'asterisk' | 'optional';
  size?: 'sm' | 'md' | 'lg';
  placeholder?: string;
  searchPlaceholder?: string;
  options?: ComboboxOption[];
  createLabel?: string;
  createLabelPrefix?: string;
  filter?: boolean;
  loading?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  error?: string;
  helperText?: string;
  hint?: string;
  hintText?: boolean;
  helpIcon?: boolean;
  helpText?: string;
  id?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  selectedId: null,
  label: '',
  required: false,
  optional: false,
  optionalText: '(Optional)',
  requiredIndicator: undefined,
  size: 'md',
  placeholder: 'Select',
  searchPlaceholder: 'Search options...',
  options: () => [],
  createLabel: 'Create and Continue',
  createLabelPrefix: '',
  filter: true,
  loading: false,
  disabled: false,
  readonly: false,
  error: '',
  helperText: '',
  hint: '',
  hintText: true,
  helpIcon: false,
  helpText: '',
  id: undefined
});

const displayHelper = computed(() => (props.hintText ? (props.hint || props.helperText || '') : ''));

const resolvedRequiredIndicator = computed<'default' | 'asterisk' | 'optional'>(() => {
  if (props.requiredIndicator) return props.requiredIndicator;
  if (props.required) return 'asterisk';
  if (props.optional) return 'optional';
  return 'default';
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'update:selectedId', id: number | string | null): void;
  (e: 'select', option: ComboboxOption): void;
  (e: 'create', value: string): void;
  (e: 'search', query: string): void;
}>();

const instanceUid = Math.random().toString(36).slice(2, 9);
const listboxId = computed(() => (props.id ? `${props.id}-listbox` : `qmt-combo-lb-${instanceUid}`));
const getOptionDomId = (idx: number) => `${listboxId.value}-opt-${idx}`;

const isOpen = ref(false);
const searchQuery = ref('');
const highlightedIndex = ref(-1);
const comboboxRef = ref<HTMLElement | null>(null);
const optionsListRef = ref<HTMLElement | null>(null);
const searchInputRef = ref<HTMLInputElement | null>(null);

const cleanStr = (s: string) => s.toLowerCase().replace(/[\s\-_+()]/g, '');

const filteredOptions = computed(() => {
  if (!props.filter) return props.options;
  const rawQuery = searchQuery.value.trim().toLowerCase();
  if (!rawQuery) return props.options;
  const normalizedQuery = cleanStr(rawQuery);

  return props.options.filter((opt) => {
    if (opt.title.toLowerCase().includes(rawQuery) || cleanStr(opt.title).includes(normalizedQuery)) {
      return true;
    }
    if (opt.subtitle && (opt.subtitle.toLowerCase().includes(rawQuery) || cleanStr(opt.subtitle).includes(normalizedQuery))) {
      return true;
    }
    if (opt.badge && opt.badge.toLowerCase().includes(rawQuery)) {
      return true;
    }
    if (String(opt.id).toLowerCase().includes(rawQuery)) {
      return true;
    }
    if (opt.raw && typeof opt.raw === 'object') {
      for (const val of Object.values(opt.raw)) {
        if (typeof val === 'string' || typeof val === 'number') {
          const strVal = String(val).toLowerCase();
          if (strVal.includes(rawQuery) || cleanStr(strVal).includes(normalizedQuery)) {
            return true;
          }
        }
      }
    }
    return false;
  });
});

const hasExactMatch = computed(() => {
  const query = searchQuery.value.trim().toLowerCase();
  if (!query) return false;
  return props.options.some((opt) => opt.title.toLowerCase() === query);
});

const activeDescendantId = computed(() => {
  if (!isOpen.value || highlightedIndex.value < 0) return undefined;
  if (highlightedIndex.value >= filteredOptions.value.length) return undefined;
  return getOptionDomId(highlightedIndex.value);
});

const scrollHighlightedIntoView = () => {
  nextTick(() => {
    if (!optionsListRef.value || highlightedIndex.value < 0) return;
    const el = optionsListRef.value.querySelector<HTMLElement>(`#${getOptionDomId(highlightedIndex.value)}`);
    el?.scrollIntoView({ block: 'nearest' });
  });
};

const toggleDropdown = () => {
  if (props.disabled || props.readonly) return;
  if (isOpen.value) {
    closeDropdown();
  } else {
    openDropdown();
  }
};

const openDropdown = () => {
  if (props.disabled || props.readonly) return;
  isOpen.value = true;
  searchQuery.value = props.modelValue || '';
  const selectedIdx = filteredOptions.value.findIndex((o) => o.title === props.modelValue);
  highlightedIndex.value = selectedIdx >= 0 ? selectedIdx : (filteredOptions.value.length > 0 ? 0 : -1);
  nextTick(() => {
    searchInputRef.value?.focus();
    searchInputRef.value?.select();
    scrollHighlightedIntoView();
  });
};

const closeDropdown = (commitTypedText = true) => {
  if (commitTypedText && searchQuery.value.trim() && searchQuery.value.trim() !== props.modelValue) {
    commitCustomValue(searchQuery.value.trim());
  }
  isOpen.value = false;
  highlightedIndex.value = -1;
};

const { notifyUserEdit } = useFormFieldSync({
  kind: 'combobox',
  getLabel: () => props.label || props.placeholder || 'combobox',
  getValue: () => ({ modelValue: props.modelValue, selectedId: props.selectedId }),
  setValue: (val) => {
    if (val && typeof val === 'object') {
      emit('update:modelValue', val.modelValue ?? '');
      emit('update:selectedId', val.selectedId ?? null);
    }
  },
  getElement: () => comboboxRef.value
});

const selectOption = (opt: ComboboxOption) => {
  if (props.disabled || props.readonly) return;
  emit('update:modelValue', opt.title);
  emit('update:selectedId', opt.id);
  emit('select', opt);
  notifyUserEdit(opt.title);
  isOpen.value = false;
  highlightedIndex.value = -1;
};

const commitCustomValue = (val: string) => {
  const trimmed = val.trim();
  if (!trimmed || props.disabled || props.readonly) return;
  emit('update:modelValue', trimmed);
  emit('update:selectedId', null);
  emit('create', trimmed);
  notifyUserEdit(trimmed);
  isOpen.value = false;
  highlightedIndex.value = -1;
};

const handleSearchInput = () => {
  highlightedIndex.value = filteredOptions.value.length > 0 ? 0 : -1;
  emit('search', searchQuery.value);
};

const handleTriggerKeyDown = (e: KeyboardEvent) => {
  if (props.disabled || props.readonly) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    openDropdown();
  }
};

const handleKeyDown = (e: KeyboardEvent) => {
  const len = filteredOptions.value.length;
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (len === 0) return;
    highlightedIndex.value = (highlightedIndex.value + 1) % len;
    scrollHighlightedIntoView();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (len === 0) return;
    highlightedIndex.value = highlightedIndex.value <= 0 ? len - 1 : highlightedIndex.value - 1;
    scrollHighlightedIntoView();
  } else if (e.key === 'Home') {
    if (len > 0 && document.activeElement !== searchInputRef.value) {
      e.preventDefault();
      highlightedIndex.value = 0;
      scrollHighlightedIntoView();
    }
  } else if (e.key === 'End') {
    if (len > 0 && document.activeElement !== searchInputRef.value) {
      e.preventDefault();
      highlightedIndex.value = len - 1;
      scrollHighlightedIntoView();
    }
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (highlightedIndex.value >= 0 && highlightedIndex.value < len) {
      selectOption(filteredOptions.value[highlightedIndex.value]);
    } else if (len === 1 && !hasExactMatch.value) {
      selectOption(filteredOptions.value[0]);
    } else if (len > 0 && hasExactMatch.value) {
      const match = filteredOptions.value.find(
        (opt) => opt.title.toLowerCase() === searchQuery.value.trim().toLowerCase()
      );
      if (match) selectOption(match);
      else commitCustomValue(searchQuery.value);
    } else if (searchQuery.value.trim()) {
      commitCustomValue(searchQuery.value);
    }
  } else if (e.key === 'Escape') {
    e.preventDefault();
    searchQuery.value = '';
    closeDropdown(false);
  }
};

const handleClickOutside = (e: MouseEvent) => {
  if (comboboxRef.value && !comboboxRef.value.contains(e.target as Node)) {
    closeDropdown(true);
  }
};

onMounted(() => {
  document.addEventListener('mousedown', handleClickOutside);
});

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', handleClickOutside);
});
</script>

<template>
  <div
    ref="comboboxRef"
    class="combobox-control-wrapper"
    :class="[
      `is-size-${size}`,
      {
        'has-error': !!error,
        'is-disabled': disabled,
        'is-readonly': readonly && !disabled,
        'is-loading': loading,
        'is-open': isOpen
      }
    ]"
  >
    <!-- Label (Figma _Label 5288:9243) -->
    <label v-if="label" :for="id" class="combobox-label">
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

    <!-- Trigger Box (APG combobox) -->
    <div
      :id="id"
      role="combobox"
      :tabindex="disabled ? -1 : 0"
      :aria-expanded="isOpen"
      :aria-controls="isOpen ? listboxId : undefined"
      :aria-activedescendant="activeDescendantId"
      :aria-disabled="disabled ? 'true' : undefined"
      :aria-readonly="readonly ? 'true' : undefined"
      :aria-busy="loading ? 'true' : undefined"
      :aria-invalid="error ? 'true' : undefined"
      aria-autocomplete="list"
      aria-haspopup="listbox"
      class="combobox-trigger"
      :class="{ 'has-value': !!modelValue }"
      @click="toggleDropdown"
      @keydown="handleTriggerKeyDown"
    >
      <span class="combobox-display-text" :class="{ 'is-placeholder': !modelValue }">
        {{ modelValue || placeholder }}
      </span>
      <span class="combobox-trailing-icons">
        <Loader2 v-if="loading" :size="16" class="combobox-spinner" aria-hidden="true" />
        <AlertCircle v-else-if="error" :size="16" class="combobox-error-icon" aria-hidden="true" />
        <span
          v-else-if="helpIcon || helpText"
          class="combobox-help-icon"
          :title="helpText || undefined"
        >
          <HelpCircle :size="16" />
        </span>
        <ChevronDown :size="20" class="combobox-chevron" :class="{ 'is-rotated': isOpen }" />
      </span>
    </div>

    <!-- Dropdown Popover -->
    <div v-if="isOpen" class="combobox-popover">
      <div class="combobox-search-box">
        <Search :size="14" class="combobox-search-icon" />
        <input
          ref="searchInputRef"
          v-model="searchQuery"
          type="text"
          class="combobox-search-input"
          :placeholder="searchPlaceholder"
          :aria-activedescendant="activeDescendantId"
          :aria-controls="listboxId"
          @input="handleSearchInput"
          @keydown="handleKeyDown"
        />
      </div>

      <div v-if="loading" class="combobox-empty-state combobox-loading-state">
        <Loader2 :size="15" class="combobox-spinner" aria-hidden="true" />
        <span>Loading...</span>
      </div>

      <div
        v-else-if="filteredOptions.length > 0"
        :id="listboxId"
        ref="optionsListRef"
        role="listbox"
        class="combobox-options-list"
      >
        <div
          v-for="(opt, idx) in filteredOptions"
          :id="getOptionDomId(idx)"
          :key="String(opt.id)"
          role="option"
          :aria-selected="opt.title === modelValue"
          class="combobox-item"
          :class="{
            'is-selected': opt.title === modelValue,
            'is-highlighted': highlightedIndex === idx
          }"
          @mouseenter="highlightedIndex = idx"
          @click="selectOption(opt)"
        >
          <div class="combobox-item-info">
            <span class="combobox-item-title">{{ opt.title }}</span>
            <span v-if="opt.subtitle" class="combobox-item-subtitle">{{ opt.subtitle }}</span>
          </div>
          <div v-if="opt.badge" class="combobox-item-meta">
            <span class="combobox-item-badge">{{ opt.badge }}</span>
          </div>
        </div>
      </div>

      <div v-else-if="!searchQuery.trim()" class="combobox-empty-state">
        <span>No entries available</span>
      </div>

      <div
        v-if="searchQuery.trim() && !hasExactMatch"
        class="combobox-create-btn"
        @click="commitCustomValue(searchQuery)"
      >
        <Plus :size="14" class="create-plus-icon" />
        <span>{{ createLabelPrefix ? `${createLabelPrefix} "${searchQuery.trim()}"` : (createLabel || 'Create and Continue') }}</span>
      </div>
    </div>

    <!-- Error / Helper Text -->
    <p v-if="error" class="error-text">{{ error }}</p>
    <p v-else-if="displayHelper" class="helper-text">{{ displayHelper }}</p>
  </div>
</template>

<style scoped>
.combobox-control-wrapper {
  --_input-height: var(--qmt-input-md-height, 44px);
  --_input-padding-x: var(--qmt-input-md-padding-x, 14px);
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--qmt-input-field-gap, 6px);
  width: 100%;
  font-family: var(--qmt-font-family-sans);
}

.combobox-control-wrapper.is-size-sm {
  --_input-height: var(--qmt-input-sm-height, 40px);
  --_input-padding-x: var(--qmt-input-sm-padding-x, 12px);
}

.combobox-control-wrapper.is-size-lg {
  --_input-height: var(--qmt-input-lg-height, 48px);
  --_input-padding-x: var(--qmt-input-lg-padding-x, 16px);
}

.combobox-label {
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

/* Trigger Box (Figma sm 40 · md 44 · lg 48) */
.combobox-trigger {
  width: 100%;
  height: var(--_input-height);
  padding: 0 var(--_input-padding-x);
  background-color: var(--qmt-input-bg, #ffffff);
  border: var(--qmt-input-border-width, 1px) solid var(--qmt-input-border, #d4d4d4);
  border-radius: var(--qmt-input-radius, 8px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--qmt-input-gap, 8px);
  cursor: pointer;
  outline: none;
  user-select: none;
  box-shadow: 0 1px 2px 0 var(--qmt-color-shadow-faint);
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
}

.combobox-control-wrapper.is-open .combobox-trigger,
.combobox-control-wrapper:not(.is-disabled):not(.is-readonly) .combobox-trigger:hover,
.combobox-trigger:focus-visible {
  border-color: var(--qmt-input-border-focus, #83bff6);
}

.combobox-control-wrapper.is-open .combobox-trigger,
.combobox-trigger:focus-visible {
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-brand, #e1eefd),
    0 1px 2px 0 var(--qmt-color-shadow-faint);
}

.combobox-control-wrapper.is-readonly .combobox-trigger {
  background-color: var(--qmt-input-bg-readonly, #f5f5f5);
  box-shadow: none;
  cursor: default;
}

.combobox-control-wrapper.is-readonly .combobox-trigger:focus-visible {
  box-shadow: none;
  border-color: var(--qmt-input-border, #d4d4d4);
}

.combobox-control-wrapper.has-error .combobox-trigger {
  border-color: var(--qmt-input-border-error, #ffa2a2);
}

.combobox-control-wrapper.has-error.is-open .combobox-trigger,
.combobox-control-wrapper.has-error .combobox-trigger:focus-visible {
  border-color: var(--qmt-input-border-error, #ffa2a2);
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-error, #ffe2e2),
    0 1px 2px 0 var(--qmt-color-shadow-faint);
}

.combobox-control-wrapper.is-disabled .combobox-trigger {
  background-color: var(--qmt-input-bg-disabled, #fafafa);
  color: var(--qmt-input-fg-disabled, #a1a1a1);
  border-color: var(--qmt-input-border-disabled, #d4d4d4);
  cursor: not-allowed;
}

.combobox-display-text {
  font-size: var(--qmt-input-value-size, 16px);
  line-height: var(--qmt-input-value-line-height, 24px);
  color: var(--qmt-input-fg, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

.combobox-display-text.is-placeholder {
  color: var(--qmt-input-placeholder, #737373);
}

.combobox-trailing-icons {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.combobox-error-icon {
  color: var(--qmt-input-error-icon, #e7000b);
  flex-shrink: 0;
}

.combobox-help-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--qmt-input-help-icon, #737373);
  cursor: help;
  flex-shrink: 0;
}

.combobox-spinner {
  color: var(--qmt-input-icon, #737373);
  flex-shrink: 0;
  animation: qmt-combo-spin 0.75s linear infinite;
}

@keyframes qmt-combo-spin {
  to {
    transform: rotate(360deg);
  }
}

.combobox-chevron {
  color: var(--qmt-input-icon, #737373);
  flex-shrink: 0;
  transition: transform 0.2s ease;
}

.combobox-chevron.is-rotated {
  transform: rotate(180deg);
}

/* Popover Panel */
.combobox-popover {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  z-index: 60;
  background: var(--qmt-input-popover-bg, #ffffff);
  border: 1px solid var(--qmt-input-popover-border, #e5e5e5);
  border-radius: var(--qmt-input-popover-radius, 8px);
  padding: 6px;
  box-shadow:
    0 12px 16px -4px var(--qmt-color-shadow-medium, rgba(10, 13, 18, 0.14)),
    0 4px 6px -2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05));
}

.combobox-search-box {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
}

.combobox-search-icon {
  position: absolute;
  left: 10px;
  color: var(--qmt-input-icon, #737373);
  pointer-events: none;
}

.combobox-search-input {
  width: 100%;
  height: 36px;
  padding: 0 12px 0 32px;
  border: 1px solid var(--qmt-input-border, #d4d4d4);
  border-radius: 6px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--qmt-input-fg, #404040);
  outline: none;
  background: var(--qmt-input-bg, #ffffff);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.combobox-search-input:focus {
  border-color: var(--qmt-input-border-focus, #83bff6);
  box-shadow: 0 0 0 3px var(--qmt-color-focus-ring-brand, #e1eefd);
}

.combobox-options-list {
  max-height: 190px;
  overflow-y: auto;
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: var(--qmt-input-option-spacing, 2px);
  scrollbar-width: thin;
  scrollbar-color: var(--alias-color-border-primary, #d4d4d4) transparent;
}

.combobox-options-list::-webkit-scrollbar {
  width: 5px;
}

.combobox-options-list::-webkit-scrollbar-track {
  background: transparent;
}

.combobox-options-list::-webkit-scrollbar-thumb {
  background: var(--alias-color-border-primary, #d4d4d4);
  border-radius: 4px;
}

.combobox-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--qmt-input-option-padding-y, 8px) var(--qmt-input-option-padding-x, 10px);
  border-radius: var(--qmt-input-option-radius, 6px);
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.combobox-item:hover,
.combobox-item.is-highlighted,
.combobox-item.is-selected {
  background-color: var(--qmt-input-option-bg-active, #f5f5f5);
}

.combobox-item-info {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.combobox-item-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.combobox-item-subtitle {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.combobox-item-meta {
  display: flex;
  align-items: center;
  gap: 6px;
}

.combobox-item-badge {
  font-size: var(--qmt-font-size-xs, 11px);
  padding: 1px 6px;
  border-radius: 4px;
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-tertiary, #737373);
  font-weight: 500;
}

.combobox-empty-state {
  padding: 12px 10px;
  text-align: center;
  font-size: var(--qmt-input-hint-size, 12px);
  color: var(--alias-color-text-tertiary, #a1a1a1);
}

.combobox-loading-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.combobox-create-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  margin-top: 6px;
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  border-radius: 8px;
  transition: background-color 0.12s ease;
}

.combobox-create-btn:hover {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
}

.create-plus-icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
  flex-shrink: 0;
}

/* Helper & Error */
.helper-text {
  font-size: var(--qmt-input-hint-size, 12px);
  line-height: var(--qmt-input-hint-line-height, 18px);
  color: var(--qmt-input-hint, #737373);
  margin: 0;
}

.error-text {
  font-size: var(--qmt-input-hint-size, 12px);
  line-height: var(--qmt-input-hint-line-height, 18px);
  color: var(--qmt-input-hint-error, #c10007);
  margin: 0;
}
</style>
