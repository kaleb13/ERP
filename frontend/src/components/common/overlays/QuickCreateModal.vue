<!--
  ══════════════════════════════════════════════════════════════════════════════
  AUTHORITATIVE ARCHITECTURAL CONTRACT FOR AGENTS & DEVELOPERS:
  1. CORE PHILOSOPHY OF QUICK CREATE (`<= 10` REQUIRED FIELDS, INCLUDING `1:N` PARENTS):
     Use QuickCreateModal whenever a flat or 1:N parent entity has <= 10 required (`NOT NULL`)
     user fields (respecting Slot-1 <FormEntitySelect> when `entity_id` exists), letting the
     user create the master record quickly without upfront clutter.
  2. 1:N PARENT + `[LINE]` CHILD WORKFLOW: Even when an entity owns 1:N `[LINE]` child tables,
     if its required parent fields are <= 10, `+ Create [Entity]` opens QuickCreateModal first;
     after creation, expose `Add [Line Name]` (`icon: Plus`, zero literal '+' inside `label`)
     in the directory row's 3-dot (`⋯`) action menu (opening a dedicated modal for simple lines
     or a full page for complex lines).
  3. WHEN TO BYPASS MODAL (`> 10` REQUIRED FIELDS): Bypass QuickCreateModal straight to
     `[Entity]Create.vue` ONLY when required user fields exceed 10 or require heavy upfront
     multi-rule configuration that cannot fit comfortably in a modal.
  4. EXPAND FULL FORM MANDATE: Keep `:showExpandButton="true"` on parent QuickCreateModals so
     clicking "Expand Full Form" navigates to `[Entity]Create.vue` (2+ `<BaseTabs>` with
     `<DynamicSubTable />` on child `[LINE]` tabs), carrying over typed values via `route.query`.
  5. ZERO DYNAMIC SUB-TABLES IN MODAL: Never embed `<DynamicSubTable />` inside QuickCreateModal.
  ══════════════════════════════════════════════════════════════════════════════
-->
<script setup lang="ts">
import { ref, computed, onDeactivated, onMounted, onUnmounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { X, Maximize2 } from 'lucide-vue-next';
import BaseButton from '../ui/BaseButton.vue';

interface Props {
  /** Controls modal visibility with v-model or v-model:modelValue */
  modelValue?: boolean;
  /** Controls modal visibility with v-model:show */
  show?: boolean;
  /** Backwards compatibility alias for show. */
  isOpen?: boolean;
  /** Modal header title (e.g. 'Create Customer', 'Quick Add Position'). */
  title: string;
  /** Target route when "Expand Full Form" is clicked (optional if @expand is handled). */
  expandRoute?: string | object;
  /** Custom label for the bottom-left expand action. */
  expandLabel?: string;
  /** Whether to show the bottom-left "Expand Full Form" button. Default is true. */
  showExpandButton?: boolean;
  /** Backwards compatibility alias for showExpandButton. */
  showExpand?: boolean;
  /** Save button label. Default is 'Save'. */
  saveLabel?: string;
  /** Backwards compatibility alias for saveLabel. */
  submitLabel?: string;
  /** Cancel button label. Default is 'Cancel'. */
  cancelLabel?: string;
  /** Disables the save button and displays a spinner if loading. */
  loading?: boolean;
  /** Disables the save button. */
  disabled?: boolean;
  /** Modal width size: 'sm' (480px), 'md' (580px, default), 'lg' (720px). */
  width?: 'sm' | 'md' | 'lg';
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  show: undefined,
  isOpen: undefined,
  expandRoute: undefined,
  expandLabel: 'Expand Full Form',
  showExpandButton: true,
  showExpand: undefined,
  saveLabel: undefined,
  submitLabel: undefined,
  cancelLabel: 'Cancel',
  loading: false,
  disabled: false,
  width: 'md'
});

const isModalVisible = computed(() => {
  if (props.modelValue !== undefined) return props.modelValue;
  if (props.show !== undefined) return props.show;
  if (props.isOpen !== undefined) return props.isOpen;
  return false;
});

const isExpandVisible = computed(() => {
  if (props.showExpand !== undefined) return props.showExpand;
  return props.showExpandButton;
});

const effectiveSaveLabel = computed(() => {
  return props.saveLabel || props.submitLabel || 'Save';
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'update:show', value: boolean): void;
  (e: 'update:isOpen', value: boolean): void;
  (e: 'save'): void;
  (e: 'submit'): void;
  (e: 'cancel'): void;
  (e: 'close'): void;
  (e: 'expand'): void;
}>();

const router = useRouter();
const handleClose = () => {
  emit('update:modelValue', false);
  emit('update:show', false);
  emit('update:isOpen', false);
  emit('cancel');
  emit('close');
};

const handleSave = () => {
  emit('save');
  emit('submit');
};

const handleExpand = () => {
  emit('expand');
  emit('update:modelValue', false);
  emit('update:show', false);
  emit('update:isOpen', false);
  if (props.expandRoute) {
    router.push(props.expandRoute);
  }
};

const handleBackdropClick = (e: MouseEvent) => {
  if (e.target === e.currentTarget) {
    handleClose();
  }
};

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && isModalVisible.value) {
    handleClose();
  }
};

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
  document.body.style.overflow = '';
});

onDeactivated(() => {
  document.body.style.overflow = '';
  if (isModalVisible.value) {
    handleClose();
  }
});

watch(
  () => router.currentRoute.value.path,
  (nextPath, prevPath) => {
    if (nextPath !== prevPath && isModalVisible.value) {
      document.body.style.overflow = '';
      handleClose();
    }
  }
);

// Lock body scroll when modal is open
watch(
  isModalVisible,
  (isOpen) => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
  }
);
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div 
        v-if="isModalVisible" 
        class="quick-modal-backdrop" 
        @click="handleBackdropClick"
      >
        <div 
          class="quick-modal-card" 
          :class="`quick-modal-card--${width}`"
          role="dialog"
          aria-modal="true"
        >
          <!-- MODAL HEADER (Title only, no subtitle, no bottom line) -->
          <div class="quick-modal-header">
            <div class="modal-header-left">
              <h3 class="quick-modal-title">{{ title }}</h3>
              <slot name="header-left" />
            </div>
            <div class="modal-header-actions">
              <slot name="header-actions" />
              <button 
                type="button" 
                class="btn-close-modal" 
                title="Close (Esc)" 
                @click="handleClose"
              >
                <X :size="18" />
              </button>
            </div>
          </div>

          <!-- MODAL FORM BODY (Max 5 Essential Fields) -->
          <div class="quick-modal-body">
            <slot />
          </div>

          <!-- MODAL FOOTER (Bottom-Left: Secondary Actions | Bottom-Right: Primary Save) -->
          <div class="quick-modal-footer">
            <!-- Bottom-Left: Secondary Button (Expand Full Form) -->
            <div class="footer-left">
              <slot name="footer-left">
                <BaseButton
                  v-if="isExpandVisible"
                  variant="secondary-gray"
                  size="md"
                  @click="handleExpand"
                >
                  <template #icon-left>
                    <Maximize2 :size="14" />
                  </template>
                  {{ expandLabel }}
                </BaseButton>
              </slot>
            </div>

            <!-- Bottom-Right: Primary Button (Save - Strictly Plain Text, Zero Icons) -->
            <div class="footer-right">
              <BaseButton
                variant="primary"
                size="md"
                :loading="loading"
                :disabled="disabled"
                @click="handleSave"
              >
                {{ effectiveSaveLabel }}
              </BaseButton>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
/* BACKDROP — Common Top-Anchored Working Modal Standard */
.quick-modal-backdrop {
  position: fixed;
  inset: 0;
  background-color: rgba(10, 13, 18, 0.45);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: var(--qmt-modal-top-offset, clamp(48px, 7vh, 72px)) 24px var(--qmt-modal-bottom-offset, 40px);
  z-index: 9999;
  user-select: none;
}

/* MODAL CARD CONTAINER */
.quick-modal-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: var(--alias-radius-2xl, 16px);
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04), 0 0 0 1px rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  width: 100%;
  overflow: hidden;
  animation: modalPop 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.quick-modal-card--sm { max-width: 480px; }
.quick-modal-card--md { max-width: 580px; }
.quick-modal-card--lg { max-width: 720px; }

/* HEADER - Title only, no bottom line, seamless transition */
.quick-modal-header {
  padding: var(--alias-spacing-3xl, 24px) var(--alias-spacing-3xl, 24px) var(--alias-spacing-md, 8px) var(--alias-spacing-3xl, 24px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--alias-spacing-xl, 16px);
  flex-shrink: 0;
}

.modal-header-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.modal-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.quick-modal-title {
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  letter-spacing: 0;
  margin: 0;
  line-height: 1.25;
}

.btn-close-modal {
  background: none;
  border: none;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  padding: var(--alias-spacing-sm, 6px);
  border-radius: var(--alias-radius-lg, 8px);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
  margin-top: -2px;
  margin-right: -4px;
}

.btn-close-modal:hover {
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

/* BODY */
.quick-modal-body {
  padding: var(--alias-spacing-2xl, 20px) var(--alias-spacing-3xl, 24px);
  overflow-y: auto;
  flex: 1 1 auto;
  min-height: 0;
}

/* FOOTER */
.quick-modal-footer {
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--alias-spacing-lg, 12px);
  flex-shrink: 0;
}

.footer-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.quick-draft-menu-wrapper {
  position: relative;
  display: inline-flex;
}

.btn-quick-more {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-quick-more:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.quick-draft-dropdown {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 0;
  min-width: 160px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
  padding: 4px 0;
  z-index: 60;
  animation: fadeIn 0.12s ease-in-out;
}

.quick-draft-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: none;
  background: transparent;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  text-align: left;
  transition: background-color 0.1s ease;
}
.quick-draft-item:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.quick-draft-icon {
  color: var(--alias-color-text-tertiary, #737373);
}
.quick-draft-item:hover .quick-draft-icon {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.footer-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* ANIMATIONS */
@keyframes modalPop {
  from {
    opacity: 0;
    transform: translateY(-8px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.15s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}

@keyframes quickModalDrawerUp {
  from {
    opacity: 0;
    transform: translateY(28px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 768px) {
  .quick-modal-backdrop {
    align-items: flex-end;
    padding: 44px 0 0 0;
  }

  .quick-modal-card,
  .quick-modal-card--sm,
  .quick-modal-card--md,
  .quick-modal-card--lg {
    max-width: 100%;
    width: 100%;
    height: calc(100dvh - 44px);
    max-height: calc(100dvh - 44px);
    border-radius: 16px 16px 0 0;
    animation: quickModalDrawerUp 0.24s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .quick-modal-header {
    padding: 18px 16px 10px;
  }

  .quick-modal-body {
    padding: 16px;
  }

  .quick-modal-footer {
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px));
    flex-wrap: wrap;
  }
}
</style>
