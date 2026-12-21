<!--
  Email-First Core User Lookup & Inline Create Trigger
  Schema alignment: Common Module User / UserDetail -> Procurement SupplierUser.portal_user_id
  - Shows up to 4 matching existing User accounts while typing an email.
  - Selecting a match binds portal_user_id and emits `select` so profile fields autofill.
  - If no exact match exists, offers "+ Create new user for <email>" so a new User + UserDetail
    record can be created right in place.
  - Teleported to <body> so popovers never clip inside DynamicSubTable horizontal scroll wrappers.
-->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { AlertCircle, Link2, Plus, UserCheck, X } from 'lucide-vue-next';
import {
  formatCoreUserCode,
  normalizeEmail,
  searchCoreUsersByEmail,
  type CoreUserRecord
} from '../../../utils/coreUsersData';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Props {
  modelValue: string;
  selectedUserId?: number | null;
  excludeUserIds?: number[];
  label?: string;
  required?: boolean;
  optional?: boolean;
  optionalText?: string;
  requiredIndicator?: 'default' | 'asterisk' | 'optional';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  readonly?: boolean;
  error?: string;
  hint?: string;
  variant?: 'default' | 'cell';
  maxSuggestions?: number;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  selectedUserId: null,
  excludeUserIds: () => [],
  label: '',
  required: false,
  optional: false,
  optionalText: '(Optional)',
  requiredIndicator: undefined,
  size: 'md',
  disabled: false,
  readonly: false,
  error: '',
  hint: '',
  variant: 'default',
  maxSuggestions: 4
});

const resolvedRequiredIndicator = computed<'default' | 'asterisk' | 'optional'>(() => {
  if (props.requiredIndicator) return props.requiredIndicator;
  if (props.required) return 'asterisk';
  if (props.optional) return 'optional';
  return 'default';
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'select', user: CoreUserRecord): void;
  (e: 'clear'): void;
  (e: 'create-new', email: string): void;
}>();

const wrapRef = ref<HTMLElement | null>(null);
const inputRef = ref<HTMLInputElement | null>(null);
const popoverRef = ref<HTMLElement | null>(null);

const isOpen = ref(false);
const activeIndex = ref(0);
const popoverStyle = ref<Record<string, string>>({});

const suggestions = computed(() =>
  searchCoreUsersByEmail(props.modelValue, props.excludeUserIds, props.maxSuggestions)
);

const exactMatch = computed(() => {
  const q = normalizeEmail(props.modelValue);
  if (!q) return undefined;
  return suggestions.value.find((u) => normalizeEmail(u.email) === q);
});

const showCreateOption = computed(() => {
  const trimmed = (props.modelValue || '').trim();
  if (!trimmed || props.selectedUserId) return false;
  return !exactMatch.value;
});

const isTypedEmailValid = computed(() => EMAIL_PATTERN.test((props.modelValue || '').trim()));

const updatePopoverPosition = () => {
  const anchor = wrapRef.value;
  if (!anchor) return;
  const rect = anchor.getBoundingClientRect();
  const width = Math.max(rect.width, 300);
  const estimatedHeight = 250;
  const spaceBelow = window.innerHeight - rect.bottom;
  const openAbove = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

  let left = rect.left;
  if (left + width > window.innerWidth - 12) {
    left = Math.max(12, window.innerWidth - width - 12);
  }

  popoverStyle.value = {
    position: 'fixed',
    top: openAbove ? 'auto' : `${Math.round(rect.bottom + 4)}px`,
    bottom: openAbove ? `${Math.round(window.innerHeight - rect.top + 4)}px` : 'auto',
    left: `${Math.round(left)}px`,
    width: `${Math.round(width)}px`,
    zIndex: '99999'
  };
};

const openDropdown = () => {
  if (props.disabled || props.readonly) return;
  isOpen.value = true;
  activeIndex.value = 0;
  nextTick(updatePopoverPosition);
};

const closeDropdown = () => {
  isOpen.value = false;
  activeIndex.value = 0;
};

const handleInput = (event: Event) => {
  const val = (event.target as HTMLInputElement).value;
  emit('update:modelValue', val);
  if (props.selectedUserId) {
    emit('clear');
  }
  activeIndex.value = 0;
  if (!isOpen.value) {
    openDropdown();
  } else {
    nextTick(updatePopoverPosition);
  }
};

const handleFocus = () => {
  if (!props.selectedUserId) {
    openDropdown();
  }
};

const selectUser = (user: CoreUserRecord) => {
  emit('update:modelValue', user.email);
  emit('select', user);
  closeDropdown();
};

const handleCreateNew = () => {
  emit('create-new', (props.modelValue || '').trim());
  closeDropdown();
};

const handleClearLinked = () => {
  emit('clear');
  emit('update:modelValue', '');
  nextTick(() => {
    inputRef.value?.focus();
    openDropdown();
  });
};

const totalActionableItems = computed(
  () => suggestions.value.length + (showCreateOption.value ? 1 : 0)
);

const handleKeyDown = (event: KeyboardEvent) => {
  if (props.disabled || props.readonly) return;
  if (!isOpen.value) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      openDropdown();
    }
    return;
  }

  if (event.key === 'Escape') {
    event.preventDefault();
    closeDropdown();
  } else if (event.key === 'ArrowDown') {
    event.preventDefault();
    if (totalActionableItems.value > 0) {
      activeIndex.value = (activeIndex.value + 1) % totalActionableItems.value;
    }
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    if (totalActionableItems.value > 0) {
      activeIndex.value =
        (activeIndex.value - 1 + totalActionableItems.value) % totalActionableItems.value;
    }
  } else if (event.key === 'Enter') {
    event.preventDefault();
    if (activeIndex.value < suggestions.value.length) {
      selectUser(suggestions.value[activeIndex.value]);
    } else if (showCreateOption.value) {
      handleCreateNew();
    }
  }
};

const handleOutsidePointerDown = (event: MouseEvent) => {
  const target = event.target as Node;
  if (
    wrapRef.value &&
    !wrapRef.value.contains(target) &&
    (!popoverRef.value || !popoverRef.value.contains(target))
  ) {
    closeDropdown();
  }
};

const handleWindowScrollOrResize = () => {
  if (isOpen.value) updatePopoverPosition();
};

onMounted(() => {
  document.addEventListener('mousedown', handleOutsidePointerDown);
  window.addEventListener('resize', handleWindowScrollOrResize);
  window.addEventListener('scroll', handleWindowScrollOrResize, true);
});

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', handleOutsidePointerDown);
  window.removeEventListener('resize', handleWindowScrollOrResize);
  window.removeEventListener('scroll', handleWindowScrollOrResize, true);
});

const statusSubtext = computed(() => {
  if (props.variant !== 'cell') return '';
  if (props.selectedUserId) {
    return `Linked · ${formatCoreUserCode(props.selectedUserId)}`;
  }
  if ((props.modelValue || '').trim() && isTypedEmailValid.value) {
    return 'New user — will create account';
  }
  return '';
});
</script>

<template>
  <div
    class="user-email-lookup"
    :class="[
      `is-variant-${variant}`,
      `is-size-${size}`,
      {
        'has-error': Boolean(error),
        'is-disabled': disabled,
        'is-readonly': readonly && !disabled,
        'is-linked': Boolean(selectedUserId)
      }
    ]"
  >
    <label v-if="label && variant === 'default'" class="lookup-label">
      <span>{{ label }}</span>
      <span v-if="resolvedRequiredIndicator === 'asterisk'" class="lookup-required" aria-hidden="true">*</span>
      <span v-else-if="resolvedRequiredIndicator === 'optional'" class="lookup-optional">{{ optionalText }}</span>
    </label>

    <div ref="wrapRef" class="lookup-input-box">
      <input
        ref="inputRef"
        type="email"
        autocomplete="off"
        class="lookup-input"
        :value="modelValue"
        :disabled="disabled"
        :readonly="readonly"
        @input="handleInput"
        @focus="handleFocus"
        @keydown="handleKeyDown"
      />

      <div class="lookup-trailing">
        <AlertCircle v-if="error && variant === 'default'" :size="15" class="lookup-error-icon" aria-hidden="true" />
        <button
          v-if="selectedUserId && !disabled"
          type="button"
          class="lookup-clear-btn"
          title="Unlink user and search another email"
          aria-label="Unlink user"
          @mousedown.prevent
          @click.stop="handleClearLinked"
        >
          <X :size="13" />
        </button>
      </div>
    </div>

    <!-- Cell-mode inline feedback / quiet link status -->
    <span v-if="variant === 'cell' && error" class="lookup-cell-feedback is-error">
      {{ error }}
    </span>
    <span v-else-if="variant === 'cell' && statusSubtext" class="lookup-cell-feedback" :class="{ 'is-linked-text': Boolean(selectedUserId) }">
      <UserCheck v-if="selectedUserId" :size="11" class="lookup-mini-icon" />
      <Link2 v-else :size="11" class="lookup-mini-icon" />
      <span>{{ statusSubtext }}</span>
    </span>

    <!-- Default-mode error / hint -->
    <p v-if="variant === 'default' && error" class="lookup-hint is-error">{{ error }}</p>
    <p v-else-if="variant === 'default' && hint" class="lookup-hint">{{ hint }}</p>

    <!-- Teleported Suggestions Popover -->
    <Teleport to="body">
      <div
        v-if="isOpen && (suggestions.length > 0 || showCreateOption)"
        ref="popoverRef"
        class="lookup-popover"
        :style="popoverStyle"
        role="listbox"
        @mousedown.prevent
      >
        <div v-if="suggestions.length > 0" class="lookup-popover-section">
          <div class="lookup-popover-heading">Existing Users</div>
          <button
            v-for="(user, idx) in suggestions"
            :key="user.id"
            type="button"
            class="lookup-option"
            :class="{ 'is-active': activeIndex === idx }"
            role="option"
            :aria-selected="activeIndex === idx"
            @mouseenter="activeIndex = idx"
            @click="selectUser(user)"
          >
            <div class="lookup-option-main">
              <span class="lookup-option-email">{{ user.email }}</span>
              <span class="lookup-option-meta">{{ user.full_name }} · {{ user.phone }}</span>
            </div>
            <span class="lookup-option-code tabular-nums">{{ formatCoreUserCode(user.id) }}</span>
          </button>
        </div>

        <div v-else-if="!showCreateOption" class="lookup-empty">
          No matching users found
        </div>

        <div v-if="showCreateOption" class="lookup-create-wrap" :class="{ 'has-divider': suggestions.length > 0 }">
          <button
            type="button"
            class="lookup-create-btn"
            :class="{ 'is-active': activeIndex === suggestions.length }"
            @mouseenter="activeIndex = suggestions.length"
            @click="handleCreateNew"
          >
            <Plus :size="14" class="lookup-create-icon" />
            <span class="lookup-create-text">
              Create new user for <strong>{{ modelValue.trim() }}</strong>
            </span>
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.user-email-lookup {
  --_input-height: var(--qmt-input-md-height, 44px);
  --_input-padding-x: var(--qmt-input-md-padding-x, 14px);
  display: flex;
  flex-direction: column;
  width: 100%;
  font-family: var(--qmt-font-family-sans);
  letter-spacing: 0;
}

.user-email-lookup.is-size-sm {
  --_input-height: var(--qmt-input-sm-height, 40px);
  --_input-padding-x: var(--qmt-input-sm-padding-x, 12px);
}

.user-email-lookup.is-size-lg {
  --_input-height: var(--qmt-input-lg-height, 48px);
  --_input-padding-x: var(--qmt-input-lg-padding-x, 16px);
}

.is-variant-default {
  gap: var(--qmt-input-field-gap, 6px);
}

.is-variant-cell {
  min-height: 42px;
  justify-content: center;
  padding: 0;
}

.lookup-label {
  font-size: var(--qmt-input-label-size, 14px);
  font-weight: var(--qmt-input-label-weight, 600);
  line-height: var(--qmt-input-label-line-height, 20px);
  color: var(--qmt-input-label, #404040);
  display: inline-flex;
  align-items: center;
  gap: var(--qmt-input-label-gap, 2px);
}

.lookup-required {
  color: var(--qmt-input-required, #c10007);
  font-weight: 600;
}

.lookup-optional {
  color: var(--qmt-input-optional-fg, #737373);
  font-weight: 400;
}

.lookup-input-box {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
}

/* Default form / modal input styling */
.is-variant-default .lookup-input-box {
  height: var(--_input-height);
  border: var(--qmt-input-border-width, 1px) solid var(--qmt-input-border, #d4d4d4);
  border-radius: var(--qmt-input-radius, 8px);
  background-color: var(--qmt-input-bg, #ffffff);
  box-shadow: 0 1px 2px 0 var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05));
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.is-variant-default.is-readonly .lookup-input-box {
  background-color: var(--qmt-input-bg-readonly, #f5f5f5);
  box-shadow: none;
}

.is-variant-default .lookup-input-box:hover {
  border-color: var(--qmt-input-border-focus, #83bff6);
}

.is-variant-default .lookup-input-box:focus-within {
  border-color: var(--qmt-input-border-focus, #83bff6);
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-brand, #e1eefd),
    0 1px 2px 0 var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05));
}

.is-variant-default.has-error .lookup-input-box {
  border-color: var(--qmt-input-border-error, #ffa2a2);
}

.is-variant-default.has-error .lookup-input-box:focus-within {
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-error, #ffe2e2),
    0 1px 2px 0 var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05));
}

.is-variant-default.is-disabled .lookup-input-box {
  background-color: var(--qmt-input-bg-disabled, #fafafa);
  border-color: var(--qmt-input-border-disabled, #d4d4d4);
}

.lookup-input {
  width: 100%;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  letter-spacing: 0;
  box-sizing: border-box;
}

.is-variant-default .lookup-input {
  height: 100%;
  padding: 0 36px 0 var(--_input-padding-x);
  font-size: var(--qmt-input-value-size, 16px);
  line-height: var(--qmt-input-value-line-height, 24px);
}

.is-variant-cell .lookup-input {
  padding: 8px 28px 2px 14px;
  min-height: 26px;
}

.is-variant-cell:not(.has-error) .lookup-input:only-child {
  padding-right: 14px;
}

.is-variant-cell.has-error {
  background-color: var(--alias-color-background-error-surface, #fef2f2);
  box-shadow: inset 0 0 0 1.5px var(--qmt-input-border-error, #ffa2a2);
}

.lookup-input:disabled {
  color: var(--alias-color-text-tertiary, #737373);
  cursor: not-allowed;
}

.lookup-trailing {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.lookup-error-icon {
  color: var(--alias-color-icon-error, #e7000b);
}

.lookup-clear-btn {
  width: 20px;
  height: 20px;
  padding: 0;
  border: none;
  border-radius: 9999px;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.12s ease, color 0.12s ease;
}

.lookup-clear-btn:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.lookup-cell-feedback {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 14px 6px 14px;
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
  background: transparent;
}

.lookup-cell-feedback.is-linked-text {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.lookup-cell-feedback.is-error {
  color: var(--qmt-input-hint-error, #c10007);
}

.lookup-mini-icon {
  flex-shrink: 0;
}

.lookup-hint {
  margin: 0;
  font-size: var(--qmt-input-hint-size, 12px);
  line-height: var(--qmt-input-hint-line-height, 18px);
  color: var(--qmt-input-hint, #737373);
}

.lookup-hint.is-error {
  color: var(--qmt-input-hint-error, #c10007);
}
</style>

<style>
/* Teleported popover styles (must be global because content renders under <body>) */
.lookup-popover {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-xl, 12px);
  padding: 6px;
  box-shadow:
    0 12px 24px -6px var(--qmt-color-shadow-medium, rgba(10, 13, 18, 0.14)),
    0 4px 8px -2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.06));
  font-family: var(--qmt-font-family-sans);
  letter-spacing: 0;
  box-sizing: border-box;
}

.lookup-popover-section {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.lookup-popover-heading {
  padding: 4px 10px 4px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
  background: transparent;
}

.lookup-option {
  width: 100%;
  border: none;
  background: transparent;
  padding: 8px 10px;
  border-radius: var(--alias-radius-lg, 8px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  text-align: left;
  cursor: pointer;
  font-family: var(--qmt-font-family-sans);
  transition: background-color 0.12s ease;
}

.lookup-option:hover,
.lookup-option.is-active {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.lookup-option-main {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  background: transparent;
}

.lookup-option-email {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lookup-option-meta {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lookup-option-code {
  flex-shrink: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  line-height: 16px;
  padding: 2px 6px;
  border-radius: var(--alias-radius-md, 6px);
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-text-tertiary, #737373);
}

.lookup-empty {
  padding: 10px;
  text-align: center;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.lookup-create-wrap.has-divider {
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.lookup-create-btn {
  width: 100%;
  border: none;
  background: transparent;
  padding: 8px 10px;
  border-radius: var(--alias-radius-lg, 8px);
  display: flex;
  align-items: center;
  gap: 8px;
  text-align: left;
  cursor: pointer;
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 18px;
  color: var(--alias-color-text-brand-primary, #0b529c);
  transition: background-color 0.12s ease;
}

.lookup-create-btn:hover,
.lookup-create-btn.is-active {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
}

.lookup-create-icon {
  flex-shrink: 0;
  color: var(--alias-color-icon-brand, #0b529c);
}

.lookup-create-text {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
