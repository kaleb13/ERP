<!--
  Authoritative QMT Inline Status / State Transition Menu Popover
  ================================================================
  Anchored directly to the clicked `<BaseBadge clickable>` element (no centered backdrop).
  - Options that require no extra input apply immediately on click.
  - Options with `requiresReason: true` reveal a compact required `<FormTextarea>`
    inline inside this anchored menu before applying.
-->
<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { Check, ExternalLink, MessageSquareText } from 'lucide-vue-next';
import type { BadgeColor } from '../ui/BaseBadge.vue';
import BaseButton, { type ButtonVariant } from '../ui/BaseButton.vue';
import FormTextarea from '../forms/FormTextarea.vue';
import {
  applySelectedTransition,
  closeStatusTransitionModal,
  selectTransitionOption,
  statusTransitionModalState
} from '../../../composables/useStatusTransitionModal';

const menuRef = ref<HTMLElement | null>(null);
const menuCoords = ref<{ top: number; left: number }>({ top: 80, left: 80 });

const selectedOption = computed(() =>
  statusTransitionModalState.options.find(
    (o) => o.value === statusTransitionModalState.selectedValue
  ) || null
);

const confirmButtonVariant = computed<ButtonVariant>(() => {
  const opt = selectedOption.value;
  if (!opt) return 'primary';
  if (opt.color === 'error') return 'error';
  if (opt.color === 'warning') return 'warning';
  return 'primary';
});

const getDotColorVar = (color: BadgeColor): string => {
  switch (color) {
    case 'success':
      return 'var(--qmt-badge-success-icon, #009966)';
    case 'error':
      return 'var(--qmt-badge-error-icon, #e7000b)';
    case 'warning':
      return 'var(--qmt-badge-warning-icon, #e17100)';
    case 'indigo':
      return 'var(--qmt-badge-indigo-icon, #4f46e5)';
    case 'blue':
      return 'var(--qmt-badge-blue-icon, #0084d1)';
    case 'purple':
      return 'var(--qmt-badge-purple-icon, #8200db)';
    case 'primary':
    case 'brand':
      return 'var(--qmt-badge-brand-icon, #0b529c)';
    default:
      return 'var(--qmt-badge-gray-icon, #737373)';
  }
};

const updatePosition = () => {
  const anchor = statusTransitionModalState.anchorRect;
  const el = menuRef.value;
  const estWidth = selectedOption.value?.requiresReason ? 268 : 212;
  const elRect = el?.getBoundingClientRect();
  const menuW = elRect?.width || estWidth;
  const menuH = elRect?.height || 220;
  const margin = 12;

  if (!anchor) {
    menuCoords.value = {
      top: Math.max(margin, Math.round((window.innerHeight - menuH) / 2)),
      left: Math.max(margin, Math.round((window.innerWidth - menuW) / 2))
    };
    return;
  }

  let top = anchor.bottom + 6;
  if (top + menuH > window.innerHeight - margin && anchor.top - menuH - 6 >= margin) {
    top = anchor.top - menuH - 6;
  } else if (top + menuH > window.innerHeight - margin) {
    top = Math.max(margin, window.innerHeight - menuH - margin);
  }

  let left = anchor.left;
  if (left + menuW > window.innerWidth - margin) {
    left = Math.max(margin, anchor.right - menuW);
  }
  if (left + menuW > window.innerWidth - margin) {
    left = Math.max(margin, window.innerWidth - menuW - margin);
  }
  if (left < margin) left = margin;

  menuCoords.value = {
    top: Math.round(top),
    left: Math.round(left)
  };
};

const onDocumentMousedown = (e: MouseEvent) => {
  if (!statusTransitionModalState.show || statusTransitionModalState.isSubmitting) return;
  const target = e.target as Node | null;
  if (menuRef.value && target && menuRef.value.contains(target)) return;
  closeStatusTransitionModal();
};

const onKeydown = (e: KeyboardEvent) => {
  if (!statusTransitionModalState.show) return;
  if (e.key === 'Escape' && !statusTransitionModalState.isSubmitting) {
    e.preventDefault();
    closeStatusTransitionModal();
  }
};

watch(
  () => statusTransitionModalState.selectedValue,
  async (val) => {
    await nextTick();
    updatePosition();
    if (!val) return;
    const ta = menuRef.value?.querySelector<HTMLTextAreaElement>('textarea');
    ta?.focus();
  }
);

watch(
  () => statusTransitionModalState.show,
  async (visible) => {
    if (visible) {
      updatePosition();
      document.addEventListener('keydown', onKeydown);
      document.addEventListener('mousedown', onDocumentMousedown, true);
      window.addEventListener('resize', updatePosition);
      window.addEventListener('scroll', closeStatusTransitionModal, true);
      await nextTick();
      updatePosition();
    } else {
      document.removeEventListener('keydown', onKeydown);
      document.removeEventListener('mousedown', onDocumentMousedown, true);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', closeStatusTransitionModal, true);
    }
  }
);

onMounted(() => {
  if (statusTransitionModalState.show) {
    updatePosition();
    document.addEventListener('keydown', onKeydown);
    document.addEventListener('mousedown', onDocumentMousedown, true);
  }
});

onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown);
  document.removeEventListener('mousedown', onDocumentMousedown, true);
  window.removeEventListener('resize', updatePosition);
  window.removeEventListener('scroll', closeStatusTransitionModal, true);
});
</script>

<template>
  <Teleport to="body">
    <Transition name="qmt-status-menu-pop">
      <div
        v-if="statusTransitionModalState.show"
        ref="menuRef"
        class="status-menu-popover"
        :class="{ 'has-reason': Boolean(selectedOption?.requiresReason) }"
        :style="{
          top: `${menuCoords.top}px`,
          left: `${menuCoords.left}px`
        }"
        role="menu"
        :aria-label="`Change ${statusTransitionModalState.kind === 'state' ? 'State' : 'Status'}`"
      >
        <div class="status-menu-section-label">
          <template v-if="statusTransitionModalState.reasonOnly">Move to {{ selectedOption?.label }}</template>
          <template v-else>Change {{ statusTransitionModalState.kind === 'state' ? 'State' : 'Status' }}</template>
        </div>

        <div v-if="!statusTransitionModalState.reasonOnly" class="status-menu-list" role="radiogroup">
          <button
            v-for="opt in statusTransitionModalState.options"
            :key="opt.value"
            type="button"
            class="status-menu-item"
            :class="{
              'is-current': opt.value === statusTransitionModalState.currentValue,
              'is-selected': opt.value === statusTransitionModalState.selectedValue
            }"
            :disabled="
              opt.disabled ||
              opt.value === statusTransitionModalState.currentValue ||
              statusTransitionModalState.isSubmitting
            "
            @click="selectTransitionOption(opt)"
          >
            <span
              class="status-menu-dot"
              :style="{ backgroundColor: getDotColorVar(opt.color) }"
              aria-hidden="true"
            />
            <span class="status-menu-label">{{ opt.label }}</span>
            <Check
              v-if="
                opt.value === statusTransitionModalState.currentValue ||
                opt.value === statusTransitionModalState.selectedValue
              "
              :size="13"
              class="status-menu-check"
              aria-hidden="true"
            />
            <ExternalLink
              v-else-if="opt.openPage"
              :size="12"
              class="status-menu-note-hint"
              aria-hidden="true"
            />
            <MessageSquareText
              v-else-if="opt.requiresReason"
              :size="12"
              class="status-menu-note-hint"
              aria-hidden="true"
            />
          </button>
        </div>

        <!-- Conditional Reason / Description Box (only revealed when selected option requires description) -->
        <div v-if="selectedOption?.requiresReason" class="status-menu-reason-wrap">
          <FormTextarea
            v-model="statusTransitionModalState.reason"
            :label="selectedOption.reasonLabel || 'Description'"
            :required="true"
            :rows="2"
            :error="statusTransitionModalState.reasonError"
            @update:modelValue="statusTransitionModalState.reasonError = ''"
          />
          <div class="status-menu-footer">
            <BaseButton
              variant="secondary-gray"
              size="md"
              :disabled="statusTransitionModalState.isSubmitting"
              @click="closeStatusTransitionModal"
            >
              Cancel
            </BaseButton>
            <BaseButton
              :variant="confirmButtonVariant"
              size="md"
              :loading="statusTransitionModalState.isSubmitting"
              @click="applySelectedTransition()"
            >
              Save
            </BaseButton>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.status-menu-popover {
  position: fixed;
  z-index: 10040;
  width: 212px;
  max-height: calc(100vh - 24px);
  overflow-y: auto;
  background-color: var(--qmt-dropdown-panel-bg, var(--alias-color-background-surface-elevated, #ffffff));
  border: 1px solid var(--qmt-dropdown-panel-border, var(--alias-color-border-subtle, #e5e5e5));
  border-radius: 12px;
  padding: 6px;
  box-shadow:
    0 12px 24px -4px var(--qmt-color-shadow-medium, rgba(10, 13, 18, 0.14)),
    0 4px 8px -2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.06));
  display: flex;
  flex-direction: column;
  gap: 2px;
  box-sizing: border-box;
  font-family: var(--qmt-font-family-sans);
}

.status-menu-popover.has-reason {
  width: 268px;
}

.status-menu-section-label {
  padding: 4px 8px 5px;
  font-size: 11px;
  font-weight: 600;
  line-height: 14px;
  letter-spacing: 0.02em;
  color: var(--alias-color-text-tertiary, #737373);
  user-select: none;
}

.status-menu-list {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.status-menu-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--alias-color-text-secondary, #404040);
  font-family: inherit;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: 18px;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.12s ease, color 0.12s ease;
  box-sizing: border-box;
}

.status-menu-item:hover:not(:disabled),
.status-menu-item:focus-visible:not(:disabled) {
  background-color: var(--qmt-dropdown-item-bg-hover, var(--alias-color-background-hover, #f5f5f5));
  outline: none;
}

.status-menu-item.is-selected {
  background-color: var(--qmt-color-brand-subtle, #f1f7fe);
}

.status-menu-item.is-current {
  cursor: default;
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.status-menu-item.is-current .status-menu-label {
  font-weight: 600;
}

.status-menu-dot {
  width: 7px;
  height: 7px;
  border-radius: 9999px;
  flex-shrink: 0;
}

.status-menu-label {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.status-menu-check {
  color: var(--alias-color-icon-brand, #0b529c);
  flex-shrink: 0;
}

.status-menu-note-hint {
  color: var(--alias-color-icon-tertiary, #737373);
  opacity: 0.7;
  flex-shrink: 0;
}

.status-menu-reason-wrap {
  margin-top: 4px;
  padding: 8px 6px 4px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.status-menu-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.qmt-status-menu-pop-enter-active,
.qmt-status-menu-pop-leave-active {
  transition: opacity 0.12s ease, transform 0.14s cubic-bezier(0.16, 1, 0.3, 1);
}

.qmt-status-menu-pop-enter-from,
.qmt-status-menu-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
}
</style>
