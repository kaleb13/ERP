<!--
  Authoritative QMT DynamicTableModal Component (Figma 6095:96370 & 10178:22759)
  =============================================================================
  WHEN TO USE (SCENARIOS & PLACES):
  - Row expansion modal for `DynamicSubTable.vue`: Opened via the `↗` expand icon on child table rows.
  - Houses all secondary, configuration, or scope fields that should NOT clutter the primary scanning table columns.
  - Standard Header: Entity title + `(Row X)` in tertiary text (`#737373`), top-right close `X` button.
  - Standard Body: 2-column input grid (`gap: 20px`), clean white background, 24px padding.
  - Standard Footer: Compact `--qmt-modal-footer-padding` (`12px 24px`, matching QuickCreateModal),
    `#FAFAFA` canvas background, `#E5E5E5` subtle top border, QMT `<BaseButton size="md">`
    red destructive `Delete` button on bottom-left, row navigation (`↓`/`↑`), `Duplicate Row`,
    and `Insert Above/Below` on bottom-right.

  WHEN NOT TO USE:
  - DO NOT create ad-hoc bespoke modal overlays for child lines.
  - DO NOT use for standalone page dialogs or confirmation alerts.
  - DO NOT place `<BaseAlert>` banners, warning callouts, or computed metric/summary strips inside expanded row modals — keep expanded modals strictly focused on row form fields (use inline `:error` on inputs for row validation, and keep table-level alerts on the parent sub-table card).
-->
<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue';
import { X, ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-vue-next';
import BaseButton from '../ui/BaseButton.vue';

interface Props {
  /** Controls modal visibility. Supports v-model:show or :show */
  show: boolean;
  /** Primary entity / action name (e.g. 'Create Item', 'Edit Schedule Day') */
  title: string;
  /** 0-based index of the currently active row */
  rowIndex: number;
  /** Total count of rows */
  totalRows?: number;
  /** Whether the row can be deleted */
  canDelete?: boolean;
  /** Can navigate to next row (down) */
  canNavigateDown?: boolean;
  /** Can navigate to previous row (up) */
  canNavigateUp?: boolean;
  /** Whether duplicate row action is allowed */
  canDuplicate?: boolean;
  /** Whether insert above action is allowed */
  canInsertAbove?: boolean;
  /** Whether insert below action is allowed */
  canInsertBelow?: boolean;
  /** Maximum modal card width (default '860px') */
  maxWidth?: string;
}

const props = withDefaults(defineProps<Props>(), {
  totalRows: 1,
  canDelete: true,
  canNavigateDown: false,
  canNavigateUp: false,
  canDuplicate: true,
  canInsertAbove: true,
  canInsertBelow: true,
  maxWidth: '860px'
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'close'): void;
  (e: 'delete'): void;
  (e: 'navigateDown'): void;
  (e: 'navigateUp'): void;
  (e: 'duplicate'): void;
  (e: 'insertAbove'): void;
  (e: 'insertBelow'): void;
}>();

const handleClose = () => {
  emit('update:show', false);
  emit('close');
};

const handleBackdropClick = (e: MouseEvent) => {
  if (e.target === e.currentTarget) {
    handleClose();
  }
};

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && props.show) {
    handleClose();
  }
};

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
});

// Lock body scroll when modal is open
watch(
  () => props.show,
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
    <Transition name="dynamic-modal-fade">
      <div
        v-if="show"
        class="dynamic-modal-backdrop"
        @click="handleBackdropClick"
        role="dialog"
        aria-modal="true"
      >
        <div
          class="dynamic-modal-card"
          :style="{ maxWidth }"
          @click.stop
        >
          <!-- ─── HEADER (Figma 6095:96371) ─── -->
          <div class="dynamic-modal-header">
            <div class="dynamic-modal-title-wrap">
              <span class="dynamic-modal-title-main">{{ title }}</span>
              <span class="dynamic-modal-title-row">(Row {{ rowIndex + 1 }})</span>
            </div>
            <button
              type="button"
              class="btn-modal-close"
              title="Close (Esc)"
              @click="handleClose"
            >
              <X :size="18" />
            </button>
          </div>

          <!-- ─── BODY (Figma 6095:96375) ─── -->
          <div class="dynamic-modal-body">
            <slot />
          </div>

          <!-- ─── FOOTER (Aligned with QuickCreateModal BaseButton size="sm") ─── -->
          <div class="dynamic-modal-footer">
            <!-- Left: Red Destructive Delete Action -->
            <div class="footer-left">
              <BaseButton
                v-if="canDelete"
                variant="error"
                size="md"
                class="btn-dynamic-delete"
                title="Delete Row"
                aria-label="Delete Row"
                @click="$emit('delete')"
              >
                <template #icon-left>
                  <Trash2 :size="15" class="mobile-only-delete-icon" />
                </template>
                <span class="mobile-hide-btn-text">Delete</span>
              </BaseButton>
            </div>

            <!-- Right: Action Buttons Group (↓, ↑, Duplicate Row, Insert Above, Insert Below) -->
            <div class="footer-right">
              <BaseButton
                variant="secondary-gray"
                size="md"
                :iconOnly="true"
                :disabled="!canNavigateDown"
                title="Next Row (Down)"
                aria-label="Next Row"
                class="btn-nav-square"
                @click="$emit('navigateDown')"
              >
                <ArrowDown :size="15" />
              </BaseButton>

              <BaseButton
                variant="secondary-gray"
                size="md"
                :iconOnly="true"
                :disabled="!canNavigateUp"
                title="Previous Row (Up)"
                aria-label="Previous Row"
                class="btn-nav-square"
                @click="$emit('navigateUp')"
              >
                <ArrowUp :size="15" />
              </BaseButton>

              <BaseButton
                v-if="canDuplicate"
                variant="secondary-gray"
                size="md"
                class="btn-dynamic-duplicate"
                title="Duplicate Current Row"
                aria-label="Duplicate Current Row"
                @click="$emit('duplicate')"
              >
                <template #icon-left>
                  <Copy :size="14" />
                </template>
                <span class="mobile-hide-btn-text">Duplicate Row</span>
              </BaseButton>

              <BaseButton
                v-if="canInsertAbove"
                variant="secondary-gray"
                size="md"
                title="Insert Blank Row Above"
                @click="$emit('insertAbove')"
              >
                <template #icon-left>
                  <Plus :size="14" />
                </template>
                <span class="mobile-hide-btn-text">Insert </span>Above
              </BaseButton>

              <BaseButton
                v-if="canInsertBelow"
                variant="secondary-gray"
                size="md"
                title="Insert Blank Row Below"
                @click="$emit('insertBelow')"
              >
                <template #icon-left>
                  <Plus :size="14" />
                </template>
                <span class="mobile-hide-btn-text">Insert </span>Below
              </BaseButton>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
/* ─── Backdrop (Common Top-Anchored Working Modal Standard) ─── */
.dynamic-modal-backdrop {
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

/* ─── Modal Card Container (Figma 6095:96370) ─── */
.dynamic-modal-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 16px;
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  overflow: hidden;
  animation: dynamicModalPop 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes dynamicModalPop {
  from {
    opacity: 0;
    transform: translateY(-8px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

/* ─── Header (Figma 6095:96371) ─── */
.dynamic-modal-header {
  padding: 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  flex-shrink: 0;
}

.dynamic-modal-title-wrap {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.dynamic-modal-title-main {
  font-size: var(--qmt-font-size-xl, 18px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  line-height: var(--qmt-line-height-xl, 26px);
}

.dynamic-modal-title-row {
  font-size: var(--qmt-font-size-xl, 18px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  line-height: var(--qmt-line-height-xl, 26px);
}

.btn-modal-close {
  width: 32px;
  height: 32px;
  border-radius: var(--alias-radius-lg, 8px);
  background-color: transparent;
  border: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-modal-close:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

/* ─── Body (Figma 6095:96375) ─── */
.dynamic-modal-body {
  padding: 0 24px 24px 24px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  overflow-y: auto;
  flex: 1 1 auto;
  min-height: 0;
}

/* ─── Footer (Compact Unified QMT Modal Footer — matches QuickCreateModal) ─── */
.dynamic-modal-footer {
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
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

.footer-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.btn-nav-square {
  width: var(--qmt-button-sm-height, 32px);
  height: var(--qmt-button-sm-height, 32px);
}

/* ─── Transition ─── */
.dynamic-modal-fade-enter-active,
.dynamic-modal-fade-leave-active {
  transition: opacity 0.2s ease;
}

.dynamic-modal-fade-enter-from,
.dynamic-modal-fade-leave-to {
  opacity: 0;
}

@keyframes dynamicModalDrawerUp {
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
  .dynamic-modal-backdrop {
    align-items: flex-end;
    padding: 44px 0 0 0;
  }

  .dynamic-modal-card {
    max-width: 100% !important;
    width: 100%;
    height: calc(100dvh - 44px);
    max-height: calc(100dvh - 44px);
    border-radius: 16px 16px 0 0;
    border-left: none;
    border-right: none;
    border-bottom: none;
    animation: dynamicModalDrawerUp 0.24s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .dynamic-modal-header {
    padding: 18px 16px 12px;
  }

  .dynamic-modal-body {
    padding: 0 16px 16px;
  }

  .dynamic-modal-footer {
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px));
    flex-wrap: nowrap;
    gap: 8px;
  }

  .mobile-only-delete-icon {
    display: inline-flex;
  }

  .mobile-hide-btn-text {
    display: none;
  }

  .btn-dynamic-delete,
  .btn-dynamic-duplicate {
    width: var(--qmt-button-sm-height, 30px) !important;
    min-width: var(--qmt-button-sm-height, 30px) !important;
    padding: 0 !important;
    justify-content: center;
  }

  .footer-right {
    flex-wrap: nowrap;
    gap: 6px;
  }
}

@media (min-width: 769px) {
  .mobile-only-delete-icon {
    display: none !important;
  }
}
</style>
