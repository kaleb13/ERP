<!--
  Authoritative QMT FormColorPicker Component
  ============================================================
  WHEN TO USE:
  - Create/edit forms and modals that select a color token or hex value
    (e.g., PMS Status Bands traffic-light colours, category badges, chart series).
  - Supports preset QMT swatch palettes (`options`), optional `allowCustom` hex/wheel,
    optional `clearable`, `hint`, `error`, and `disabled` states.
-->
<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { AlertCircle, Check, ChevronDown, Pipette, X } from 'lucide-vue-next';
import { useFormFieldSync } from '../../../composables/useUnsavedFormGuard';

export interface ColorPickerOption {
  value: string;
  label: string;
}

interface Props {
  modelValue?: string;
  label?: string;
  placeholder?: string;
  options?: ColorPickerOption[];
  allowCustom?: boolean;
  clearable?: boolean;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  hint?: string;
  teleport?: boolean;
  id?: string;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  label: '',
  placeholder: 'Select Color',
  options: () => [
    { value: '#009966', label: 'Green' },
    { value: '#E17100', label: 'Amber' },
    { value: '#E7000B', label: 'Red' },
    { value: '#0B529C', label: 'Blue' },
    { value: '#432DD7', label: 'Indigo' },
    { value: '#8200DB', label: 'Purple' },
    { value: '#0069A8', label: 'Sky' },
    { value: '#737373', label: 'Gray' }
  ],
  allowCustom: false,
  clearable: false,
  required: false,
  disabled: false,
  error: '',
  hint: '',
  teleport: false,
  id: undefined
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'change', value: string): void;
}>();

const wrapperRef = ref<HTMLElement | null>(null);
const triggerRef = ref<HTMLElement | null>(null);
const popoverRef = ref<HTMLElement | null>(null);
const isOpen = ref(false);
const customHex = ref(props.modelValue || '#0B529C');
const floatingStyle = ref<Record<string, string>>({});

const { notifyUserEdit } = useFormFieldSync({
  kind: 'input',
  getLabel: () => props.label || props.id || 'color',
  getValue: () => props.modelValue,
  setValue: (val) => emit('update:modelValue', String(val ?? '')),
  getElement: () => wrapperRef.value
});

watch(
  () => props.modelValue,
  (val) => {
    if (val && /^#[0-9a-fA-F]{6}$/.test(val)) {
      customHex.value = val;
    }
  }
);

const normalizedOptions = computed(() =>
  props.options.map((opt) => ({
    value: opt.value,
    label: opt.label.replace(/\s*\(#[0-9a-fA-F]{3,8}\)\s*$/g, '').trim() || opt.value
  }))
);

const selectedOption = computed(() =>
  normalizedOptions.value.find(
    (opt) => opt.value.toLowerCase() === (props.modelValue || '').toLowerCase()
  )
);

const displayLabel = computed(() => {
  if (!props.modelValue) return '';
  return selectedOption.value?.label || props.modelValue.toUpperCase();
});

const isHexValid = computed(() => /^#[0-9a-fA-F]{6}$/.test(props.modelValue || ''));

const updateFloatingPosition = () => {
  if (!props.teleport || !triggerRef.value) return;
  const rect = triggerRef.value.getBoundingClientRect();
  const minWidth = Math.max(rect.width, 240);
  const left = Math.min(rect.left, window.innerWidth - minWidth - 12);
  const spaceBelow = window.innerHeight - rect.bottom;
  const openAbove = spaceBelow < 220 && rect.top > 220;

  floatingStyle.value = {
    position: 'fixed',
    left: `${Math.max(12, left)}px`,
    width: `${minWidth}px`,
    zIndex: '10050',
    ...(openAbove
      ? { bottom: `${window.innerHeight - rect.top + 6}px` }
      : { top: `${rect.bottom + 6}px` })
  };
};

const toggleOpen = async () => {
  if (props.disabled) return;
  isOpen.value = !isOpen.value;
  if (isOpen.value && props.teleport) {
    await nextTick();
    updateFloatingPosition();
  }
};

const selectColor = (val: string) => {
  emit('update:modelValue', val);
  emit('change', val);
  notifyUserEdit(val);
  customHex.value = val;
  isOpen.value = false;
};

const clearColor = () => {
  emit('update:modelValue', '');
  emit('change', '');
  notifyUserEdit('');
  isOpen.value = false;
};

const onNativeColorChange = (e: Event) => {
  const val = (e.target as HTMLInputElement).value.toUpperCase();
  customHex.value = val;
  emit('update:modelValue', val);
  emit('change', val);
  notifyUserEdit(val);
};

const onCustomHexInput = (e: Event) => {
  const raw = (e.target as HTMLInputElement).value.trim();
  const normalized = raw.startsWith('#') ? raw : `#${raw}`;
  customHex.value = normalized;
  if (/^#[0-9a-fA-F]{6}$/.test(normalized)) {
    const upper = normalized.toUpperCase();
    emit('update:modelValue', upper);
    emit('change', upper);
    notifyUserEdit(upper);
  }
};

const handleClickOutside = (e: MouseEvent) => {
  if (!isOpen.value) return;
  const target = e.target as Node;
  if (wrapperRef.value?.contains(target)) return;
  if (popoverRef.value?.contains(target)) return;
  isOpen.value = false;
};

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && isOpen.value) isOpen.value = false;
};

onMounted(() => {
  document.addEventListener('mousedown', handleClickOutside);
  document.addEventListener('keydown', handleKeydown);
  window.addEventListener('resize', updateFloatingPosition);
  window.addEventListener('scroll', updateFloatingPosition, true);
});

onUnmounted(() => {
  document.removeEventListener('mousedown', handleClickOutside);
  document.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('resize', updateFloatingPosition);
  window.removeEventListener('scroll', updateFloatingPosition, true);
});
</script>

<template>
  <div
    ref="wrapperRef"
    class="form-color-picker"
    :class="{ 'is-open': isOpen, 'is-disabled': disabled, 'has-error': !!error }"
  >
    <label v-if="label" :for="id" class="picker-label">
      {{ label }}
      <span v-if="required" class="required-asterisk">*</span>
    </label>

    <div
      ref="triggerRef"
      :id="id"
      class="picker-trigger"
      role="button"
      :tabindex="disabled ? -1 : 0"
      :aria-expanded="isOpen"
      :aria-disabled="disabled"
      @click="toggleOpen"
      @keydown.enter.prevent="toggleOpen"
      @keydown.space.prevent="toggleOpen"
    >
      <div class="picker-value-group">
        <span
          class="picker-swatch-dot"
          :class="{ 'is-empty': !modelValue }"
          :style="modelValue ? { backgroundColor: modelValue } : undefined"
        />
        <span v-if="modelValue" class="picker-value-text">
          {{ displayLabel }}
          <span v-if="isHexValid && selectedOption" class="picker-hex-meta tabular-nums">
            {{ modelValue.toUpperCase() }}
          </span>
        </span>
        <span v-else class="picker-placeholder">{{ placeholder }}</span>
      </div>

      <div class="picker-trigger-right">
        <button
          v-if="clearable && modelValue && !disabled"
          type="button"
          class="picker-clear-btn"
          aria-label="Clear color"
          @click.stop="clearColor"
        >
          <X :size="14" />
        </button>
        <AlertCircle v-if="error" :size="16" class="picker-error-icon" />
        <ChevronDown :size="16" class="picker-chevron" :class="{ 'is-rotated': isOpen }" />
      </div>
    </div>

    <Teleport to="body" :disabled="!teleport">
      <Transition name="picker-pop">
        <div
          v-if="isOpen"
          ref="popoverRef"
          class="picker-popover"
          :class="{ 'is-teleported': teleport }"
          :style="teleport ? floatingStyle : undefined"
          @click.stop
        >
          <div class="swatch-grid">
            <button
              v-for="opt in normalizedOptions"
              :key="opt.value"
              type="button"
              class="swatch-option"
              :class="{ 'is-selected': modelValue?.toLowerCase() === opt.value.toLowerCase() }"
              @click="selectColor(opt.value)"
            >
              <span class="swatch-circle" :style="{ backgroundColor: opt.value }">
                <Check
                  v-if="modelValue?.toLowerCase() === opt.value.toLowerCase()"
                  :size="12"
                  class="swatch-check"
                />
              </span>
              <span class="swatch-meta">
                <span class="swatch-name">{{ opt.label }}</span>
                <span class="swatch-hex tabular-nums">{{ opt.value.toUpperCase() }}</span>
              </span>
            </button>
          </div>

          <div v-if="allowCustom" class="custom-hex-row">
            <label class="native-wheel-btn" title="Pick custom color">
              <Pipette :size="14" />
              <input
                type="color"
                :value="isHexValid ? modelValue : customHex"
                class="native-color-input"
                @input="onNativeColorChange"
              />
            </label>
            <input
              type="text"
              :value="customHex"
              placeholder="#0B529C"
              maxlength="7"
              class="custom-hex-input tabular-nums"
              @input="onCustomHexInput"
            />
          </div>
        </div>
      </Transition>
    </Teleport>

    <p v-if="error" class="picker-error-text">{{ error }}</p>
    <p v-else-if="hint" class="picker-hint-text">{{ hint }}</p>
  </div>
</template>

<style scoped>
.form-color-picker {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

.picker-label {
  font-size: var(--qmt-font-size-xs, 12.5px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.3;
}

.required-asterisk {
  color: var(--alias-color-text-error, #e7000b);
  margin-left: 2px;
}

.picker-trigger {
  height: 40px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.picker-trigger:hover:not([aria-disabled='true']) {
  border-color: var(--alias-color-border-strong, #d4d4d4);
}

.form-color-picker.is-open .picker-trigger,
.picker-trigger:focus-visible {
  outline: none;
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 3px var(--alias-color-background-brand-blue-subtle, rgba(11, 82, 156, 0.12));
}

.form-color-picker.has-error .picker-trigger {
  border-color: var(--alias-color-border-error, #e7000b);
}

.form-color-picker.is-disabled .picker-trigger {
  background-color: var(--alias-color-background-primary, #fafafa);
  cursor: not-allowed;
  opacity: 0.7;
}

.picker-value-group {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
}

.picker-swatch-dot {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  flex-shrink: 0;
  border: 1px solid rgba(0, 0, 0, 0.08);
}

.picker-swatch-dot.is-empty {
  background: repeating-conic-gradient(
      var(--alias-color-border-subtle, #e5e5e5) 0% 25%,
      transparent 0% 50%
    )
    50% / 8px 8px;
}

.picker-value-text {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  font-size: var(--qmt-font-size-sm, 13.5px);
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.picker-hex-meta {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.picker-placeholder {
  font-size: var(--qmt-font-size-sm, 13.5px);
  color: var(--alias-color-text-tertiary, #737373);
}

.picker-trigger-right {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.picker-clear-btn {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.picker-clear-btn:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
}

.picker-error-icon {
  color: var(--alias-color-text-error, #e7000b);
}

.picker-chevron {
  color: var(--alias-color-text-tertiary, #737373);
  transition: transform 0.15s ease;
}

.picker-chevron.is-rotated {
  transform: rotate(180deg);
}

.picker-popover {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  width: 100%;
  min-width: 240px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  box-shadow: 0 12px 24px -6px rgba(0, 0, 0, 0.12), 0 4px 8px -4px rgba(0, 0, 0, 0.06);
  padding: 10px;
  z-index: 60;
}

.picker-popover.is-teleported {
  position: fixed;
}

.swatch-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.swatch-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 9px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition: background-color 0.14s ease, border-color 0.14s ease;
}

.swatch-option:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.swatch-option.is-selected {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-background-brand-blue, #0b529c);
}

.swatch-circle {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 1px solid rgba(0, 0, 0, 0.08);
}

.swatch-check {
  color: #ffffff;
}

.swatch-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.swatch-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.2;
}

.swatch-hex {
  font-size: 11px;
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.25;
}

.custom-hex-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.native-wheel-btn {
  position: relative;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

.native-color-input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
  width: 100%;
  height: 100%;
}

.custom-hex-input {
  flex: 1;
  height: 34px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
}

.custom-hex-input:focus {
  outline: none;
  border-color: var(--alias-color-background-brand-blue, #0b529c);
}

.picker-hint-text {
  margin: 0;
  font-size: 12px;
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 1.35;
}

.picker-error-text {
  margin: 0;
  font-size: 12px;
  color: var(--alias-color-text-error, #e7000b);
  line-height: 1.35;
}

.picker-pop-enter-active,
.picker-pop-leave-active {
  transition: opacity 0.14s ease, transform 0.14s ease;
}

.picker-pop-enter-from,
.picker-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
