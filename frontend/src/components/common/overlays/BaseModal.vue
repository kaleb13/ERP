<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue';
import { X } from 'lucide-vue-next';

interface Props {
  modelValue?: boolean;
  show?: boolean;
  title?: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  closeOnBackdrop?: boolean;
  flush?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  show: undefined,
  title: '',
  subtitle: '',
  size: 'md',
  closeOnBackdrop: true,
  flush: false
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'update:show', value: boolean): void;
  (e: 'close'): void;
}>();

const isVisible = computed(() => {
  if (props.modelValue !== undefined) return props.modelValue;
  if (props.show !== undefined) return props.show;
  return false;
});

const close = () => {
  emit('update:modelValue', false);
  emit('update:show', false);
  emit('close');
};

const onBackdropClick = () => {
  if (props.closeOnBackdrop) close();
};

// Menus and popups can open above this one; Escape closes those first
const Z_INDEX = 9998;
const isCovered = () =>
  Array.from(document.querySelectorAll('[role="dialog"], [role="menu"]')).some((el) => {
    const layer = el.closest('body > *');
    return Boolean(layer) && Number(getComputedStyle(layer!).zIndex) > Z_INDEX;
  });

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && isVisible.value && !isCovered()) close();
};

onMounted(() => window.addEventListener('keydown', onKeydown));
onUnmounted(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <Teleport to="body">
    <Transition name="qmt-base-modal-fade">
      <div
        v-if="isVisible"
        class="qmt-base-modal-backdrop"
        @click.self="onBackdropClick"
      >
        <div
          class="qmt-base-modal-card"
          :class="`qmt-base-modal-card--${size}`"
          role="dialog"
          aria-modal="true"
          @click.stop
        >
          <div v-if="title || $slots.header || $slots.badge || $slots['header-actions']" class="qmt-base-modal-header">
            <slot name="header">
              <div class="qmt-base-modal-title-group">
                <div class="qmt-base-modal-title-row">
                  <h3 class="qmt-base-modal-title">{{ title }}</h3>
                  <slot name="badge" />
                </div>
                <p v-if="subtitle" class="qmt-base-modal-subtitle">{{ subtitle }}</p>
              </div>
            </slot>

            <div class="qmt-base-modal-header-right">
              <slot name="header-actions" />
              <button
                type="button"
                class="qmt-base-modal-close"
                aria-label="Close modal"
                @click="close"
              >
                <X :size="18" />
              </button>
            </div>
          </div>

          <div class="qmt-base-modal-body" :class="{ 'is-flush': flush }">
            <slot />
          </div>

          <div v-if="$slots.footer" class="qmt-base-modal-footer">
            <slot name="footer" />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.qmt-base-modal-backdrop {
  position: fixed;
  inset: 0;
  background-color: var(--qmt-backdrop-overlay, rgba(10, 13, 18, 0.45));
  backdrop-filter: blur(3px);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: var(--qmt-modal-top-offset, clamp(48px, 7vh, 72px)) 24px var(--qmt-modal-bottom-offset, 40px);
  z-index: 9998;
}

.qmt-base-modal-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  overflow: hidden;
  animation: qmtBaseModalPop 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.qmt-base-modal-card--sm { max-width: 480px; }
.qmt-base-modal-card--md { max-width: 600px; }
.qmt-base-modal-card--lg { max-width: 780px; }
.qmt-base-modal-card--xl { max-width: 980px; }

.qmt-base-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px 16px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  flex-shrink: 0;
}

.qmt-base-modal-title-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.qmt-base-modal-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.qmt-base-modal-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.35;
}

.qmt-base-modal-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
}

.qmt-base-modal-header-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.qmt-base-modal-close {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.qmt-base-modal-close:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-base-modal-body {
  padding: 20px 24px;
  overflow-y: auto;
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.qmt-base-modal-body.is-flush {
  padding: 0;
  gap: 0;
}

.qmt-base-modal-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
  flex-shrink: 0;
}

@keyframes qmtBaseModalPop {
  from {
    opacity: 0;
    transform: translateY(-8px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.qmt-base-modal-fade-enter-active,
.qmt-base-modal-fade-leave-active {
  transition: opacity 0.18s ease;
}

.qmt-base-modal-fade-enter-from,
.qmt-base-modal-fade-leave-to {
  opacity: 0;
}

@media (max-width: 640px) {
  .qmt-base-modal-backdrop {
    align-items: flex-end;
    padding: 40px 0 0 0;
  }

  .qmt-base-modal-card {
    max-width: 100%;
    max-height: calc(100vh - 40px);
    border-radius: 16px 16px 0 0;
  }
}
</style>
