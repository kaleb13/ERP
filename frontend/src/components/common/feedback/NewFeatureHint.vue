<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useGuidedTour } from '../../../composables/useGuidedTour';

/**
 * Reusable "New feature" discovery hint:
 * - Renders a subtle blinking red dot inside a `position: relative` trigger element.
 * - Periodically shows a teleported floating "New feature" callout pointing to `target`,
 *   and reveals immediately on hover.
 * - Persists dismissal in localStorage via `useGuidedTour` (`featureId`).
 */
const props = withDefaults(
  defineProps<{
    featureId: string;
    target: HTMLElement | null;
    active?: boolean;
    suppressed?: boolean;
    label?: string;
    ariaLabel?: string;
    initialDelayMs?: number;
    showDurationMs?: number;
    intervalMs?: number;
  }>(),
  {
    active: true,
    suppressed: false,
    label: 'New feature',
    ariaLabel: 'New feature',
    initialDelayMs: 360,
    showDurationMs: 4200,
    intervalMs: 12000
  }
);

const emit = defineEmits<{
  (e: 'click'): void;
}>();

const { isSkippedHintActive, markSkippedHintSeen } = useGuidedTour();

const isHintActive = computed(
  () => props.active && isSkippedHintActive(props.featureId)
);

const isCalloutVisible = ref(false);
const isHovered = ref(false);
const calloutPos = ref({ top: 56, left: 12, arrowLeft: 19 });

let showTimer: ReturnType<typeof setTimeout> | null = null;
let hideTimer: ReturnType<typeof setTimeout> | null = null;
let repositionTimer: ReturnType<typeof setTimeout> | null = null;
let hoverLeaveTimer: ReturnType<typeof setTimeout> | null = null;

const clearTimers = () => {
  if (showTimer) {
    clearTimeout(showTimer);
    showTimer = null;
  }
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
  if (repositionTimer) {
    clearTimeout(repositionTimer);
    repositionTimer = null;
  }
};

const clearHoverLeaveTimer = () => {
  if (hoverLeaveTimer) {
    clearTimeout(hoverLeaveTimer);
    hoverLeaveTimer = null;
  }
};

const updatePosition = () => {
  const el = props.target;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;
  const left = Math.max(8, Math.round(rect.left - 2));
  const top = Math.round(rect.bottom + 9);
  const arrowLeft = Math.max(12, Math.round(rect.left + rect.width / 2 - left));
  calloutPos.value = { top, left, arrowLeft };
};

const scheduleCycle = (delay = props.initialDelayMs) => {
  clearTimers();
  if (!isHintActive.value) {
    isCalloutVisible.value = false;
    return;
  }
  showTimer = setTimeout(() => {
    if (!isHintActive.value) return;
    if (props.suppressed) {
      scheduleCycle(3000);
      return;
    }
    updatePosition();
    isCalloutVisible.value = true;
    hideTimer = setTimeout(() => {
      if (!isHovered.value) {
        isCalloutVisible.value = false;
        scheduleCycle(props.intervalMs);
      }
    }, props.showDurationMs);
  }, delay);
};

const handleMouseEnter = () => {
  if (!isHintActive.value || props.suppressed) return;
  clearHoverLeaveTimer();
  isHovered.value = true;
  clearTimers();
  updatePosition();
  isCalloutVisible.value = true;
};

const handleMouseLeave = () => {
  clearHoverLeaveTimer();
  hoverLeaveTimer = setTimeout(() => {
    isHovered.value = false;
    if (!isHintActive.value) {
      isCalloutVisible.value = false;
      return;
    }
    isCalloutVisible.value = false;
    scheduleCycle(props.intervalMs);
  }, 160);
};

const dismiss = () => {
  clearTimers();
  clearHoverLeaveTimer();
  isHovered.value = false;
  isCalloutVisible.value = false;
  if (isSkippedHintActive(props.featureId)) {
    markSkippedHintSeen(props.featureId);
  }
};

const reposition = (delayedMs?: number) => {
  if (!isHintActive.value) return;
  nextTick(() => {
    updatePosition();
    if (delayedMs && delayedMs > 0) {
      if (repositionTimer) clearTimeout(repositionTimer);
      repositionTimer = setTimeout(() => {
        updatePosition();
      }, delayedMs);
    }
  });
};

const handleCalloutClick = () => {
  dismiss();
  emit('click');
};

watch(
  isHintActive,
  (active) => {
    if (active) {
      nextTick(() => {
        updatePosition();
        scheduleCycle(props.initialDelayMs);
      });
    } else {
      clearTimers();
      clearHoverLeaveTimer();
      isHovered.value = false;
      isCalloutVisible.value = false;
    }
  },
  { immediate: true }
);

watch(
  () => props.suppressed,
  (suppressed) => {
    if (suppressed && isCalloutVisible.value) {
      isCalloutVisible.value = false;
    }
  }
);

watch(
  () => props.target,
  (nextEl, prevEl) => {
    if (prevEl) {
      prevEl.removeEventListener('mouseenter', handleMouseEnter);
      prevEl.removeEventListener('mouseleave', handleMouseLeave);
    }
    if (nextEl) {
      nextEl.addEventListener('mouseenter', handleMouseEnter);
      nextEl.addEventListener('mouseleave', handleMouseLeave);
      if (isHintActive.value) {
        nextTick(() => updatePosition());
      }
    }
  },
  { immediate: true }
);

const handleWindowResize = () => {
  if (isHintActive.value) {
    updatePosition();
  }
};

onMounted(() => {
  window.addEventListener('resize', handleWindowResize);
  if (isHintActive.value) {
    nextTick(() => updatePosition());
  }
});

onUnmounted(() => {
  window.removeEventListener('resize', handleWindowResize);
  if (props.target) {
    props.target.removeEventListener('mouseenter', handleMouseEnter);
    props.target.removeEventListener('mouseleave', handleMouseLeave);
  }
  clearTimers();
  clearHoverLeaveTimer();
});

defineExpose({
  dismiss,
  reposition,
  isHintActive
});
</script>

<template>
  <span v-if="isHintActive" class="new-feature-dot" aria-hidden="true" />

  <Teleport to="body">
    <Transition name="new-feature-callout-fade">
      <button
        v-if="isHintActive && isCalloutVisible"
        type="button"
        class="new-feature-callout"
        :style="{
          top: `${calloutPos.top}px`,
          left: `${calloutPos.left}px`,
          '--callout-arrow-left': `${calloutPos.arrowLeft}px`
        }"
        :aria-label="ariaLabel"
        @mouseenter="handleMouseEnter"
        @mouseleave="handleMouseLeave"
        @click.stop="handleCalloutClick"
      >
        <span class="new-feature-callout-arrow" aria-hidden="true" />
        <span class="new-feature-callout-dot" aria-hidden="true" />
        <span class="new-feature-callout-label">{{ label }}</span>
      </button>
    </Transition>
  </Teleport>
</template>

<style scoped>
.new-feature-dot {
  position: absolute;
  top: -3px;
  right: -3px;
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  background-color: var(--alias-color-icon-error, #e7000b);
  box-shadow: 0 0 0 2px var(--alias-color-background-primary, #fafafa);
  pointer-events: none;
  z-index: 4;
  animation: newFeatureDotBlink 3.2s ease-in-out infinite;
}

.new-feature-dot::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  background-color: var(--alias-color-icon-error, #e7000b);
  opacity: 0;
  animation: newFeatureDotPing 3.2s cubic-bezier(0, 0, 0.2, 1) infinite;
}

@keyframes newFeatureDotBlink {
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  10% {
    opacity: 0.35;
    transform: scale(0.86);
  }
  20% {
    opacity: 1;
    transform: scale(1.08);
  }
  30% {
    opacity: 0.4;
    transform: scale(0.9);
  }
  40%, 92% {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes newFeatureDotPing {
  0% {
    transform: scale(1);
    opacity: 0.65;
  }
  36% {
    transform: scale(2.4);
    opacity: 0;
  }
  100% {
    transform: scale(2.4);
    opacity: 0;
  }
}

.new-feature-callout {
  position: fixed;
  z-index: 1200;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: var(--alias-radius-lg, 8px);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  box-shadow:
    0 8px 20px -4px var(--qmt-color-shadow-subtle, rgba(10, 13, 18, 0.12)),
    0 2px 6px -2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.06));
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 600;
  line-height: 16px;
  letter-spacing: 0;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;
}

.new-feature-callout:hover {
  border-color: var(--alias-color-border-brand-primary, #0b529c);
  box-shadow:
    0 10px 24px -4px var(--qmt-color-shadow-subtle, rgba(10, 13, 18, 0.16)),
    0 2px 6px -2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.08));
}

.new-feature-callout:focus-visible {
  outline: 2px solid var(--alias-color-border-brand-primary, #0b529c);
  outline-offset: 2px;
}

.new-feature-callout-arrow {
  position: absolute;
  top: -5px;
  left: var(--callout-arrow-left, 19px);
  width: 8px;
  height: 8px;
  transform: translateX(-50%) rotate(45deg);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-top: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-left: 1px solid var(--alias-color-border-primary, #d4d4d4);
  pointer-events: none;
  transition: border-color 0.15s ease;
}

.new-feature-callout:hover .new-feature-callout-arrow {
  border-top-color: var(--alias-color-border-brand-primary, #0b529c);
  border-left-color: var(--alias-color-border-brand-primary, #0b529c);
}

.new-feature-callout-dot {
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  background-color: var(--alias-color-icon-error, #e7000b);
  flex-shrink: 0;
}

.new-feature-callout-label {
  background: transparent;
  color: var(--alias-color-text-secondary, #404040);
}

.new-feature-callout-fade-enter-active,
.new-feature-callout-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.new-feature-callout-fade-enter-from,
.new-feature-callout-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.96);
}

@media (prefers-reduced-motion: reduce) {
  .new-feature-dot,
  .new-feature-dot::after {
    animation: none;
  }
}
</style>
