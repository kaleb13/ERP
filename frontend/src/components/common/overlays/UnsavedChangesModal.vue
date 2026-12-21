<!--
  Authoritative QMT Unsaved Changes 3-Option Confirmation Modal
  ============================================================
  Triggered automatically via `router.beforeEach` whenever a user navigates away
  from an unsaved Create/Edit form:
  1. Discard      — drops unsaved inputs & navigates away (`error`)
  2. Park & Leave — saves draft snapshot to localStorage & surfaces a resume banner above the directory table (`secondary-gray`)
  3. Save         — invokes the form's Save handler; leaves on success or keeps user on form if validation fails (`primary`)
-->
<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue';
import { AlertTriangle, Bookmark, Check, Trash2, X } from 'lucide-vue-next';
import BaseButton from '../ui/BaseButton.vue';
import BaseBadge from '../ui/BaseBadge.vue';
import {
  cancelUnsavedModal,
  confirmDiscardAndLeave,
  confirmParkAndLeave,
  confirmSaveAndLeave,
  unsavedModalState
} from '../../../composables/useUnsavedFormGuard';

const onKeydown = (e: KeyboardEvent) => {
  if (!unsavedModalState.show) return;
  if (e.key === 'Escape' && !unsavedModalState.isSaving) {
    e.preventDefault();
    cancelUnsavedModal();
  }
};

watch(
  () => unsavedModalState.show,
  (visible) => {
    if (visible) {
      document.addEventListener('keydown', onKeydown);
    } else {
      document.removeEventListener('keydown', onKeydown);
    }
  }
);

onMounted(() => {
  if (unsavedModalState.show) {
    document.addEventListener('keydown', onKeydown);
  }
});

onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <Teleport to="body">
    <Transition name="qmt-modal-fade">
      <div
        v-if="unsavedModalState.show"
        class="unsaved-modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="unsaved-modal-title"
        @click.self="!unsavedModalState.isSaving && cancelUnsavedModal()"
      >
        <div class="unsaved-modal-card">
          <div class="unsaved-modal-body">
            <button
              type="button"
              class="unsaved-modal-close"
              aria-label="Stay on page"
              :disabled="unsavedModalState.isSaving"
              @click="cancelUnsavedModal"
            >
              <X :size="16" />
            </button>

            <div class="unsaved-modal-header">
              <div class="unsaved-modal-icon">
                <AlertTriangle :size="20" />
              </div>
              <div class="unsaved-modal-heading">
                <h3 id="unsaved-modal-title" class="unsaved-modal-title">
                  Save or park your unsaved work?
                </h3>
                <p class="unsaved-modal-desc">
                  You have unsaved changes in this {{ unsavedModalState.entityType.toLowerCase() }}. Park this process to continue later from the table, save it now, or discard it.
                </p>
              </div>
            </div>

            <div class="unsaved-summary-card">
              <div class="unsaved-summary-meta">
                <span class="unsaved-summary-type">{{ unsavedModalState.entityType }}</span>
                <span class="unsaved-summary-name">{{ unsavedModalState.title }}</span>
              </div>
              <BaseBadge color="warning" size="sm" :dot="true">
                {{ unsavedModalState.filledCount }} {{ unsavedModalState.filledCount === 1 ? 'field' : 'fields' }} edited
              </BaseBadge>
            </div>
          </div>

          <div class="unsaved-modal-footer">
            <BaseButton
              variant="error"
              size="sm"
              :disabled="unsavedModalState.isSaving"
              @click="confirmDiscardAndLeave"
            >
              <template #icon-left>
                <Trash2 :size="14" />
              </template>
              Discard
            </BaseButton>

            <div class="unsaved-footer-right">
              <BaseButton
                variant="secondary-gray"
                size="sm"
                :disabled="unsavedModalState.isSaving"
                @click="confirmParkAndLeave"
              >
                <template #icon-left>
                  <Bookmark :size="14" />
                </template>
                Park &amp; Leave
              </BaseButton>

              <BaseButton
                variant="primary"
                size="sm"
                :loading="unsavedModalState.isSaving"
                @click="confirmSaveAndLeave"
              >
                <template #icon-left>
                  <Check :size="14" />
                </template>
                Save
              </BaseButton>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.unsaved-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 10050;
  background-color: rgba(10, 13, 18, 0.42);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.unsaved-modal-card {
  position: relative;
  width: 100%;
  max-width: 480px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  box-shadow:
    0 20px 25px -5px rgba(10, 13, 18, 0.1),
    0 8px 10px -6px rgba(10, 13, 18, 0.06);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-family: var(--qmt-font-family-sans);
}

.unsaved-modal-body {
  position: relative;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.unsaved-modal-close {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.unsaved-modal-close:hover:not(:disabled) {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.unsaved-modal-header {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding-right: 28px;
}

.unsaved-modal-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background-color: var(--alias-color-background-warning-surface, #fffbeb);
  color: var(--alias-color-icon-warning, #e17100);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.unsaved-modal-heading {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.unsaved-modal-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  line-height: var(--qmt-line-height-lg, 24px);
  color: var(--alias-color-text-secondary, #404040);
}

.unsaved-modal-desc {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--alias-color-text-tertiary, #737373);
}

.unsaved-summary-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
}

.unsaved-summary-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.unsaved-summary-type {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
}

.unsaved-summary-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.unsaved-modal-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--alias-spacing-lg, 12px);
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  flex-shrink: 0;
}

.unsaved-footer-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.qmt-modal-fade-enter-active,
.qmt-modal-fade-leave-active {
  transition: opacity 0.16s ease;
}

.qmt-modal-fade-enter-from,
.qmt-modal-fade-leave-to {
  opacity: 0;
}
</style>
