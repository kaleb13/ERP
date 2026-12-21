<!--
  Authoritative QMT FormTextarea Component (Figma QMT · Input family 5280:10472)
  ══════════════════════════════════════════════════════════════════════════════
  ARCHITECTURAL WARNING FOR AGENTS & DEVELOPERS:
  - DO NOT USE THIS COMPONENT for entity descriptions, policy narratives, or statutory
    guidelines inside creation forms!
  - Descriptions in forms MUST be authored with <FormRichText /> in a dedicated collapsible
    card (<div class="clean-card accordion-card">) beneath the master parameters card.
  - This component is strictly reserved for short multi-line notes in quick utility dialogs.
  ══════════════════════════════════════════════════════════════════════════════
-->
<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { AlertCircle, HelpCircle } from 'lucide-vue-next';
import { useFormFieldSync } from '../../../composables/useUnsavedFormGuard';

interface Props {
  modelValue?: string;
  label?: string;
  required?: boolean;
  optional?: boolean;
  optionalText?: string;
  requiredIndicator?: 'default' | 'asterisk' | 'optional';
  size?: 'sm' | 'md' | 'lg';
  placeholder?: string;
  rows?: number | string;
  autoResize?: boolean;
  maxLength?: number;
  showCount?: boolean;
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
  label: '',
  required: false,
  optional: false,
  optionalText: '(Optional)',
  requiredIndicator: undefined,
  size: 'md',
  placeholder: '',
  rows: 4,
  autoResize: false,
  maxLength: undefined,
  showCount: undefined,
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

const shouldShowCount = computed(() =>
  props.showCount !== undefined ? props.showCount : props.maxLength !== undefined
);

const charCount = computed(() => (props.modelValue || '').length);
const isNearLimit = computed(
  () => props.maxLength !== undefined && charCount.value >= Math.floor(props.maxLength * 0.9)
);
const isOverLimit = computed(
  () => props.maxLength !== undefined && charCount.value > props.maxLength
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'blur', event: FocusEvent): void;
  (e: 'focus', event: FocusEvent): void;
}>();

const wrapperRef = ref<HTMLElement | null>(null);
const textareaRef = ref<HTMLTextAreaElement | null>(null);

const resizeTextarea = () => {
  if (!props.autoResize || !textareaRef.value) return;
  const el = textareaRef.value;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
};

defineExpose({
  focus: () => textareaRef.value?.focus()
});

const { notifyUserEdit } = useFormFieldSync({
  kind: 'textarea',
  getLabel: () => props.label || props.id || 'notes',
  getValue: () => props.modelValue,
  setValue: (val) => emit('update:modelValue', val ?? ''),
  getElement: () => wrapperRef.value
});

const handleInput = (e: Event) => {
  const target = e.target as HTMLTextAreaElement;
  emit('update:modelValue', target.value);
  notifyUserEdit(target.value);
  nextTick(resizeTextarea);
};

watch(() => props.modelValue, () => nextTick(resizeTextarea));
onMounted(() => resizeTextarea());
</script>

<template>
  <div
    ref="wrapperRef"
    class="form-control-wrapper"
    :class="[
      `is-size-${size}`,
      {
        'has-error': !!error || isOverLimit,
        'is-disabled': disabled,
        'is-readonly': readonly && !disabled
      }
    ]"
  >
    <!-- Form Label -->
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

    <!-- Textarea -->
    <div class="textarea-container">
      <textarea
        ref="textareaRef"
        :id="id"
        :value="modelValue"
        :placeholder="placeholder"
        :rows="rows"
        :maxlength="maxLength"
        :disabled="disabled"
        :readonly="readonly"
        :aria-invalid="error || isOverLimit ? 'true' : undefined"
        class="form-textarea"
        :class="{
          'with-trailing-icon': !!error || helpIcon || !!helpText,
          'is-auto-resize': autoResize
        }"
        @input="handleInput"
        @blur="(e) => emit('blur', e)"
        @focus="(e) => emit('focus', e)"
      />
      <AlertCircle
        v-if="error"
        :size="16"
        class="textarea-trailing-icon textarea-error-icon"
        aria-hidden="true"
      />
      <span
        v-else-if="helpIcon || helpText"
        class="textarea-trailing-icon textarea-help-icon"
        :title="helpText || undefined"
      >
        <HelpCircle :size="16" />
      </span>
    </div>

    <!-- Footer: Error / Helper + Character Counter (Figma 5280:10344) -->
    <div v-if="error || displayHelper || shouldShowCount" class="textarea-footer">
      <p v-if="error" class="error-text">{{ error }}</p>
      <p v-else-if="displayHelper" class="helper-text">{{ displayHelper }}</p>
      <span v-else class="footer-spacer" />

      <span
        v-if="shouldShowCount"
        class="char-counter tabular-nums"
        :class="{ 'is-near-limit': isNearLimit, 'is-over-limit': isOverLimit }"
        :aria-live="isNearLimit ? 'polite' : 'off'"
      >
        {{ maxLength !== undefined ? `${charCount}/${maxLength}` : `${charCount}` }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.form-control-wrapper {
  --_input-padding-x: var(--qmt-input-md-padding-x, 14px);
  display: flex;
  flex-direction: column;
  gap: var(--qmt-input-field-gap, 6px);
  width: 100%;
  font-family: var(--qmt-font-family-sans);
}

.form-control-wrapper.is-size-sm {
  --_input-padding-x: var(--qmt-input-sm-padding-x, 12px);
}

.form-control-wrapper.is-size-lg {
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

.textarea-container {
  position: relative;
  width: 100%;
  display: flex;
}

.form-textarea {
  width: 100%;
  padding: var(--qmt-input-textarea-padding-y, 12px) var(--_input-padding-x);
  background-color: var(--qmt-input-bg, #ffffff);
  border: var(--qmt-input-border-width, 1px) solid var(--qmt-input-border, #d4d4d4);
  border-radius: var(--qmt-input-radius, 8px);
  font-size: var(--qmt-input-value-size, 16px);
  line-height: var(--qmt-input-value-line-height, 24px);
  color: var(--qmt-input-fg, #404040);
  outline: none;
  resize: vertical;
  min-height: var(--qmt-input-textarea-min-height, 120px);
  box-shadow: 0 1px 2px 0 var(--qmt-color-shadow-faint);
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
  font-family: inherit;
}

.form-textarea.is-auto-resize {
  resize: none;
  overflow: hidden;
}

.form-textarea.with-trailing-icon {
  padding-right: calc(var(--_input-padding-x) + 24px);
}

.form-textarea::placeholder {
  color: var(--qmt-input-placeholder, #737373);
}

.form-textarea:focus {
  border-color: var(--qmt-input-border-focus, #83bff6);
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-brand, #e1eefd),
    0 1px 2px 0 var(--qmt-color-shadow-faint);
}

.is-readonly .form-textarea,
.form-textarea:read-only:not(:disabled) {
  background-color: var(--qmt-input-bg-readonly, #f5f5f5);
  box-shadow: none;
}

.is-readonly .form-textarea:focus,
.form-textarea:read-only:not(:disabled):focus {
  box-shadow: none;
  border-color: var(--qmt-input-border, #d4d4d4);
}

.textarea-trailing-icon {
  position: absolute;
  top: 12px;
  right: var(--_input-padding-x);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.textarea-error-icon {
  color: var(--qmt-input-error-icon, #e7000b);
  pointer-events: none;
}

.textarea-help-icon {
  color: var(--qmt-input-help-icon, #737373);
  cursor: help;
}

/* ERROR STATE */
.has-error .form-textarea {
  border-color: var(--qmt-input-border-error, #ffa2a2);
}

.has-error .form-textarea:focus {
  border-color: var(--qmt-input-border-error, #ffa2a2);
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-error, #ffe2e2),
    0 1px 2px 0 var(--qmt-color-shadow-faint);
}

.textarea-footer {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--qmt-input-gap, 8px);
  width: 100%;
}

.footer-spacer {
  flex: 1;
}

.error-text {
  flex: 1;
  font-size: var(--qmt-input-hint-size, 12px);
  line-height: var(--qmt-input-hint-line-height, 18px);
  color: var(--qmt-input-hint-error, #c10007);
  margin: 0;
}

.helper-text {
  flex: 1;
  font-size: var(--qmt-input-hint-size, 12px);
  line-height: var(--qmt-input-hint-line-height, 18px);
  color: var(--qmt-input-hint, #737373);
  margin: 0;
}

.char-counter {
  flex-shrink: 0;
  white-space: nowrap;
  font-size: var(--qmt-input-hint-size, 12px);
  line-height: var(--qmt-input-hint-line-height, 18px);
  color: var(--qmt-input-hint, #737373);
}

.char-counter.is-near-limit {
  color: var(--qmt-badge-warning-fg, #bb4d00);
}

.char-counter.is-over-limit {
  color: var(--qmt-input-hint-error, #c10007);
}

/* DISABLED STATE */
.is-disabled .form-textarea {
  background-color: var(--qmt-input-bg-disabled, #fafafa);
  color: var(--qmt-input-fg-disabled, #a1a1a1);
  cursor: not-allowed;
  border-color: var(--qmt-input-border-disabled, #d4d4d4);
}
</style>
