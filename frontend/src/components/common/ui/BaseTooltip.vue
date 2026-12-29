<!--
  Authoritative QMT BaseTooltip Component (Figma 3345:33314 / 3345:33475)
  =======================================================================
  WHEN TO USE (SCENARIOS & PLACES):
  - Contextual hover / keyboard-focus hints on interactive icons, utility buttons,
    truncated labels, table column help buttons, and dropdown option metadata.
  - Supports Dark theme (default `#171717` / `#f5f5f5`) and Light theme (`#ffffff` / `#404040`,
    borderless unified drop-shadow) matching Figma `Tooltip` (`3345:33314`) and `HelpIcon` (`3345:33475`).
  - Arrow variants: `placement` (`top` | `bottom` | `left` | `right`) x `arrowAlign` (`center` | `start` | `end`)
    plus `arrow="false"` (None).
  - Supporting-text mode: pass `supporting-text` for stacked SemiBold title + Regular description
    (`320px` dark / `328px` light, `12px` padding, `8px` gap).
  - Optional action button (`show-button` + `button-label` + `@action`): renders a full-width
    secondary button (`Learn More` + trailing `ExternalLink` icon) inside supporting-text tooltips
    and enables hover persistence so users can click it cleanly.

  WHEN NOT TO USE:
  - DO NOT use for primary form field descriptions or instructions (use `helper-text` / `hint` on inputs).
  - DO NOT hide critical validation rules or required field indicators solely inside tooltips.
  - DO NOT put forms or complex menus inside tooltips (use popover or modal instead).
-->
<script setup lang="ts">
import { computed, ref, nextTick, onBeforeUnmount, watch } from 'vue';
import { ExternalLink } from 'lucide-vue-next';
import BaseButton from './BaseButton.vue';

export type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right';
export type TooltipArrowAlign = 'center' | 'start' | 'end';

interface Props {
  /** Simple tooltip label, or bold title when supportingText is provided */
  text?: string;
  /** Optional secondary supporting description (switches to wide card layout) */
  supportingText?: string;
  /** Color theme: dark (default) or light */
  theme?: 'dark' | 'light';
  /** Bubble placement relative to trigger */
  placement?: TooltipPlacement;
  /** Whether to show the 16x6 pointer arrow */
  arrow?: boolean;
  /** Arrow alignment along the bubble edge (center | start | end) */
  arrowAlign?: TooltipArrowAlign;
  /** Render the optional trailing button inside supporting-text tooltips (Figma 4548:333 / 4548:363) */
  showButton?: boolean;
  /** Label for the optional button */
  buttonLabel?: string;
  /** Delay in milliseconds before opening */
  delay?: number;
  /** Allow clicking the trigger to open and pin the tooltip until clicked again or outside */
  clickToOpen?: boolean;
  /** Whether tooltip is disabled */
  disabled?: boolean;
  /** Render trigger wrapper as full-width block flex (e.g. listbox options) */
  block?: boolean;
  /** Holds the tooltip open from code, for moments without hover such as dragging */
  open?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  text: undefined,
  supportingText: undefined,
  theme: 'dark',
  placement: 'top',
  arrow: true,
  arrowAlign: 'center',
  showButton: false,
  buttonLabel: 'Learn More',
  delay: 100,
  clickToOpen: false,
  disabled: false,
  block: false,
  open: false
});

const emit = defineEmits<{
  (e: 'action'): void;
}>();

const triggerRef = ref<HTMLElement | null>(null);
const bubbleRef = ref<HTMLElement | null>(null);
const isVisible = ref(false);
const isPinnedByClick = ref(false);
const resolvedPlacement = ref<TooltipPlacement>(props.placement);
const bubbleStyle = ref<Record<string, string>>({});
const arrowStyle = ref<Record<string, string>>({});

let showTimer: ReturnType<typeof setTimeout> | null = null;
let hideTimer: ReturnType<typeof setTimeout> | null = null;
let listenersAttached = false;

const hasSupportingLayout = computed(() => Boolean(props.supportingText || props.showButton));
const isInteractive = computed(() => props.showButton || isPinnedByClick.value);

const clearTimers = () => {
  if (showTimer) {
    clearTimeout(showTimer);
    showTimer = null;
  }
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
};

const handleScrollOrResize = () => {
  if (isVisible.value) hideImmediate();
};

const handleKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && isVisible.value) {
    hideImmediate();
  }
};

const handleDocumentPointerDown = (event: MouseEvent) => {
  if (!isPinnedByClick.value) return;
  const target = event.target as Node | null;
  if (!target) return;
  if (triggerRef.value?.contains(target) || bubbleRef.value?.contains(target)) return;
  hideImmediate();
};

const attachListeners = () => {
  if (listenersAttached || typeof window === 'undefined') return;
  window.addEventListener('scroll', handleScrollOrResize, true);
  window.addEventListener('resize', handleScrollOrResize);
  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('mousedown', handleDocumentPointerDown, true);
  listenersAttached = true;
};

const detachListeners = () => {
  if (!listenersAttached || typeof window === 'undefined') return;
  window.removeEventListener('scroll', handleScrollOrResize, true);
  window.removeEventListener('resize', handleScrollOrResize);
  window.removeEventListener('keydown', handleKeyDown);
  window.removeEventListener('mousedown', handleDocumentPointerDown, true);
  listenersAttached = false;
};

const updatePosition = () => {
  if (!triggerRef.value || !bubbleRef.value || typeof window === 'undefined') return;

  const triggerRect = triggerRef.value.getBoundingClientRect();
  const bubbleRect = bubbleRef.value.getBoundingClientRect();
  const arrowDepth = props.arrow ? 6 : 0;
  const gap = arrowDepth + 4;
  const pad = 12;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const targetCenterX = triggerRect.left + triggerRect.width / 2;
  const targetCenterY = triggerRect.top + triggerRect.height / 2;

  let activePlacement: TooltipPlacement = props.placement;
  if (activePlacement === 'top' && triggerRect.top - bubbleRect.height - gap < pad) {
    if (vh - triggerRect.bottom - gap >= bubbleRect.height + pad) {
      activePlacement = 'bottom';
    }
  } else if (activePlacement === 'bottom' && triggerRect.bottom + bubbleRect.height + gap > vh - pad) {
    if (triggerRect.top - gap >= bubbleRect.height + pad) {
      activePlacement = 'top';
    }
  } else if (activePlacement === 'right' && triggerRect.right + bubbleRect.width + gap > vw - pad) {
    if (triggerRect.left - gap >= bubbleRect.width + pad) {
      activePlacement = 'left';
    }
  } else if (activePlacement === 'left' && triggerRect.left - bubbleRect.width - gap < pad) {
    if (vw - triggerRect.right - gap >= bubbleRect.width + pad) {
      activePlacement = 'right';
    }
  }
  resolvedPlacement.value = activePlacement;

  let top = 0;
  let left = 0;

  if (activePlacement === 'top' || activePlacement === 'bottom') {
    top = activePlacement === 'top'
      ? triggerRect.top - bubbleRect.height - gap
      : triggerRect.bottom + gap;

    if (props.arrowAlign === 'start') {
      left = targetCenterX - 20;
    } else if (props.arrowAlign === 'end') {
      left = targetCenterX - (bubbleRect.width - 20);
    } else {
      left = targetCenterX - bubbleRect.width / 2;
    }
  } else {
    left = activePlacement === 'left'
      ? triggerRect.left - bubbleRect.width - gap
      : triggerRect.right + gap;

    if (props.arrowAlign === 'start') {
      top = targetCenterY - 18;
    } else if (props.arrowAlign === 'end') {
      top = targetCenterY - (bubbleRect.height - 18);
    } else {
      top = targetCenterY - bubbleRect.height / 2;
    }
  }

  const clampedLeft = Math.max(pad, Math.min(vw - bubbleRect.width - pad, left));
  const clampedTop = Math.max(pad, Math.min(vh - bubbleRect.height - pad, top));

  bubbleStyle.value = {
    position: 'fixed',
    top: `${Math.round(clampedTop)}px`,
    left: `${Math.round(clampedLeft)}px`,
    zIndex: '100010'
  };

  if (activePlacement === 'top' || activePlacement === 'bottom') {
    const arrowX = Math.max(18, Math.min(bubbleRect.width - 18, targetCenterX - clampedLeft));
    arrowStyle.value = { left: `${Math.round(arrowX)}px`, transform: 'translateX(-50%)' };
  } else {
    const arrowY = Math.max(16, Math.min(bubbleRect.height - 16, targetCenterY - clampedTop));
    arrowStyle.value = { top: `${Math.round(arrowY)}px`, transform: 'translateY(-50%)' };
  }
};

const showTooltip = () => {
  if (props.disabled) return;
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
  if (isVisible.value) {
    nextTick(() => updatePosition());
    return;
  }
  if (showTimer) clearTimeout(showTimer);
  showTimer = setTimeout(() => {
    resolvedPlacement.value = props.placement;
    isVisible.value = true;
    attachListeners();
    nextTick(() => updatePosition());
  }, props.delay);
};

const hideImmediate = () => {
  clearTimers();
  isPinnedByClick.value = false;
  isVisible.value = false;
  detachListeners();
};

const scheduleHide = () => {
  if (isPinnedByClick.value) return;
  if (showTimer) {
    clearTimeout(showTimer);
    showTimer = null;
  }
  if (isInteractive.value) {
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      hideImmediate();
    }, 80);
    return;
  }
  hideImmediate();
};

const handleTriggerClick = () => {
  if (!props.clickToOpen || props.disabled) return;
  if (isPinnedByClick.value && isVisible.value) {
    hideImmediate();
    return;
  }
  clearTimers();
  isPinnedByClick.value = true;
  resolvedPlacement.value = props.placement;
  isVisible.value = true;
  attachListeners();
  nextTick(() => updatePosition());
};

const cancelHide = () => {
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
};

const handleActionClick = () => {
  emit('action');
  hideImmediate();
};

watch(
  () => props.open,
  (open) => {
    if (!open) return hideImmediate();
    clearTimers();
    resolvedPlacement.value = props.placement;
    isVisible.value = true;
    attachListeners();
    nextTick(() => updatePosition());
  }
);

onBeforeUnmount(() => {
  clearTimers();
  detachListeners();
});
</script>

<template>
  <div
    ref="triggerRef"
    :class="['qmt-tooltip-target-wrapper', { 'is-block': block }]"
    @click.capture="handleTriggerClick"
    @mouseenter="showTooltip"
    @mouseleave="scheduleHide"
    @focusin="showTooltip"
    @focusout="scheduleHide"
  >
    <slot />

    <Teleport to="body">
      <Transition name="qmt-tooltip-fade">
        <div
          v-if="isVisible && !disabled && (text || supportingText || $slots.content)"
          ref="bubbleRef"
          :class="[
            'qmt-tooltip-bubble',
            `qmt-tooltip-bubble--${theme}`,
            `qmt-tooltip-bubble--${resolvedPlacement}`,
            {
              'qmt-tooltip-bubble--supporting': hasSupportingLayout,
              'qmt-tooltip-bubble--has-arrow': arrow,
              'is-interactive': isInteractive
            }
          ]"
          :style="bubbleStyle"
          role="tooltip"
          @mouseenter="cancelHide"
          @mouseleave="scheduleHide"
        >
          <div class="qmt-tooltip-surface">
            <div class="qmt-tooltip-content">
              <slot name="content">
                <p
                  v-if="text"
                  :class="hasSupportingLayout ? 'qmt-tooltip-title' : 'qmt-tooltip-text'"
                >
                  {{ text }}
                </p>
                <p v-if="supportingText" class="qmt-tooltip-supporting">
                  {{ supportingText }}
                </p>
              </slot>
            </div>

            <BaseButton
              v-if="showButton"
              variant="secondary-gray"
              size="md"
              class="qmt-tooltip-action"
              @click="handleActionClick"
            >
              <span>{{ buttonLabel }}</span>
              <ExternalLink :size="16" aria-hidden="true" />
            </BaseButton>
          </div>

          <!-- Figma 16x6 pointer arrow (unified drop-shadow with bubble) -->
          <svg
            v-if="arrow && (resolvedPlacement === 'top' || resolvedPlacement === 'bottom')"
            class="qmt-tooltip-arrow"
            :style="arrowStyle"
            width="16"
            height="6"
            viewBox="0 0 16 6"
            fill="none"
            aria-hidden="true"
          >
            <path
              v-if="resolvedPlacement === 'top'"
              d="M0 0H16L9.414 5.172C8.622 5.794 7.378 5.794 6.586 5.172L0 0Z"
              fill="currentColor"
            />
            <path
              v-else
              d="M0 6H16L9.414 0.828C8.622 0.206 7.378 0.206 6.586 0.828L0 6Z"
              fill="currentColor"
            />
          </svg>
          <svg
            v-else-if="arrow"
            class="qmt-tooltip-arrow"
            :style="arrowStyle"
            width="6"
            height="16"
            viewBox="0 0 6 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              v-if="resolvedPlacement === 'left'"
              d="M0 0V16L5.172 9.414C5.794 8.622 5.794 7.378 5.172 6.586L0 0Z"
              fill="currentColor"
            />
            <path
              v-else
              d="M6 0V16L0.828 9.414C0.206 8.622 0.206 7.378 0.828 6.586L6 0Z"
              fill="currentColor"
            />
          </svg>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
/* QMT Tooltip (Figma 3345:33314 / 3345:33475) */
.qmt-tooltip-target-wrapper {
  position: relative;
  display: inline-flex;
}

.qmt-tooltip-target-wrapper.is-block {
  display: flex;
  width: 100%;
}

.qmt-tooltip-bubble {
  position: fixed;
  z-index: 100010;
  font-family: var(--qmt-font-family-sans);
  letter-spacing: 0;
  pointer-events: none;
  box-sizing: border-box;
  max-width: min(320px, calc(100vw - 24px));
  width: max-content;
  border-radius: var(--qmt-tooltip-radius, 8px);
  filter: var(
    --qmt-tooltip-drop-shadow,
    drop-shadow(0px 12px 8px rgba(10, 13, 18, 0.08)) drop-shadow(0px 4px 3px rgba(10, 13, 18, 0.03))
  );
}

.qmt-tooltip-bubble.is-interactive {
  pointer-events: auto;
}

.qmt-tooltip-surface {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--qmt-tooltip-gap, 8px);
  border-radius: var(--qmt-tooltip-radius, 8px);
  padding: var(--qmt-tooltip-padding-y, 8px) var(--qmt-tooltip-padding-x, 12px);
  box-sizing: border-box;
  width: 100%;
}

.qmt-tooltip-bubble--supporting {
  width: 320px;
  max-width: calc(100vw - 24px);
}

.qmt-tooltip-bubble--light.qmt-tooltip-bubble--supporting {
  width: 328px;
}

.qmt-tooltip-bubble--supporting .qmt-tooltip-surface {
  padding: var(--qmt-tooltip-padding-lg, 12px);
}

/* Themes (Figma 3345:33314 — Theme=Dark default vs Theme=Light borderless) */
.qmt-tooltip-bubble--dark .qmt-tooltip-surface {
  background-color: var(--qmt-tooltip-bg, #171717);
  color: var(--qmt-tooltip-fg, #f5f5f5);
}

.qmt-tooltip-bubble--dark .qmt-tooltip-supporting {
  color: var(--qmt-tooltip-description-fg, #f5f5f5);
}

.qmt-tooltip-bubble--dark .qmt-tooltip-arrow {
  color: var(--qmt-tooltip-bg, #171717);
}

.qmt-tooltip-bubble--light .qmt-tooltip-surface {
  background-color: var(--qmt-tooltip-light-bg, #ffffff);
  color: var(--qmt-tooltip-light-fg, #404040);
}

.qmt-tooltip-bubble--light .qmt-tooltip-title {
  color: var(--qmt-tooltip-light-title-fg, #404040);
}

.qmt-tooltip-bubble--light .qmt-tooltip-supporting {
  color: var(--qmt-tooltip-light-description-fg, #404040);
}

.qmt-tooltip-bubble--light .qmt-tooltip-arrow {
  color: var(--qmt-tooltip-light-bg, #ffffff);
}

/* Content stack (transparent wrappers per QMT rules) */
.qmt-tooltip-content {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--qmt-tooltip-text-gap, 4px);
  width: 100%;
  background: transparent;
}

.qmt-tooltip-text {
  margin: 0;
  width: 100%;
  background: transparent;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: var(--qmt-line-height-sm, 18px);
  text-align: center;
  white-space: normal;
  word-break: break-word;
}

.qmt-tooltip-title {
  margin: 0;
  width: 100%;
  background: transparent;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: var(--qmt-line-height-xs, 16px);
  text-align: left;
  word-break: break-word;
}

.qmt-tooltip-supporting {
  margin: 0;
  width: 100%;
  background: transparent;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  line-height: var(--qmt-line-height-xs, 16px);
  text-align: left;
  word-break: break-word;
}

.qmt-tooltip-action {
  width: 100%;
  height: 36px;
}

/* SVG Pointer Arrow (overlaps edge by 0.5px to prevent subpixel seam) */
.qmt-tooltip-arrow {
  position: absolute;
  display: block;
  pointer-events: none;
}

.qmt-tooltip-bubble--top .qmt-tooltip-arrow {
  top: calc(100% - 0.5px);
}

.qmt-tooltip-bubble--bottom .qmt-tooltip-arrow {
  bottom: calc(100% - 0.5px);
}

.qmt-tooltip-bubble--left .qmt-tooltip-arrow {
  left: calc(100% - 0.5px);
}

.qmt-tooltip-bubble--right .qmt-tooltip-arrow {
  right: calc(100% - 0.5px);
}

/* Transitions */
.qmt-tooltip-fade-enter-active,
.qmt-tooltip-fade-leave-active {
  transition: opacity 0.14s ease, transform 0.14s ease;
}

.qmt-tooltip-fade-enter-from,
.qmt-tooltip-fade-leave-to {
  opacity: 0;
  transform: scale(0.96);
}

.qmt-tooltip-bubble--top.qmt-tooltip-fade-enter-from,
.qmt-tooltip-bubble--top.qmt-tooltip-fade-leave-to {
  transform: translateY(4px);
}

.qmt-tooltip-bubble--bottom.qmt-tooltip-fade-enter-from,
.qmt-tooltip-bubble--bottom.qmt-tooltip-fade-leave-to {
  transform: translateY(-4px);
}

.qmt-tooltip-bubble--left.qmt-tooltip-fade-enter-from,
.qmt-tooltip-bubble--left.qmt-tooltip-fade-leave-to {
  transform: translateX(4px);
}

.qmt-tooltip-bubble--right.qmt-tooltip-fade-enter-from,
.qmt-tooltip-bubble--right.qmt-tooltip-fade-leave-to {
  transform: translateX(-4px);
}
</style>
