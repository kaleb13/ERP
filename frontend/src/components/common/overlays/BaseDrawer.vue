<script setup lang="ts">
import { computed, getCurrentInstance, onDeactivated, onUnmounted, useSlots, watch } from 'vue';
import { useRoute } from 'vue-router';
import { Maximize2, X } from 'lucide-vue-next';
import AppButton from '../ui/AppButton.vue';

export type DrawerPosition = 'right' | 'bottom';

const props = withDefaults(
  defineProps<{
    /** Controls drawer visibility (use v-model:show or :show) */
    show: boolean;
    /** Placement edge: full-height 'right' slide-over or full-width 'bottom' sheet */
    position?: DrawerPosition;
    /** Panel width when position="right" (e.g. '640px', '680px', '760px') */
    width?: string;
    /** Optional explicit height when position="bottom" (e.g. '92vh', '94vh') */
    height?: string;
    /** Panel max-height when position="bottom" (e.g. '88vh', '94vh') */
    maxHeight?: string;
    /** Optional heading text when not overriding #header-left */
    title?: string;
    /** Optional 1-line subtitle below the heading */
    subtitle?: string;
    /** Shows the secondary "Open Full Form" button immediately left of the close (X) button */
    showFullForm?: boolean;
    /** Label for the top-right full-form expansion button */
    fullFormLabel?: string;
    /** Accessible title / aria-label for the rectangular tertiary-gray close button */
    closeLabel?: string;
    /** Close when clicking the dimmed backdrop */
    closeOnBackdrop?: boolean;
    /** Close when pressing Escape */
    closeOnEsc?: boolean;
    /** Apply standard QMT internal padding to the scrollable body */
    bodyPadding?: boolean;
    /** Stacking z-index (keep below BaseToaster 200000) */
    zIndex?: number;
  }>(),
  {
    position: 'right',
    width: '680px',
    height: '',
    maxHeight: '90vh',
    title: '',
    subtitle: '',
    showFullForm: false,
    fullFormLabel: 'Open Full Form',
    closeLabel: 'Close',
    closeOnBackdrop: true,
    closeOnEsc: true,
    bodyPadding: true,
    zIndex: 12000
  }
);

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'close'): void;
  (e: 'open-full-form'): void;
}>();

const slots = useSlots();

const safeRoute = (() => {
  try {
    return getCurrentInstance() ? useRoute() : null;
  } catch {
    return null;
  }
})();

if (safeRoute) {
  watch(
    () => safeRoute.path,
    (nextPath, prevPath) => {
      if (nextPath !== prevPath && props.show) {
        handleClose();
      }
    }
  );
}

onDeactivated(() => {
  if (props.show) {
    handleClose();
  }
});

const hasFooter = computed(() => Boolean(slots.footer || slots['footer-left']));

const panelStyle = computed(() => {
  if (props.position === 'bottom') {
    return {
      ...(props.height ? { height: props.height } : {}),
      maxHeight: props.maxHeight
    };
  }
  return {
    '--qmt-drawer-width': props.width
  } as Record<string, string>;
});

const handleClose = () => {
  emit('update:show', false);
  emit('close');
};

const handleBackdropClick = () => {
  if (props.closeOnBackdrop) {
    handleClose();
  }
};

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && props.show && props.closeOnEsc) {
    handleClose();
  }
};

watch(
  () => props.show,
  (open) => {
    if (typeof window === 'undefined') return;
    if (open) {
      window.addEventListener('keydown', handleKeydown);
    } else {
      window.removeEventListener('keydown', handleKeydown);
    }
  },
  { immediate: true }
);

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleKeydown);
  }
});
</script>

<template>
  <Teleport to="body">
    <Transition :name="position === 'bottom' ? 'qmt-drawer-bottom' : 'qmt-drawer-right'">
      <div
        v-if="show"
        class="qmt-drawer-backdrop"
        :class="`qmt-drawer-backdrop--${position}`"
        :style="{ zIndex }"
        @click.self="handleBackdropClick"
      >
        <aside
          class="qmt-drawer-panel"
          :class="`qmt-drawer-panel--${position}`"
          :style="panelStyle"
          role="dialog"
          aria-modal="true"
          :aria-label="title || closeLabel"
        >
          <!-- Header -->
          <header class="qmt-drawer__head">
            <div class="qmt-drawer__head-left">
              <slot name="header-left">
                <div class="qmt-drawer__title-group">
                  <div class="qmt-drawer__title-row">
                    <h3 v-if="title" class="qmt-drawer__title">{{ title }}</h3>
                    <slot name="title" />
                    <slot name="badge" />
                  </div>
                  <p v-if="subtitle || $slots.subtitle" class="qmt-drawer__sub">
                    <slot name="subtitle">{{ subtitle }}</slot>
                  </p>
                </div>
              </slot>
            </div>

            <div class="qmt-drawer__head-actions">
              <slot name="header-actions" />
              <AppButton
                v-if="showFullForm"
                variant="secondary-gray"
                size="sm"
                @click="emit('open-full-form')"
              >
                <template #icon-left><Maximize2 :size="14" /></template>
                {{ fullFormLabel }}
              </AppButton>
              <AppButton
                variant="tertiary-gray"
                size="sm"
                :icon-only="true"
                :title="closeLabel"
                :aria-label="closeLabel"
                @click="handleClose"
              >
                <X :size="16" />
              </AppButton>
            </div>
          </header>

          <!-- Scrollable Body -->
          <div
            class="qmt-drawer__body"
            :class="{ 'qmt-drawer__body--padded': bodyPadding }"
          >
            <slot />
          </div>

          <!-- Optional Sticky Footer -->
          <footer v-if="hasFooter" class="qmt-drawer__footer">
            <div class="qmt-drawer__footer-left">
              <slot name="footer-left" />
            </div>
            <div class="qmt-drawer__footer-right">
              <slot name="footer" />
            </div>
          </footer>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.qmt-drawer-backdrop {
  position: fixed;
  inset: 0;
  background-color: var(--alias-color-background-overlay, rgba(0, 0, 0, 0.42));
  backdrop-filter: blur(2px);
  display: flex;
}

.qmt-drawer-backdrop--right {
  justify-content: flex-end;
  align-items: stretch;
}

.qmt-drawer-backdrop--bottom {
  justify-content: stretch;
  align-items: flex-end;
}

.qmt-drawer-panel {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: -8px 0 32px rgba(0, 0, 0, 0.14);
}

/* Right Drawer: Full height + matching rounded left corners */
.qmt-drawer-panel--right {
  width: min(var(--qmt-drawer-width, 680px), 100vw);
  height: 100vh;
  max-height: 100vh;
  border-top-left-radius: var(--alias-radius-2xl, 16px);
  border-bottom-left-radius: var(--alias-radius-2xl, 16px);
  border-left: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

/* Bottom Drawer: Full screen width + rounded top corners */
.qmt-drawer-panel--bottom {
  width: 100%;
  max-width: none;
  border-top-left-radius: var(--alias-radius-2xl, 16px);
  border-top-right-radius: var(--alias-radius-2xl, 16px);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  box-shadow: 0 -10px 36px rgba(0, 0, 0, 0.14);
}

.qmt-drawer__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  flex-shrink: 0;
}

.qmt-drawer__head-left {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
  flex: 1;
}

.qmt-drawer__title-group {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.qmt-drawer__title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.qmt-drawer__title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  line-height: 1.3;
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-drawer__sub {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.45;
  color: var(--alias-color-text-tertiary, #737373);
}

.qmt-drawer__head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.qmt-drawer__body {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.qmt-drawer__body--padded {
  padding: 20px 24px 28px;
}

.qmt-drawer__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
  flex-shrink: 0;
}

.qmt-drawer__footer-left,
.qmt-drawer__footer-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* Transitions */
.qmt-drawer-right-enter-active,
.qmt-drawer-right-leave-active,
.qmt-drawer-bottom-enter-active,
.qmt-drawer-bottom-leave-active {
  transition: opacity 0.2s ease;
}

.qmt-drawer-right-enter-active .qmt-drawer-panel,
.qmt-drawer-right-leave-active .qmt-drawer-panel,
.qmt-drawer-bottom-enter-active .qmt-drawer-panel,
.qmt-drawer-bottom-leave-active .qmt-drawer-panel {
  transition: transform 0.24s cubic-bezier(0.16, 1, 0.3, 1);
}

.qmt-drawer-right-enter-from,
.qmt-drawer-right-leave-to,
.qmt-drawer-bottom-enter-from,
.qmt-drawer-bottom-leave-to {
  opacity: 0;
}

.qmt-drawer-right-enter-from .qmt-drawer-panel,
.qmt-drawer-right-leave-to .qmt-drawer-panel {
  transform: translateX(32px);
}

.qmt-drawer-bottom-enter-from .qmt-drawer-panel,
.qmt-drawer-bottom-leave-to .qmt-drawer-panel {
  transform: translateY(32px);
}

@media (max-width: 768px) {
  .qmt-drawer-backdrop--right,
  .qmt-drawer-backdrop--bottom {
    align-items: flex-end;
    justify-content: stretch;
    padding-top: 44px;
  }

  .qmt-drawer-panel--right,
  .qmt-drawer-panel--bottom {
    width: 100vw;
    max-width: 100vw;
    height: calc(100dvh - 44px) !important;
    max-height: calc(100dvh - 44px) !important;
    border-radius: 16px 16px 0 0;
    border-left: none;
    border-bottom: none;
    border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
    box-shadow: 0 -10px 36px rgba(0, 0, 0, 0.16);
  }

  .qmt-drawer__head {
    padding: 16px;
  }

  .qmt-drawer__body--padded {
    padding: 16px 16px 24px;
  }

  .qmt-drawer__footer {
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px));
    flex-wrap: wrap;
  }
}
</style>
