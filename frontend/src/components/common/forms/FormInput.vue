<!--
  Authoritative QMT FormInput Component (Figma QMT · Input family 5274:6434)
  ========================================================================
  WHEN TO USE (SCENARIOS & PLACES):
  - Primary single-line input across the entire ERP for text, email, url, tel, password, numbers, codes, and dates.
  - Supports sizes `sm` (40px) · `md` (44px) · `lg` (48px), `requiredIndicator` (`default` | `asterisk` | `optional`),
    `readonly` (`#f5f5f5`, no shadow), `loading` (spinner + `aria-busy`), password show/hide toggle + Caps Lock warning,
    number `chevrons` and `split` (`−` / `+`) steppers with full spinbutton keyboard nav, GC/EC date switch, leading add-ons,
    leading icons (`20px`), help icon (`16px`), helper text, and error states.

  WHEN NOT TO USE:
  - DO NOT use for multi-line text, operational descriptions, or circular notes (use `FormRichText.vue` or `FormTextarea.vue`).
  - DO NOT use for choices/options (use `FormSelect.vue` or `FormCombobox.vue`).
  - DO NOT use raw HTML `<input>` elements directly in templates.
-->
<script setup lang="ts">
import type { Component } from 'vue';
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import CalendarPopover from './CalendarPopover.vue';
import {
  AlertCircle,
  Calendar,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  HelpCircle,
  Loader2,
  Minus,
  Plus
} from 'lucide-vue-next';
import {
  isoToDateInputText,
  parseDateInputToIso,
  useCalendarSystem,
  type CalendarSystem
} from '../../../utils/dateFormat';
import { useFormFieldSync } from '../../../composables/useUnsavedFormGuard';

interface Props {
  modelValue?: string | number | null;
  label?: string;
  required?: boolean;
  optional?: boolean;
  optionalText?: string;
  requiredIndicator?: 'default' | 'asterisk' | 'optional';
  size?: 'sm' | 'md' | 'lg';
  type?: string;
  placeholder?: string;
  disabled?: boolean;
  readonly?: boolean;
  loading?: boolean;
  error?: string;
  helperText?: string;
  hint?: string;
  hintText?: boolean;
  helpText?: string;
  helpIcon?: boolean;
  leadingText?: string;
  icon?: Component;
  stepper?: 'chevrons' | 'split';
  capsLockWarning?: boolean;
  id?: string;
  autocomplete?: string;
  min?: number | string;
  max?: number | string;
  step?: number | string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  label: '',
  required: false,
  optional: false,
  optionalText: '(Optional)',
  requiredIndicator: undefined,
  size: 'md',
  type: 'text',
  placeholder: '',
  disabled: false,
  readonly: false,
  loading: false,
  error: '',
  helperText: '',
  hint: '',
  hintText: true,
  helpText: '',
  helpIcon: false,
  leadingText: '',
  icon: undefined,
  stepper: 'chevrons',
  capsLockWarning: true,
  id: undefined,
  autocomplete: 'off',
  min: undefined,
  max: undefined,
  step: 1
});

const displayHelper = computed(() => (props.hintText ? (props.hint || props.helperText || '') : ''));
const dateFormatError = ref('');
const effectiveError = computed(() => props.error || dateFormatError.value);
const hasError = computed(() => !!(effectiveError.value || rangeWarning.value));

const resolvedRequiredIndicator = computed<'default' | 'asterisk' | 'optional'>(() => {
  if (props.requiredIndicator) return props.requiredIndicator;
  if (props.required) return 'asterisk';
  if (props.optional) return 'optional';
  return 'default';
});

const isPasswordField = computed(() => props.type === 'password');
const isPasswordVisible = ref(false);
const isCapsLockOn = ref(false);
const isFocused = ref(false);

const effectiveInputType = computed(() => {
  if (isPasswordField.value) {
    return isPasswordVisible.value ? 'text' : 'password';
  }
  return props.type;
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | number): void;
  (e: 'blur', event: FocusEvent): void;
  (e: 'focus', event: FocusEvent): void;
}>();

const wrapperRef = ref<HTMLElement | null>(null);
const { notifyUserEdit } = useFormFieldSync({
  kind: 'input',
  getLabel: () => props.label || props.id || props.type || 'input',
  getValue: () => props.modelValue,
  setValue: (val) => emit('update:modelValue', val ?? ''),
  getElement: () => wrapperRef.value
});

const handleInput = (e: Event) => {
  const target = e.target as HTMLInputElement;
  emit('update:modelValue', target.value);
  notifyUserEdit(target.value);
};

const handleStandardFocus = (e: FocusEvent) => {
  isFocused.value = true;
  emit('focus', e);
};

const handleStandardBlur = (e: FocusEvent) => {
  isFocused.value = false;
  isCapsLockOn.value = false;
  emit('blur', e);
};

const updateCapsLockState = (e: KeyboardEvent) => {
  if (!isPasswordField.value || !props.capsLockWarning) return;
  if (typeof e.getModifierState === 'function') {
    isCapsLockOn.value = e.getModifierState('CapsLock');
  }
};

const togglePasswordVisibility = () => {
  if (props.disabled || props.readonly) return;
  isPasswordVisible.value = !isPasswordVisible.value;
};

// ── Date input (per-input GC / EC switch synced with global topbar calendar system, canonical ISO YYYY-MM-DD modelValue) ──
const { calendarSystem: globalCalendarSystem } = useCalendarSystem();
const calendarSystem = ref<CalendarSystem>(globalCalendarSystem.value);
const dateDisplay = ref<string>(
  props.type === 'date' ? isoToDateInputText(props.modelValue, calendarSystem.value) : ''
);
const isDateFocused = ref(false);
const dateInputRef = ref<HTMLInputElement | null>(null);
const dateContainerRef = ref<HTMLElement | null>(null);
const calendarPopoverWrapperRef = ref<HTMLElement | null>(null);
const isCalendarOpen = ref(false);
const calendarPopoverStyle = ref<Record<string, string>>({});

const canonicalIsoValue = computed(() => {
  const raw = String(props.modelValue ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : '';
});

watch(globalCalendarSystem, (nextSys) => {
  if (props.type !== 'date' || calendarSystem.value === nextSys) return;
  let effectiveIso = canonicalIsoValue.value;
  const parsedBefore = parseDateInputToIso(dateDisplay.value, calendarSystem.value);
  if (parsedBefore.valid && parsedBefore.iso) {
    effectiveIso = parsedBefore.iso;
  }
  calendarSystem.value = nextSys;
  dateFormatError.value = '';
  dateDisplay.value = effectiveIso ? isoToDateInputText(effectiveIso, nextSys) : '';
});

watch(
  [() => props.modelValue, () => props.type],
  () => {
    if (props.type !== 'date') return;
    const incomingIso = canonicalIsoValue.value;
    if (isDateFocused.value) {
      const parsed = parseDateInputToIso(dateDisplay.value, calendarSystem.value);
      if (parsed.valid && parsed.iso === incomingIso) return;
    }
    dateDisplay.value = isoToDateInputText(props.modelValue, calendarSystem.value);
    dateFormatError.value = '';
  }
);

const handleDateInput = (e: Event) => {
  const target = e.target as HTMLInputElement;
  let nextVal = target.value;
  const prevVal = dateDisplay.value;

  // Gently insert '-' dividers as user types digits forward (dd-mm-yyyy)
  if (nextVal.length > prevVal.length) {
    if (/^\d{2}$/.test(nextVal) || /^\d{2}-\d{2}$/.test(nextVal)) {
      nextVal = `${nextVal}-`;
      target.value = nextVal;
    }
  }

  dateDisplay.value = nextVal;

  if (!nextVal.trim()) {
    dateFormatError.value = '';
    emit('update:modelValue', '');
    notifyUserEdit('');
    return;
  }

  const parsed = parseDateInputToIso(nextVal, calendarSystem.value);
  if (parsed.valid && parsed.iso) {
    dateFormatError.value = '';
    emit('update:modelValue', parsed.iso);
    notifyUserEdit(parsed.iso);
  }
};

const handleDateFocus = (e: FocusEvent) => {
  isDateFocused.value = true;
  emit('focus', e);
};

const handleDateBlur = (e: FocusEvent) => {
  isDateFocused.value = false;
  const trimmed = dateDisplay.value.trim();
  if (!trimmed) {
    dateDisplay.value = '';
    dateFormatError.value = '';
    if (props.modelValue) emit('update:modelValue', '');
    emit('blur', e);
    return;
  }

  const parsed = parseDateInputToIso(trimmed, calendarSystem.value);
  if (parsed.valid && parsed.iso) {
    dateFormatError.value = '';
    dateDisplay.value = isoToDateInputText(parsed.iso, calendarSystem.value);
    if (parsed.iso !== String(props.modelValue ?? '')) {
      emit('update:modelValue', parsed.iso);
    }
  } else {
    dateFormatError.value = `Enter a valid ${calendarSystem.value} date (dd-mm-yyyy)`;
  }
  emit('blur', e);
};

const toggleCalendarSystem = () => {
  if (props.disabled || props.readonly) return;
  let effectiveIso = canonicalIsoValue.value;
  const parsedBefore = parseDateInputToIso(dateDisplay.value, calendarSystem.value);
  if (parsedBefore.valid && parsedBefore.iso) {
    effectiveIso = parsedBefore.iso;
    if (effectiveIso !== String(props.modelValue ?? '')) {
      emit('update:modelValue', effectiveIso);
    }
  }

  calendarSystem.value = calendarSystem.value === 'GC' ? 'EC' : 'GC';
  dateFormatError.value = '';
  dateDisplay.value = effectiveIso ? isoToDateInputText(effectiveIso, calendarSystem.value) : '';
};

const updateCalendarPosition = () => {
  if (!dateContainerRef.value || typeof window === 'undefined') return;
  const rect = dateContainerRef.value.getBoundingClientRect();
  const estHeight = 376;
  const estWidth = 286;
  const spaceBelow = window.innerHeight - rect.bottom - 8;
  const top = spaceBelow >= estHeight || rect.top < estHeight
    ? Math.min(rect.bottom + 6, Math.max(12, window.innerHeight - estHeight - 12))
    : Math.max(12, rect.top - estHeight - 6);
  const left = Math.max(12, Math.min(window.innerWidth - estWidth - 12, rect.left));
  calendarPopoverStyle.value = {
    position: 'fixed',
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
    zIndex: '99999'
  };
};

const closeCalendarPopover = () => {
  if (!isCalendarOpen.value) return;
  isCalendarOpen.value = false;
  if (typeof document !== 'undefined') {
    document.removeEventListener('mousedown', handleCalendarOutsideClick);
    document.removeEventListener('keydown', handleCalendarEsc);
    window.removeEventListener('resize', updateCalendarPosition);
  }
};

const handleCalendarOutsideClick = (event: MouseEvent) => {
  const target = event.target as Node;
  if (
    dateContainerRef.value?.contains(target) ||
    calendarPopoverWrapperRef.value?.contains(target)
  ) {
    return;
  }
  closeCalendarPopover();
};

const handleCalendarEsc = (event: KeyboardEvent) => {
  if (event.key === 'Escape') closeCalendarPopover();
};

const handleCalendarIconClick = () => {
  if (props.disabled || props.readonly) return;
  if (isCalendarOpen.value) {
    closeCalendarPopover();
    return;
  }
  isCalendarOpen.value = true;
  nextTick(() => updateCalendarPosition());
  if (typeof document !== 'undefined') {
    document.addEventListener('mousedown', handleCalendarOutsideClick);
    document.addEventListener('keydown', handleCalendarEsc);
    window.addEventListener('resize', updateCalendarPosition);
  }
};

const handleCalendarPopoverSave = (val: string | [string, string] | null) => {
  const iso = typeof val === 'string' ? val : '';
  dateFormatError.value = '';
  dateDisplay.value = iso ? isoToDateInputText(iso, calendarSystem.value) : '';
  emit('update:modelValue', iso);
  notifyUserEdit(iso);
  closeCalendarPopover();
};

const handleCalendarPopoverClear = () => {
  dateFormatError.value = '';
  dateDisplay.value = '';
  emit('update:modelValue', '');
  notifyUserEdit('');
  closeCalendarPopover();
};

onBeforeUnmount(() => {
  closeCalendarPopover();
});

// ── Number input (role spinbutton, Shift ×10, PageUp/PageDown ×10, Home/End, chevrons & split stepper) ──
const numericValue = computed(() => {
  const n = Number(props.modelValue);
  return Number.isFinite(n) ? n : 0;
});

const hasNumericValue = computed(
  () => props.modelValue !== '' && props.modelValue !== null && props.modelValue !== undefined && Number.isFinite(Number(props.modelValue))
);

const parseNumericProp = (value: number | string | undefined): number | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

const resolvedMin = computed(() => parseNumericProp(props.min));
const resolvedMax = computed(() => parseNumericProp(props.max));
const resolvedStep = computed(() => parseNumericProp(props.step) ?? 1);

const clampValue = (val: number) => {
  let next = val;
  if (resolvedMin.value !== undefined) next = Math.max(next, resolvedMin.value);
  if (resolvedMax.value !== undefined) next = Math.min(next, resolvedMax.value);
  return next;
};

const rangeWarning = computed(() => {
  if (props.type !== 'number' || props.modelValue === '' || props.modelValue === null || props.modelValue === undefined) {
    return '';
  }
  const val = numericValue.value;
  if (resolvedMin.value !== undefined && val < resolvedMin.value) return `Value is below the minimum (${resolvedMin.value.toLocaleString()})`;
  if (resolvedMax.value !== undefined && val > resolvedMax.value) return `Value exceeds the maximum (${resolvedMax.value.toLocaleString()})`;
  return '';
});

const stepBy = (delta: number) => {
  if (props.disabled || props.readonly) return;
  const base = resolvedStep.value;
  const precision = Math.max(
    (String(base).split('.')[1] || '').length,
    (String(numericValue.value).split('.')[1] || '').length
  );
  const rawNext = Number((numericValue.value + delta).toFixed(Math.min(precision, 6)));
  const clamped = clampValue(rawNext);
  emit('update:modelValue', clamped);
  notifyUserEdit(clamped);
};

const increment = (multiplier = 1) => stepBy(resolvedStep.value * multiplier);
const decrement = (multiplier = 1) => stepBy(-resolvedStep.value * multiplier);

const handleNumberKeyDown = (e: KeyboardEvent) => {
  if (props.disabled || props.readonly) return;
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    increment(e.shiftKey ? 10 : 1);
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    decrement(e.shiftKey ? 10 : 1);
  } else if (e.key === 'PageUp') {
    e.preventDefault();
    increment(10);
  } else if (e.key === 'PageDown') {
    e.preventDefault();
    decrement(10);
  } else if (e.key === 'Home' && resolvedMin.value !== undefined) {
    e.preventDefault();
    emit('update:modelValue', resolvedMin.value);
    notifyUserEdit(resolvedMin.value);
  } else if (e.key === 'End' && resolvedMax.value !== undefined) {
    e.preventDefault();
    emit('update:modelValue', resolvedMax.value);
    notifyUserEdit(resolvedMax.value);
  }
};
</script>

<template>
  <div
    ref="wrapperRef"
    class="form-control-wrapper"
    :class="[
      `is-size-${size}`,
      {
        'has-error': hasError,
        'is-disabled': disabled,
        'is-readonly': readonly && !disabled,
        'is-loading': loading,
        'has-leading-text': !!leadingText
      }
    ]"
  >
    <!-- Form Label (Figma _Label 5288:9243: Default / Asterisk / Optional) -->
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

    <!-- NUMBER INPUT: Split (- / +) stepper -->
    <div
      v-if="type === 'number' && stepper === 'split'"
      class="input-container number-input-container is-split-stepper"
    >
      <button
        type="button"
        class="split-stepper-btn split-stepper-dec"
        :disabled="disabled || readonly || (resolvedMin !== undefined && hasNumericValue && numericValue <= resolvedMin)"
        aria-label="Decrease value"
        @click="decrement()"
      >
        <Minus :size="20" />
      </button>

      <input
        :id="id"
        type="number"
        role="spinbutton"
        :aria-valuenow="hasNumericValue ? numericValue : undefined"
        :aria-valuemin="min"
        :aria-valuemax="max"
        :aria-busy="loading ? 'true' : undefined"
        :aria-invalid="hasError ? 'true' : undefined"
        :value="modelValue"
        :placeholder="placeholder"
        :disabled="disabled"
        :readonly="readonly"
        :min="min"
        :max="max"
        :step="step"
        :autocomplete="autocomplete"
        class="form-input number-input number-input--split"
        :class="{ 'with-split-trailing-icon': hasError || loading || helpIcon || !!helpText }"
        @input="handleInput"
        @keydown="handleNumberKeyDown"
        @blur="handleStandardBlur"
        @focus="handleStandardFocus"
      />

      <div v-if="loading || hasError || helpIcon || helpText" class="input-suffix split-trailing-suffix">
        <Loader2 v-if="loading" :size="16" class="trailing-status-icon trailing-spinner" aria-hidden="true" />
        <AlertCircle
          v-else-if="hasError"
          :size="16"
          class="trailing-status-icon trailing-error-icon"
          aria-hidden="true"
        />
        <span
          v-else-if="helpIcon || helpText"
          class="trailing-status-icon trailing-help-icon"
          :title="helpText || undefined"
        >
          <HelpCircle :size="16" />
        </span>
      </div>

      <button
        type="button"
        class="split-stepper-btn split-stepper-inc"
        :disabled="disabled || readonly || (resolvedMax !== undefined && hasNumericValue && numericValue >= resolvedMax)"
        aria-label="Increase value"
        @click="increment()"
      >
        <Plus :size="20" />
      </button>
    </div>

    <!-- NUMBER INPUT: Chevrons stepper (default) -->
    <div v-else-if="type === 'number'" class="input-container number-input-container">
      <span v-if="leadingText" class="leading-addon">{{ leadingText }}</span>
      <component :is="icon" v-if="icon && !leadingText" :size="20" class="leading-icon" />
      <input
        :id="id"
        type="number"
        role="spinbutton"
        :aria-valuenow="hasNumericValue ? numericValue : undefined"
        :aria-valuemin="min"
        :aria-valuemax="max"
        :aria-busy="loading ? 'true' : undefined"
        :aria-invalid="hasError ? 'true' : undefined"
        :value="modelValue"
        :placeholder="placeholder"
        :disabled="disabled"
        :readonly="readonly"
        :min="min"
        :max="max"
        :step="step"
        :autocomplete="autocomplete"
        class="form-input number-input"
        :class="{
          'with-leading-icon': !!icon && !leadingText,
          'with-number-trailing': hasError || loading || helpIcon || !!helpText
        }"
        @input="handleInput"
        @keydown="handleNumberKeyDown"
        @blur="handleStandardBlur"
        @focus="handleStandardFocus"
      />
      <Loader2
        v-if="loading"
        :size="16"
        class="trailing-status-icon trailing-spinner trailing-number-status"
        aria-hidden="true"
      />
      <AlertCircle
        v-else-if="hasError"
        :size="16"
        class="trailing-status-icon trailing-error-icon trailing-number-status"
        aria-hidden="true"
      />
      <span
        v-else-if="helpIcon || helpText"
        class="trailing-status-icon trailing-help-icon trailing-number-status"
        :title="helpText || undefined"
      >
        <HelpCircle :size="16" />
      </span>
      <div class="number-spinner-col">
        <button
          type="button"
          class="spinner-btn spinner-up"
          :disabled="disabled || readonly"
          tabindex="-1"
          aria-label="Increase value"
          @click="increment()"
        >
          <ChevronUp :size="12" stroke-width="2.2" />
        </button>
        <button
          type="button"
          class="spinner-btn spinner-down"
          :disabled="disabled || readonly"
          tabindex="-1"
          aria-label="Decrease value"
          @click="decrement()"
        >
          <ChevronDown :size="12" stroke-width="2.2" />
        </button>
      </div>
    </div>

    <!-- DATE INPUT: Left Calendar Icon + dd-mm-yyyy + Right GC / EC Switch Button -->
    <div v-else-if="type === 'date'" ref="dateContainerRef" class="input-container date-input-container with-leading-icon">
      <button
        type="button"
        class="leading-date-trigger"
        :disabled="disabled || readonly"
        :tabindex="-1"
        :title="calendarSystem === 'GC' ? 'Pick date (GC)' : 'Ethiopian Calendar (EC)'"
        aria-label="Date calendar"
        @click="handleCalendarIconClick"
      >
        <Calendar :size="20" />
      </button>

      <input
        ref="dateInputRef"
        :id="id"
        type="text"
        inputmode="numeric"
        maxlength="10"
        :aria-busy="loading ? 'true' : undefined"
        :aria-invalid="hasError ? 'true' : undefined"
        :value="dateDisplay"
        :placeholder="placeholder || 'dd-mm-yyyy'"
        :disabled="disabled"
        :readonly="readonly"
        :autocomplete="autocomplete"
        class="form-input date-text-input"
        :class="{
          'with-date-status-trailing': hasError || loading
        }"
        @input="handleDateInput"
        @focus="handleDateFocus"
        @blur="handleDateBlur"
      />

      <!-- QMT CalendarPopover (Figma 3559:10554) replacing OS native picker -->
      <Teleport to="body">
        <div
          v-if="isCalendarOpen"
          ref="calendarPopoverWrapperRef"
          :style="calendarPopoverStyle"
        >
          <CalendarPopover
            variant="basic"
            :calendar-system="calendarSystem"
            :model-value="canonicalIsoValue"
            :min="min !== undefined && min !== '' ? String(min) : undefined"
            :max="max !== undefined && max !== '' ? String(max) : undefined"
            @save="handleCalendarPopoverSave"
            @clear="handleCalendarPopoverClear"
          />
        </div>
      </Teleport>

      <div class="input-suffix date-trailing-suffix">
        <Loader2 v-if="loading" :size="16" class="trailing-status-icon trailing-spinner" aria-hidden="true" />
        <AlertCircle
          v-else-if="hasError"
          :size="16"
          class="trailing-status-icon trailing-error-icon"
          aria-hidden="true"
        />
        <button
          type="button"
          class="date-calendar-switch"
          :class="{ 'is-ec': calendarSystem === 'EC' }"
          :disabled="disabled || readonly"
          :title="calendarSystem === 'GC' ? 'Gregorian Calendar — click to switch to Ethiopian Calendar (EC)' : 'Ethiopian Calendar — click to switch to Gregorian Calendar (GC)'"
          :aria-label="calendarSystem === 'GC' ? 'Switch date to Ethiopian Calendar (EC)' : 'Switch date to Gregorian Calendar (GC)'"
          @click="toggleCalendarSystem"
        >
          {{ calendarSystem }}
        </button>
      </div>
    </div>

    <!-- TEXT / PASSWORD / EMAIL / URL / TEL INPUT -->
    <div
      v-else
      class="input-container"
      :class="{ 'with-leading-icon': !!icon && !leadingText }"
    >
      <span v-if="leadingText" class="leading-addon">{{ leadingText }}</span>
      <component :is="icon" v-if="icon && !leadingText" :size="20" class="leading-icon" />
      <input
        :id="id"
        :type="effectiveInputType"
        :value="modelValue"
        :placeholder="placeholder"
        :disabled="disabled"
        :readonly="readonly"
        :autocomplete="autocomplete"
        :aria-busy="loading ? 'true' : undefined"
        :aria-invalid="hasError ? 'true' : undefined"
        class="form-input"
        :class="{
          'with-trailing-slot': !!$slots.suffix || loading || hasError || helpIcon || !!helpText || isPasswordField,
          'with-password-and-status': isPasswordField && (loading || hasError || helpIcon || !!helpText)
        }"
        @input="handleInput"
        @keydown="updateCapsLockState"
        @keyup="updateCapsLockState"
        @blur="handleStandardBlur"
        @focus="handleStandardFocus"
      />
      <div
        v-if="$slots.suffix || loading || hasError || helpIcon || helpText || isPasswordField"
        class="input-suffix"
      >
        <slot name="suffix" />
        <Loader2
          v-if="loading && !$slots.suffix"
          :size="16"
          class="trailing-status-icon trailing-spinner"
          aria-hidden="true"
        />
        <AlertCircle
          v-else-if="hasError && !$slots.suffix"
          :size="16"
          class="trailing-status-icon trailing-error-icon"
          aria-hidden="true"
        />
        <span
          v-else-if="(helpIcon || helpText) && !$slots.suffix"
          class="trailing-status-icon trailing-help-icon"
          :title="helpText || undefined"
        >
          <HelpCircle :size="16" />
        </span>
        <button
          v-if="isPasswordField"
          type="button"
          class="password-toggle-btn"
          :disabled="disabled || readonly"
          :aria-pressed="isPasswordVisible"
          :aria-label="isPasswordVisible ? 'Hide password' : 'Show password'"
          @click="togglePasswordVisibility"
        >
          <EyeOff v-if="isPasswordVisible" :size="18" />
          <Eye v-else :size="18" />
        </button>
      </div>
    </div>

    <!-- Caps Lock notice for password inputs -->
    <p v-if="isPasswordField && capsLockWarning && isFocused && isCapsLockOn" class="caps-lock-text" role="status">
      Caps Lock is on.
    </p>
    <!-- Range warning (out-of-bounds) -->
    <p v-if="rangeWarning" class="range-warning-text">{{ rangeWarning }}</p>
    <!-- Error or helper -->
    <p v-else-if="effectiveError" class="error-text">{{ effectiveError }}</p>
    <p v-else-if="displayHelper" class="helper-text">{{ displayHelper }}</p>
  </div>
</template>

<style scoped>
.form-control-wrapper {
  --_input-height: var(--qmt-input-md-height, 44px);
  --_input-padding-x: var(--qmt-input-md-padding-x, 14px);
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

.input-container {
  position: relative;
  width: 100%;
  display: flex;
  align-items: center;
}

/* ── Number input container ── */
.number-input-container {
  position: relative;
  display: flex;
  align-items: stretch;
  width: 100%;
}

.number-input-container.is-split-stepper {
  align-items: center;
  border: var(--qmt-input-border-width, 1px) solid var(--qmt-input-border, #d4d4d4);
  border-radius: var(--qmt-input-radius, 8px);
  background-color: var(--qmt-input-bg, #ffffff);
  box-shadow: 0 1px 2px 0 var(--qmt-color-shadow-faint);
  height: var(--_input-height);
  overflow: hidden;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
}

.number-input-container.is-split-stepper:focus-within {
  border-color: var(--qmt-input-border-focus, #83bff6);
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-brand, #e1eefd),
    0 1px 2px 0 var(--qmt-color-shadow-faint);
}

.has-error .number-input-container.is-split-stepper {
  border-color: var(--qmt-input-border-error, #ffa2a2);
}

.has-error .number-input-container.is-split-stepper:focus-within {
  border-color: var(--qmt-input-border-error, #ffa2a2);
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-error, #ffe2e2),
    0 1px 2px 0 var(--qmt-color-shadow-faint);
}

.is-readonly .number-input-container.is-split-stepper {
  background-color: var(--qmt-input-bg-readonly, #f5f5f5);
  box-shadow: none;
}

.is-disabled .number-input-container.is-split-stepper {
  background-color: var(--qmt-input-bg-disabled, #fafafa);
  border-color: var(--qmt-input-border-disabled, #d4d4d4);
}

.split-stepper-btn {
  width: var(--_input-height);
  height: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  color: var(--qmt-input-fg, #404040);
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.split-stepper-dec {
  border-right: var(--qmt-input-border-width, 1px) solid var(--qmt-input-border, #d4d4d4);
}

.split-stepper-inc {
  border-left: var(--qmt-input-border-width, 1px) solid var(--qmt-input-border, #d4d4d4);
}

.split-stepper-btn:hover:not(:disabled) {
  background-color: var(--qmt-input-option-bg-active, #f5f5f5);
}

.split-stepper-btn:disabled {
  color: var(--qmt-input-fg-disabled, #a1a1a1);
  cursor: not-allowed;
}

.number-input--split {
  border: none !important;
  box-shadow: none !important;
  border-radius: 0 !important;
  height: 100%;
  text-align: center;
  padding: 0 12px;
  background-color: transparent !important;
  font-variant-numeric: tabular-nums;
}

.number-input--split.with-split-trailing-icon {
  padding-right: 32px;
}

.split-trailing-suffix {
  right: calc(var(--_input-height) + 8px);
}

.leading-addon {
  display: inline-flex;
  align-items: center;
  height: var(--_input-height);
  padding: 0 var(--_input-padding-x);
  background-color: var(--qmt-input-addon-bg, #f5f5f5);
  border: var(--qmt-input-border-width, 1px) solid var(--qmt-input-border, #d4d4d4);
  border-right: none;
  border-radius: var(--qmt-input-radius, 8px) 0 0 var(--qmt-input-radius, 8px);
  color: var(--qmt-input-addon-fg, #404040);
  font-size: var(--qmt-input-value-size, 16px);
  line-height: var(--qmt-input-value-line-height, 24px);
  white-space: nowrap;
  flex-shrink: 0;
  box-shadow: 0 1px 2px 0 var(--qmt-color-shadow-faint);
}

.has-leading-text .form-input {
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}

.is-readonly .leading-addon {
  box-shadow: none;
}

.is-disabled .leading-addon {
  background-color: var(--qmt-input-bg-disabled, #fafafa);
  color: var(--qmt-input-fg-disabled, #a1a1a1);
  border-color: var(--qmt-input-border-disabled, #d4d4d4);
}

.leading-icon {
  position: absolute;
  left: var(--_input-padding-x);
  color: var(--qmt-input-icon, #737373);
  pointer-events: none;
  flex-shrink: 0;
  z-index: 1;
}

.form-input {
  width: 100%;
  height: var(--_input-height);
  padding: 0 var(--_input-padding-x);
  background-color: var(--qmt-input-bg, #ffffff);
  border: var(--qmt-input-border-width, 1px) solid var(--qmt-input-border, #d4d4d4);
  border-radius: var(--qmt-input-radius, 8px);
  font-size: var(--qmt-input-value-size, 16px);
  line-height: var(--qmt-input-value-line-height, 24px);
  color: var(--qmt-input-fg, #404040);
  outline: none;
  box-shadow: 0 1px 2px 0 var(--qmt-color-shadow-faint);
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
  font-family: inherit;
}

.with-trailing-slot {
  padding-right: calc(var(--_input-padding-x) + 28px);
}

.with-password-and-status {
  padding-right: calc(var(--_input-padding-x) + 52px);
}

/* ── Date input (left Calendar icon + dd-mm-yyyy + right GC / EC switch) ── */
.date-input-container {
  position: relative;
}

.leading-date-trigger {
  position: absolute;
  left: var(--_input-padding-x);
  top: 50%;
  transform: translateY(-50%);
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--qmt-input-icon, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 2;
  border-radius: 4px;
  transition: color 0.15s ease;
}

.leading-date-trigger:hover:not(:disabled) {
  color: var(--qmt-input-fg, #404040);
}

.leading-date-trigger:disabled {
  cursor: default;
  opacity: 0.7;
}

.date-text-input {
  padding-right: 52px;
  font-variant-numeric: tabular-nums;
}

.date-text-input.with-date-status-trailing {
  padding-right: 76px;
}

.date-trailing-suffix {
  right: 8px;
  gap: 6px;
}

.date-calendar-switch {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  padding: 2px 6px;
  border-radius: var(--qmt-input-radius, 8px);
  border: 1px solid var(--qmt-input-border, #d4d4d4);
  background-color: var(--qmt-input-bg, #ffffff);
  color: var(--qmt-input-fg, #404040);
  font-family: inherit;
  font-size: var(--qmt-input-hint-size, 12px);
  font-weight: 500;
  letter-spacing: 0;
  line-height: var(--qmt-input-hint-line-height, 18px);
  cursor: pointer;
  user-select: none;
  box-shadow: 0 1px 2px 0 var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05));
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.date-calendar-switch:hover:not(:disabled) {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-strong, #a1a1a1);
}

.date-calendar-switch:focus-visible {
  outline: none;
  border-color: var(--qmt-input-border-focus, #83bff6);
  box-shadow: 0 0 0 3px var(--qmt-color-focus-ring-brand, #e1eefd);
}

.date-calendar-switch:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}

.date-calendar-switch.is-ec {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border-color: var(--alias-color-border-brand-subtle, #bddbfa);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.date-calendar-switch.is-ec:hover:not(:disabled) {
  border-color: var(--alias-color-brand-default, #0b529c);
}

/* Number input (Chevrons): hide native browser spinners, make room for custom ones */
.number-input {
  padding-right: 32px;
  border-radius: var(--qmt-input-radius, 8px);
  -moz-appearance: textfield;
}

.number-input.with-number-trailing {
  padding-right: 54px;
}

.number-input::-webkit-outer-spin-button,
.number-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

/* Custom chevron stepper column */
.number-spinner-col {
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

.spinner-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  cursor: pointer;
  color: var(--qmt-input-icon, #737373);
  padding: 0;
  border-radius: 2px;
  transition: background-color 0.1s ease, color 0.1s ease;
  line-height: 1;
}

.spinner-btn:hover:not(:disabled) {
  background-color: var(--qmt-input-option-bg-active, #f5f5f5);
  color: var(--qmt-input-fg, #404040);
}

.spinner-btn:active:not(:disabled) {
  background-color: var(--qmt-input-popover-border, #e5e5e5);
}

.spinner-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.with-leading-icon .form-input {
  padding-left: calc(var(--_input-padding-x) + var(--qmt-input-icon-size, 20px) + var(--qmt-input-gap, 8px));
}

.form-input::placeholder {
  color: var(--qmt-input-placeholder, #737373);
}

.form-input:focus {
  border-color: var(--qmt-input-border-focus, #83bff6);
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-brand, #e1eefd),
    0 1px 2px 0 var(--qmt-color-shadow-faint);
}

.number-input-container:not(.is-split-stepper):focus-within .number-input {
  border-color: var(--qmt-input-border-focus, #83bff6);
  box-shadow:
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-brand, #e1eefd),
    0 1px 2px 0 var(--qmt-color-shadow-faint);
}

/* READ-ONLY STATE (Figma 5280:8973: bg-readonly, no shadow) */
.is-readonly .form-input,
.form-input:read-only:not(:disabled) {
  background-color: var(--qmt-input-bg-readonly, #f5f5f5);
  box-shadow: none;
}

.is-readonly .form-input:focus,
.form-input:read-only:not(:disabled):focus {
  box-shadow: none;
  border-color: var(--qmt-input-border, #d4d4d4);
}

.input-suffix {
  position: absolute;
  right: var(--_input-padding-x);
  display: flex;
  align-items: center;
  gap: 6px;
}

.password-toggle-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px;
  border: none;
  border-radius: var(--qmt-input-kbd-radius, 4px);
  background: transparent;
  color: var(--qmt-input-icon, #737373);
  cursor: pointer;
  transition: color 0.15s ease, background-color 0.15s ease;
}

.password-toggle-btn:hover:not(:disabled) {
  color: var(--qmt-input-fg, #404040);
  background-color: var(--qmt-input-option-bg-active, #f5f5f5);
}

.password-toggle-btn:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--qmt-color-focus-ring-brand, #e1eefd);
}

.password-toggle-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.trailing-status-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.trailing-spinner {
  color: var(--qmt-input-icon, #737373);
  animation: qmt-input-spin 0.75s linear infinite;
}

@keyframes qmt-input-spin {
  to {
    transform: rotate(360deg);
  }
}

.trailing-error-icon {
  color: var(--qmt-input-error-icon, #e7000b);
  pointer-events: none;
}

.trailing-number-status {
  position: absolute;
  right: 30px;
  top: 50%;
  transform: translateY(-50%);
}

.trailing-help-icon {
  color: var(--qmt-input-help-icon, #737373);
  cursor: help;
}

/* ERROR STATE */
.has-error .form-input,
.has-error .leading-addon {
  border-color: var(--qmt-input-border-error, #ffa2a2);
}

.has-error .form-input:focus,
.has-error .number-input-container:not(.is-split-stepper):focus-within .number-input {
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

.caps-lock-text,
.range-warning-text {
  font-size: var(--qmt-input-hint-size, 12px);
  line-height: var(--qmt-input-hint-line-height, 18px);
  color: var(--qmt-badge-warning-fg, #bb4d00);
  margin: 0;
}

.helper-text {
  font-size: var(--qmt-input-hint-size, 12px);
  line-height: var(--qmt-input-hint-line-height, 18px);
  color: var(--qmt-input-hint, #737373);
  margin: 0;
}

/* DISABLED STATE */
.is-disabled .form-input {
  background-color: var(--qmt-input-bg-disabled, #fafafa);
  color: var(--qmt-input-fg-disabled, #a1a1a1);
  cursor: not-allowed;
  border-color: var(--qmt-input-border-disabled, #d4d4d4);
}
</style>
