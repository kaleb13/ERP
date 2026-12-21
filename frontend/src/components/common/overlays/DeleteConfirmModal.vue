<!--
  Authoritative QMT Confirmation Modal Family
  ===========================================
  Canonical Figma nodes in `05qJWp6THRmHsOuLX8oc5U` (`Common` / `Resources - To Copy AnD Edit` `10178:21881`):
  - Delete:     `10178:13344` — AlertTriangle (error), error-tinted summary card, error Delete CTA
  - Deactivate: `10178:13400` — ToggleLeft (error), #FAFAFA card + error border + Active → Inactive badges, error Deactivate CTA
  - Activate:   `10178:13447` — ToggleRight (success), #FAFAFA card + success border + Inactive → Active badges, primary (#0B529C) Activate CTA

  Driven globally via `useConfirmDelete()` / `useConfirmModal()` (mounted once in App.vue)
  or locally via `v-model:show` + `@confirm` / `@cancel`.
-->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from 'vue';
import {
  AlertTriangle,
  ArrowRight,
  HelpCircle,
  Info,
  ToggleLeft,
  ToggleRight,
  X
} from 'lucide-vue-next';
import AppButton from '../ui/AppButton.vue';
import BaseBadge from '../ui/BaseBadge.vue';
import type { ButtonVariant } from '../ui/BaseButton.vue';
import {
  ACTIVATE_TRANSITION,
  DEACTIVATE_TRANSITION,
  useConfirmDelete,
  type ConfirmModalMode,
  type ConfirmModalTone,
  type ConfirmStatusTransition
} from '../../../composables/useConfirmDelete';

interface Props {
  show?: boolean;
  mode?: ConfirmModalMode;
  title?: string;
  entityType?: string;
  entityName?: string;
  message?: string;
  count?: number;
  tone?: ConfirmModalTone;
  statusTransition?: ConfirmStatusTransition | null;
  confirmLabel?: string;
  cancelLabel?: string;
  global?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  show: undefined,
  mode: undefined,
  title: undefined,
  entityType: undefined,
  entityName: undefined,
  message: undefined,
  count: undefined,
  tone: undefined,
  statusTransition: undefined,
  confirmLabel: undefined,
  cancelLabel: undefined,
  global: false
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'confirm'): void;
  (e: 'cancel'): void;
}>();

const { state, accept, cancel } = useConfirmDelete();

const isVisible = computed(() => (props.global ? state.value.show : Boolean(props.show)));
const resolvedMode = computed<ConfirmModalMode>(() =>
  props.global ? state.value.mode : props.mode ?? 'delete'
);
const resolvedTone = computed<ConfirmModalTone>(() => {
  if (props.global) return state.value.tone;
  if (props.tone) return props.tone;
  if (resolvedMode.value === 'activate') return 'success';
  if (resolvedMode.value === 'delete' || resolvedMode.value === 'deactivate') return 'error';
  return 'primary';
});
const resolvedTitle = computed(() => {
  if (props.global) return state.value.title;
  if (props.title) return props.title;
  if (resolvedMode.value === 'deactivate') return 'Confirm deactivation?';
  if (resolvedMode.value === 'activate') return 'Confirm activation?';
  if (resolvedMode.value === 'delete' || resolvedTone.value === 'error') return 'Confirm deletion?';
  return 'Confirm action?';
});
const resolvedEntityType = computed(() =>
  props.global ? state.value.entityType : props.entityType ?? ''
);
const resolvedEntityName = computed(() =>
  props.global ? state.value.entityName : props.entityName ?? ''
);
const resolvedMessage = computed(() =>
  props.global ? state.value.message : props.message ?? ''
);
const resolvedCount = computed(() =>
  props.global ? state.value.count : props.count ?? 1
);
const resolvedStatusTransition = computed<ConfirmStatusTransition | null>(() => {
  if (props.global) return state.value.statusTransition;
  if (props.statusTransition !== undefined) return props.statusTransition;
  if (resolvedMode.value === 'deactivate') return DEACTIVATE_TRANSITION;
  if (resolvedMode.value === 'activate') return ACTIVATE_TRANSITION;
  return null;
});
const resolvedConfirmLabel = computed(() => {
  if (props.global) return state.value.confirmLabel;
  if (props.confirmLabel) return props.confirmLabel;
  if (resolvedMode.value === 'deactivate') return 'Deactivate';
  if (resolvedMode.value === 'activate') return 'Activate';
  if (resolvedMode.value === 'delete' || resolvedTone.value === 'error') return 'Delete';
  return 'Confirm';
});
const resolvedCancelLabel = computed(() =>
  props.global ? state.value.cancelLabel : props.cancelLabel ?? 'Cancel'
);

const isPlural = computed(() => resolvedCount.value > 1);
const showTargetCard = computed(() =>
  Boolean(resolvedEntityType.value || resolvedEntityName.value || resolvedStatusTransition.value)
);

const targetCardClass = computed(() => {
  if (resolvedMode.value === 'deactivate') return 'qmt-confirm-target--deactivate';
  if (resolvedMode.value === 'activate') return 'qmt-confirm-target--activate';
  return `qmt-confirm-target--${resolvedTone.value}`;
});

const headerIcon = computed(() => {
  if (resolvedMode.value === 'deactivate') return ToggleLeft;
  if (resolvedMode.value === 'activate') return ToggleRight;
  if (resolvedTone.value === 'info') return Info;
  if (resolvedTone.value === 'primary') return HelpCircle;
  return AlertTriangle;
});

const confirmButtonVariant = computed<ButtonVariant>(() => {
  if (resolvedMode.value === 'activate') return 'primary';
  if (resolvedMode.value === 'delete' || resolvedMode.value === 'deactivate') return 'error';
  if (resolvedTone.value === 'error') return 'error';
  if (resolvedTone.value === 'warning') return 'warning';
  if (resolvedTone.value === 'success') return 'primary';
  return 'primary';
});

const subjectLabel = computed(() => {
  if (resolvedEntityName.value) {
    return isPlural.value ? resolvedEntityName.value : `“${resolvedEntityName.value}”`;
  }
  if (resolvedEntityType.value) {
    return isPlural.value ? `These ${resolvedEntityType.value}` : `This ${resolvedEntityType.value}`;
  }
  return isPlural.value ? 'The selected records' : 'This record';
});

const handleCancel = () => {
  if (props.global) {
    cancel();
  } else {
    emit('update:show', false);
    emit('cancel');
  }
};

const handleConfirm = () => {
  if (props.global) {
    accept();
  } else {
    emit('update:show', false);
    emit('confirm');
  }
};

const handleKeydown = (e: KeyboardEvent) => {
  if (!isVisible.value) return;
  if (e.key === 'Escape') {
    e.stopPropagation();
    handleCancel();
  }
};

let previousBodyOverflow: string | null = null;
watch(isVisible, (open) => {
  if (open) {
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  } else if (previousBodyOverflow !== null) {
    document.body.style.overflow = previousBodyOverflow;
    previousBodyOverflow = null;
  }
});

onMounted(() => window.addEventListener('keydown', handleKeydown));
onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
  if (previousBodyOverflow !== null) {
    document.body.style.overflow = previousBodyOverflow;
    previousBodyOverflow = null;
  }
});
</script>

<template>
  <Teleport to="body">
    <Transition name="qmt-confirm-fade">
      <div
        v-if="isVisible"
        class="qmt-confirm-overlay"
        role="dialog"
        aria-modal="true"
        :aria-label="resolvedTitle"
        @click.self="handleCancel"
      >
        <div class="qmt-confirm-card">
          <!-- Header: semantic icon + SemiBold title, rectangular close button -->
          <div class="qmt-confirm-header">
            <div class="qmt-confirm-header-left">
              <component
                :is="headerIcon"
                :size="22"
                :stroke-width="2"
                class="qmt-confirm-icon"
                :class="`qmt-confirm-icon--${resolvedTone}`"
              />
              <h3 class="qmt-confirm-title">{{ resolvedTitle }}</h3>
            </div>
            <AppButton
              variant="tertiary-gray"
              size="sm"
              :iconOnly="true"
              title="Close (Esc)"
              aria-label="Close confirmation modal"
              @click="handleCancel"
            >
              <X :size="18" />
            </AppButton>
          </div>

          <!-- Body: mode-aware description + summary card (with optional status transition badges) -->
          <div class="qmt-confirm-body">
            <p v-if="resolvedMessage" class="qmt-confirm-message">{{ resolvedMessage }}</p>
            <p v-else-if="resolvedMode === 'deactivate'" class="qmt-confirm-message">
              {{ subjectLabel }} will be hidden from active selections. You can re-activate
              {{ isPlural ? 'them' : 'it' }} anytime.
            </p>
            <p v-else-if="resolvedMode === 'activate'" class="qmt-confirm-message">
              {{ subjectLabel }} will be restored to active selections. You can deactivate
              {{ isPlural ? 'them' : 'it' }} anytime.
            </p>
            <p v-else-if="resolvedTone === 'error' && resolvedEntityType" class="qmt-confirm-message">
              You’re about to delete {{ isPlural ? 'these' : 'this' }}
              <strong class="qmt-confirm-entity-inline">{{ resolvedEntityType }}</strong>.
              Please double-check before proceeding, as this action cannot be undone.
            </p>
            <p v-else-if="resolvedTone === 'error'" class="qmt-confirm-message">
              Please double-check before proceeding, as this action cannot be undone.
            </p>
            <p v-else-if="resolvedEntityType" class="qmt-confirm-message">
              You’re about to update {{ isPlural ? 'these' : 'this' }}
              <strong class="qmt-confirm-entity-inline">{{ resolvedEntityType }}</strong>.
              Please double-check before confirming this action.
            </p>
            <p v-else class="qmt-confirm-message">
              Please double-check before confirming this action.
            </p>

            <!-- Summary Card (10178:13353 Delete / 10178:13409 Deactivate / 10178:13456 Activate) -->
            <div
              v-if="showTargetCard"
              class="qmt-confirm-target"
              :class="[targetCardClass, { 'qmt-confirm-target--with-transition': Boolean(resolvedStatusTransition) }]"
            >
              <div class="qmt-confirm-target-info">
                <span v-if="resolvedEntityType" class="qmt-confirm-target-type">
                  {{ resolvedEntityType }}
                </span>
                <span v-if="resolvedEntityName" class="qmt-confirm-target-name">
                  {{ resolvedEntityName }}
                </span>
              </div>

              <div v-if="resolvedStatusTransition" class="qmt-confirm-transition">
                <BaseBadge :color="resolvedStatusTransition.fromColor" size="sm">
                  {{ resolvedStatusTransition.fromLabel }}
                </BaseBadge>
                <ArrowRight :size="18" :stroke-width="1.75" class="qmt-confirm-arrow" />
                <BaseBadge :color="resolvedStatusTransition.toColor" size="sm">
                  {{ resolvedStatusTransition.toLabel }}
                </BaseBadge>
              </div>
            </div>

            <slot />
          </div>

          <!-- Footer: subtle #FAFAFA surface, top divider, right-aligned buttons -->
          <div class="qmt-confirm-footer">
            <AppButton variant="secondary-gray" size="sm" @click="handleCancel">
              {{ resolvedCancelLabel }}
            </AppButton>
            <AppButton :variant="confirmButtonVariant" size="sm" @click="handleConfirm">
              {{ resolvedConfirmLabel }}
            </AppButton>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.qmt-confirm-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(10, 13, 18, 0.45);
  backdrop-filter: blur(2px);
  z-index: 150000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--alias-spacing-xl, 16px);
  font-family: var(--qmt-font-family-sans);
}

.qmt-confirm-card {
  width: 100%;
  max-width: 512px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-radius: var(--alias-radius-2xl, 16px);
  box-shadow:
    0 20px 25px -5px rgba(0, 0, 0, 0.1),
    0 10px 10px -5px rgba(0, 0, 0, 0.04);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  max-height: calc(100vh - 40px);
}

/* Header */
.qmt-confirm-header {
  padding: var(--alias-spacing-3xl, 24px) var(--alias-spacing-3xl, 24px) 0 var(--alias-spacing-3xl, 24px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--alias-spacing-xl, 16px);
  background: transparent;
}

.qmt-confirm-header-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  background: transparent;
}

.qmt-confirm-icon {
  flex-shrink: 0;
}

.qmt-confirm-icon--error {
  color: var(--alias-color-icon-error, #e7000b);
}

.qmt-confirm-icon--success {
  color: var(--alias-color-icon-success, #009966);
}

.qmt-confirm-icon--warning {
  color: var(--alias-color-icon-warning, #e17100);
}

.qmt-confirm-icon--info {
  color: var(--alias-color-icon-info, #0084d1);
}

.qmt-confirm-icon--primary {
  color: var(--alias-color-icon-brand, #0b529c);
}

.qmt-confirm-title {
  margin: 0;
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-xl, 18px);
  font-weight: 600;
  line-height: var(--qmt-line-height-xl, 26px);
  letter-spacing: 0;
  color: var(--alias-color-text-secondary, #404040);
  background: transparent;
}

/* Body */
.qmt-confirm-body {
  padding: var(--alias-spacing-3xl, 24px);
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-xl, 16px);
  overflow-y: auto;
  background: transparent;
}

.qmt-confirm-message {
  margin: 0;
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--alias-color-text-tertiary, #737373);
  background: transparent;
}

.qmt-confirm-entity-inline {
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  background: transparent;
}

/* Summary card */
.qmt-confirm-target {
  width: 100%;
  padding: var(--alias-spacing-2xl, 20px) var(--alias-spacing-3xl, 24px);
  border-radius: var(--alias-radius-xl, 12px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--alias-spacing-xl, 16px);
  box-sizing: border-box;
}

.qmt-confirm-target-info {
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-sm, 6px);
  min-width: 0;
  flex: 1;
  background: transparent;
}

/* Delete: tinted error surface (10178:13353) */
.qmt-confirm-target--error {
  background-color: var(--alias-color-background-error-surface, #fef2f2);
  border: 1px solid var(--alias-color-border-error, #ffa2a2);
}

/* Deactivate: neutral #FAFAFA surface + error border (10178:13409) */
.qmt-confirm-target--deactivate {
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-error, #ffa2a2);
}

/* Activate: neutral #FAFAFA surface + success border (10178:13456) */
.qmt-confirm-target--activate {
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-success, #5ee9b5);
}

.qmt-confirm-target--success {
  background-color: var(--alias-color-background-success-surface, #ecfdf5);
  border: 1px solid var(--alias-color-border-success, #5ee9b5);
}

.qmt-confirm-target--warning {
  background-color: var(--alias-color-background-warning-surface, #fffbeb);
  border: 1px solid var(--alias-color-border-warning, #ffd230);
}

.qmt-confirm-target--info {
  background-color: var(--alias-color-background-info-surface, #f0f9ff);
  border: 1px solid var(--alias-color-border-info, #74d4ff);
}

.qmt-confirm-target--primary {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand, #83bff6);
}

.qmt-confirm-target-type {
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--alias-color-text-secondary, #404040);
  background: transparent;
}

.qmt-confirm-target-name {
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--alias-color-text-tertiary, #737373);
  word-break: break-word;
  background: transparent;
}

/* Right-side status transition pills (10178:13439 / 10178:13486) */
.qmt-confirm-transition {
  display: inline-flex;
  align-items: center;
  gap: var(--alias-spacing-sm, 6px);
  flex-shrink: 0;
  background: transparent;
}

.qmt-confirm-arrow {
  color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

/* Footer */
.qmt-confirm-footer {
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  box-sizing: border-box;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--alias-spacing-lg, 12px);
}

.qmt-confirm-footer :deep(.qmt-btn) {
  min-width: 96px;
}

/* Transitions */
.qmt-confirm-fade-enter-active,
.qmt-confirm-fade-leave-active {
  transition: opacity 0.18s ease;
}

.qmt-confirm-fade-enter-active .qmt-confirm-card,
.qmt-confirm-fade-leave-active .qmt-confirm-card {
  transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.qmt-confirm-fade-enter-from,
.qmt-confirm-fade-leave-to {
  opacity: 0;
}

.qmt-confirm-fade-enter-from .qmt-confirm-card,
.qmt-confirm-fade-leave-to .qmt-confirm-card {
  transform: translateY(8px) scale(0.97);
}
</style>
