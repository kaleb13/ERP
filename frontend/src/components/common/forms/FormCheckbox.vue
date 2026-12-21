<!--
  Authoritative QMT FormCheckbox Component (Figma 3345:19141)
  ==============================================================
  WHEN TO USE (SCENARIOS & PLACES):
  - Form submission models & modals: Statutory compliance flags, policy conditions, governance requirements,
    and boolean entity fields saved on form submission (e.g., `is_mandatory`, `active`, `requires_guarantee`).
  - Settings with smaller Title + Description: Always pair a concise title (`12.5px` Medium `#404040`)
    with a crisp supporting description (`11.5px` Regular `#737373`) in pages and modals.
  - Table boolean columns: Used inside data tables & `DynamicSubTable` columns alongside a `Yes` / `No`
    label so table columns share the exact same checkbox visual language as pages and modals.
  - Table row selection: Used in table lead cells (`th-lead` / `td-lead`) for single and bulk row selection.
  - Supports indeterminate state (`indeterminate: true`) for partial multi-select parent checkboxes.

  WHEN NOT TO USE:
  - DO NOT use for instant runtime preferences that apply immediately without saving (use `FormToggle.vue`).
  - DO NOT use raw browser `<input type="checkbox">` elements.
-->
<script setup lang="ts">
import { Comment, Fragment, Text, computed, onMounted, ref, useSlots, watch, type VNode } from 'vue';
import { useFormFieldSync } from '../../../composables/useUnsavedFormGuard';

type CheckboxValue = string | number;

interface Props {
  modelValue?: boolean | CheckboxValue[];
  value?: CheckboxValue;
  indeterminate?: boolean;
  size?: 'sm' | 'md';
  label?: string;
  description?: string;
  ariaLabel?: string;
  disabled?: boolean;
  error?: boolean | string;
  id?: string;
  name?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  value: undefined,
  indeterminate: false,
  size: 'sm',
  label: '',
  description: '',
  ariaLabel: undefined,
  disabled: false,
  error: false,
  id: undefined,
  name: undefined
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean | CheckboxValue[]): void;
  (e: 'change', value: boolean | CheckboxValue[]): void;
}>();

const slots = useSlots();
const inputRef = ref<HTMLInputElement | null>(null);

const isSrOnlyVNode = (vnode: VNode): boolean => {
  if (vnode.type === Comment) return true;
  if (vnode.type === Text) return String(vnode.children ?? '').trim() === '';
  if (vnode.type === Fragment && Array.isArray(vnode.children)) {
    return (vnode.children as VNode[]).every(isSrOnlyVNode);
  }
  const cls = vnode.props?.class;
  if (typeof cls === 'string') {
    return cls.split(/\s+/).includes('sr-only');
  }
  if (Array.isArray(cls)) {
    return cls.some((c) => typeof c === 'string' && c.split(/\s+/).includes('sr-only'));
  }
  if (cls && typeof cls === 'object') {
    return Boolean((cls as Record<string, unknown>)['sr-only']);
  }
  return false;
};

const hasDefaultSlot = computed(() => Boolean(slots.default));

const hasVisibleDefaultSlot = computed(() => {
  if (!slots.default) return false;
  const vnodes = slots.default();
  if (!vnodes.length) return false;
  return !vnodes.every(isSrOnlyVNode);
});

const hasVisibleMeta = computed(() =>
  Boolean(props.label || props.description || errorMessage.value || hasVisibleDefaultSlot.value)
);

const isStandalone = computed(() => !hasVisibleMeta.value);
const hasDescription = computed(() => Boolean(props.description || errorMessage.value));

const isChecked = computed(() => {
  if (Array.isArray(props.modelValue)) {
    return props.value !== undefined && props.modelValue.includes(props.value);
  }
  return Boolean(props.modelValue);
});

const hasError = computed(() => Boolean(props.error));
const errorMessage = computed(() => (typeof props.error === 'string' ? props.error : ''));

const syncIndeterminate = () => {
  if (inputRef.value) {
    inputRef.value.indeterminate = Boolean(props.indeterminate);
  }
};

onMounted(syncIndeterminate);
watch(() => props.indeterminate, syncIndeterminate);

const wrapperRef = ref<HTMLElement | null>(null);
const { notifyUserEdit } = useFormFieldSync({
  kind: 'checkbox',
  getLabel: () => props.label || props.ariaLabel || props.name || 'checkbox',
  getValue: () => props.modelValue,
  setValue: (val) => emit('update:modelValue', val),
  getElement: () => wrapperRef.value
});

const onInput = (event: Event) => {
  const target = event.target as HTMLInputElement;
  if (Array.isArray(props.modelValue)) {
    const next = [...props.modelValue];
    if (props.value !== undefined) {
      const idx = next.indexOf(props.value);
      if (target.checked && idx === -1) {
        next.push(props.value);
      } else if (!target.checked && idx !== -1) {
        next.splice(idx, 1);
      }
    }
    emit('update:modelValue', next);
    emit('change', next);
    notifyUserEdit(next);
    return;
  }

  emit('update:modelValue', target.checked);
  emit('change', target.checked);
  notifyUserEdit(target.checked);
};
</script>

<template>
  <label
    ref="wrapperRef"
    class="qmt-checkbox-wrapper"
    :class="[
      `qmt-checkbox--${size}`,
      {
        'is-checked': isChecked,
        'is-indeterminate': indeterminate,
        'is-disabled': disabled,
        'has-error': hasError,
        'is-standalone': isStandalone,
        'has-description': hasDescription
      }
    ]"
  >
    <input
      ref="inputRef"
      type="checkbox"
      :id="id"
      :name="name"
      :value="value"
      :checked="isChecked"
      :disabled="disabled"
      :aria-label="ariaLabel"
      :aria-invalid="hasError || undefined"
      :aria-checked="indeterminate ? 'mixed' : isChecked"
      class="qmt-checkbox-input"
      @change="onInput"
    />

    <span class="qmt-checkbox-box" aria-hidden="true">
      <svg
        v-if="indeterminate"
        class="qmt-checkbox-mark"
        viewBox="0 0 12 12"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M2.5 6H9.5"
          stroke="currentColor"
          :stroke-width="size === 'md' ? 2 : 1.6667"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <svg
        v-else-if="isChecked"
        class="qmt-checkbox-mark"
        viewBox="0 0 12 12"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M10 3L4.5 8.5L2 6"
          stroke="currentColor"
          :stroke-width="size === 'md' ? 2 : 1.6667"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </span>

    <span v-if="hasVisibleMeta" class="qmt-checkbox-meta">
      <span v-if="label || hasVisibleDefaultSlot" class="qmt-checkbox-label">
        <slot>{{ label }}</slot>
      </span>
      <span v-if="description" class="qmt-checkbox-desc">{{ description }}</span>
      <span v-if="errorMessage" class="qmt-checkbox-error">{{ errorMessage }}</span>
    </span>
    <span v-else-if="hasDefaultSlot" class="qmt-checkbox-sr-only">
      <slot />
    </span>
  </label>
</template>

<style scoped>
.qmt-checkbox-wrapper {
  position: relative;
  display: inline-flex;
  align-items: flex-start;
  cursor: pointer;
  user-select: none;
  vertical-align: middle;
  padding: 4px;
  margin: -4px;
}

.qmt-checkbox--sm {
  gap: var(--qmt-checkbox-sm-gap, 8px);
}

.qmt-checkbox--md {
  gap: var(--qmt-checkbox-md-gap, 12px);
}

.qmt-checkbox-wrapper.is-standalone {
  gap: 0;
  align-items: center;
  justify-content: center;
  padding: 4px;
  margin: 0;
}

.qmt-checkbox-input {
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
  margin: 0;
  pointer-events: none;
}

.qmt-checkbox-box {
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  flex-shrink: 0;
  box-sizing: border-box;
  line-height: 0;
  padding: 0;
  background-color: var(--qmt-checkbox-bg, #ffffff);
  border: var(--qmt-checkbox-border-width, 1px) solid var(--qmt-checkbox-border, #d4d4d4);
  color: var(--qmt-checkbox-mark, #ffffff);
  transition: background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}

.qmt-checkbox-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
  pointer-events: none;
}

.qmt-checkbox-wrapper:not(.is-standalone):not(.has-description) {
  align-items: center;
}

.qmt-checkbox-wrapper.has-description .qmt-checkbox-box {
  margin-top: var(--qmt-checkbox-box-offset, 1px);
}

.qmt-checkbox--sm .qmt-checkbox-box {
  width: var(--qmt-checkbox-sm-box-size, 16px);
  height: var(--qmt-checkbox-sm-box-size, 16px);
  border-radius: var(--qmt-checkbox-sm-radius, 4px);
}

.qmt-checkbox--md .qmt-checkbox-box {
  width: var(--qmt-checkbox-md-box-size, 20px);
  height: var(--qmt-checkbox-md-box-size, 20px);
  border-radius: var(--qmt-checkbox-md-radius, 6px);
}

.qmt-checkbox-mark {
  display: block;
  flex-shrink: 0;
  margin: 0;
}

.qmt-checkbox--sm .qmt-checkbox-mark {
  width: 12px;
  height: 12px;
}

.qmt-checkbox--md .qmt-checkbox-mark {
  width: 14px;
  height: 14px;
}

/* Hover - Unchecked */
.qmt-checkbox-wrapper:not(.is-disabled):not(.is-checked):not(.is-indeterminate):hover .qmt-checkbox-box {
  background-color: var(--qmt-checkbox-bg-hover, #f1f7fe);
  border-color: var(--qmt-checkbox-border-hover, #0b529c);
}

/* Focus & Active Press - Unchecked */
.qmt-checkbox-wrapper:not(.is-disabled):active .qmt-checkbox-box,
.qmt-checkbox-input:focus-visible + .qmt-checkbox-box {
  background-color: var(--qmt-checkbox-bg-hover, #f1f7fe);
  border-color: var(--qmt-checkbox-border-focus, #83bff6);
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-checkbox-focus-ring, #e1eefd),
    0 1px 2px 0 var(--qmt-color-shadow-faint, #0a0d120d);
}

/* Checked & Indeterminate */
.qmt-checkbox-wrapper.is-checked .qmt-checkbox-box,
.qmt-checkbox-wrapper.is-indeterminate .qmt-checkbox-box {
  background-color: var(--qmt-checkbox-bg-checked, #0b529c);
  border-color: var(--qmt-checkbox-border-checked, #0b529c);
  color: var(--qmt-checkbox-mark, #ffffff);
}

/* Hover - Checked & Indeterminate */
.qmt-checkbox-wrapper.is-checked:not(.is-disabled):hover .qmt-checkbox-box,
.qmt-checkbox-wrapper.is-indeterminate:not(.is-disabled):hover .qmt-checkbox-box {
  background-color: var(--qmt-checkbox-bg-checked-hover, #0d457f);
  border-color: var(--qmt-checkbox-bg-checked-hover, #0d457f);
}

/* Focus & Active Press - Checked & Indeterminate */
.qmt-checkbox-wrapper.is-checked:not(.is-disabled):active .qmt-checkbox-box,
.qmt-checkbox-wrapper.is-indeterminate:not(.is-disabled):active .qmt-checkbox-box,
.qmt-checkbox-wrapper.is-checked .qmt-checkbox-input:focus-visible + .qmt-checkbox-box,
.qmt-checkbox-wrapper.is-indeterminate .qmt-checkbox-input:focus-visible + .qmt-checkbox-box {
  background-color: var(--qmt-checkbox-bg-checked-hover, #0d457f);
  border-color: var(--qmt-checkbox-border-checked, #0b529c);
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-checkbox-focus-ring, #e1eefd),
    0 1px 2px 0 var(--qmt-color-shadow-faint, #0a0d120d);
}

/* Error State */
.qmt-checkbox-wrapper.has-error:not(.is-disabled):not(.is-checked):not(.is-indeterminate) .qmt-checkbox-box {
  border-color: var(--qmt-checkbox-border-error, #ffa2a2);
  background-color: var(--qmt-checkbox-bg-error, #ffe2e2);
}

.qmt-checkbox-wrapper.has-error:not(.is-disabled).is-checked .qmt-checkbox-box,
.qmt-checkbox-wrapper.has-error:not(.is-disabled).is-indeterminate .qmt-checkbox-box {
  background-color: var(--qmt-checkbox-mark-error, #c10007);
  border-color: var(--qmt-checkbox-mark-error, #c10007);
}

.qmt-checkbox-wrapper.has-error:not(.is-disabled):active .qmt-checkbox-box,
.qmt-checkbox-wrapper.has-error .qmt-checkbox-input:focus-visible + .qmt-checkbox-box {
  border-color: var(--qmt-checkbox-border-error, #ffa2a2);
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-checkbox-focus-ring-error, #ffe2e2),
    0 1px 2px 0 var(--qmt-color-shadow-faint, #0a0d120d);
}

/* Disabled State (Unchecked, Checked, Indeterminate) */
.qmt-checkbox-wrapper.is-disabled {
  cursor: not-allowed;
}

.qmt-checkbox-wrapper.is-disabled .qmt-checkbox-box {
  background-color: var(--qmt-checkbox-bg-disabled, #fafafa);
  border-color: var(--qmt-checkbox-border-disabled, #e5e5e5);
  color: var(--qmt-checkbox-mark-disabled, #a1a1a1);
}

.qmt-checkbox-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.qmt-checkbox-label {
  font-weight: 500;
  color: var(--qmt-checkbox-label, #404040);
}

.qmt-checkbox--sm .qmt-checkbox-label {
  font-size: var(--qmt-checkbox-sm-font, var(--qmt-font-size-xs, 12px));
  line-height: var(--qmt-line-height-xs, 18px);
}

.qmt-checkbox--md .qmt-checkbox-label {
  font-size: var(--qmt-checkbox-md-font, var(--qmt-font-size-sm, 13px));
  line-height: var(--qmt-line-height-sm, 18px);
}

.qmt-checkbox-desc {
  font-weight: 400;
  color: var(--qmt-checkbox-supporting, #737373);
}

.qmt-checkbox--sm .qmt-checkbox-desc {
  font-size: var(--qmt-checkbox-sm-supporting-font, var(--qmt-font-size-xs, 11px));
  line-height: var(--qmt-line-height-xs, 16px);
}

.qmt-checkbox--md .qmt-checkbox-desc {
  font-size: var(--qmt-checkbox-md-supporting-font, var(--qmt-font-size-xs, 11px));
  line-height: var(--qmt-line-height-xs, 16px);
}

.qmt-checkbox-error {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: var(--qmt-line-height-xs, 16px);
  color: var(--qmt-checkbox-mark-error, #c10007);
}

.qmt-checkbox-wrapper.is-disabled .qmt-checkbox-label,
.qmt-checkbox-wrapper.is-disabled .qmt-checkbox-desc {
  color: var(--qmt-checkbox-label-disabled, #a1a1a1);
}
</style>
