<!--
  Authoritative QMT BaseTooltip Component (Figma 3345:33314)
  ==============================================================
  WHEN TO USE (SCENARIOS & PLACES):
  - Contextual hover microcopy on interactive icons, compact utility buttons, and truncated text.
  - Examples: Hover hint on `.btn-action-dots` (More Actions), column toggle trigger (`IconColumnSolid`),
    refresh buttons, view density switches, and truncated status pills.
  - Supports dark theme (`#171717`) or light theme (`#ffffff` with `#e5e5e5` border) with optional arrow.

  WHEN NOT TO USE:
  - DO NOT use for primary form field descriptions or instructions (use `helper-text` / `hint` on `FormInput` / `FormSelect`).
  - DO NOT hide critical validation rules or required field indicators inside tooltips.
  - DO NOT place complex interactive elements (buttons, inputs) inside tooltips (use popover or modal instead).
-->
<script setup lang="ts">
import { ref, nextTick, onBeforeUnmount } from 'vue';

interface Props {
  /** Tooltip main text */
  text?: string;
  /** Optional secondary supporting description */
  supportingText?: string;
  /** Color theme: dark (default #171717) or light (#ffffff with border) */
  theme?: 'dark' | 'light';
  /** Arrow placement relative to target */
  placement?: 'top' | 'bottom' | 'left' | 'right';
  /** Whether to show arrow pointer */
  arrow?: boolean;
  /** Delay in milliseconds before opening */
  delay?: number;
  /** Whether tooltip is disabled */
  disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  theme: 'dark',
  placement: 'top',
  arrow: true,
  delay: 100,
  disabled: false
});

const triggerRef = ref<HTMLElement | null>(null);
const bubbleRef = ref<HTMLElement | null>(null);
const isVisible = ref(false);
const bubbleStyle = ref<Record<string, string>>({});
const arrowStyle = ref<Record<string, string>>({});
let timer: ReturnType<typeof setTimeout> | null = null;

const updatePosition = () => {
  if (!triggerRef.value || !bubbleRef.value) return;
  const triggerRect = triggerRef.value.getBoundingClientRect();
  const bubbleRect = bubbleRef.value.getBoundingClientRect();
  const gap = 8;
  const pad = 12;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let top = 0;
  let left = 0;
  const targetCenterX = triggerRect.left + triggerRect.width / 2;
  const targetCenterY = triggerRect.top + triggerRect.height / 2;

  if (props.placement === 'top') {
    top = triggerRect.top - bubbleRect.height - gap;
    left = targetCenterX - bubbleRect.width / 2;
  } else if (props.placement === 'bottom') {
    top = triggerRect.bottom + gap;
    left = targetCenterX - bubbleRect.width / 2;
  } else if (props.placement === 'left') {
    top = targetCenterY - bubbleRect.height / 2;
    left = triggerRect.left - bubbleRect.width - gap;
  } else {
    top = targetCenterY - bubbleRect.height / 2;
    left = triggerRect.right + gap;
  }

  // Clamp within viewport so tooltips are never clipped at edges
  const clampedLeft = Math.max(pad, Math.min(vw - bubbleRect.width - pad, left));
  const clampedTop = Math.max(pad, Math.min(vh - bubbleRect.height - pad, top));

  bubbleStyle.value = {
    position: 'fixed',
    top: `${Math.round(clampedTop)}px`,
    left: `${Math.round(clampedLeft)}px`,
    zIndex: '10000'
  };

  if (props.placement === 'top' || props.placement === 'bottom') {
    const arrowX = Math.max(12, Math.min(bubbleRect.width - 12, targetCenterX - clampedLeft));
    arrowStyle.value = { left: `${Math.round(arrowX)}px`, transform: 'translateX(-50%)' };
  } else {
    const arrowY = Math.max(10, Math.min(bubbleRect.height - 10, targetCenterY - clampedTop));
    arrowStyle.value = { top: `${Math.round(arrowY)}px`, transform: 'translateY(-50%)' };
  }
};

const showTooltip = () => {
  if (props.disabled) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    isVisible.value = true;
    nextTick(() => updatePosition());
  }, props.delay);
};

const hideTooltip = () => {
  if (timer) clearTimeout(timer);
  isVisible.value = false;
};

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
});
</script>

<template>
  <div 
    ref="triggerRef"
    class="qmt-tooltip-target-wrapper" 
    @mouseenter="showTooltip" 
    @mouseleave="hideTooltip"
    @focusin="showTooltip"
    @focusout="hideTooltip"
  >
    <!-- Trigger Element Slot -->
    <slot />

    <!-- Teleported Viewport-Safe Floating Bubble (Never Clipped by Overflow Hidden) -->
    <Teleport to="body">
      <Transition name="qmt-tooltip-fade">
        <div 
          v-if="isVisible && !disabled && (text || supportingText || $slots.content)"
          ref="bubbleRef"
          :class="[
            'qmt-tooltip-bubble',
            `qmt-tooltip-bubble--${theme}`,
            `qmt-tooltip-bubble--${placement}`,
            { 'qmt-tooltip-bubble--has-arrow': arrow }
          ]"
          :style="bubbleStyle"
          role="tooltip"
        >
          <div class="qmt-tooltip-content">
            <slot name="content">
              <span v-if="text" class="qmt-tooltip-text">{{ text }}</span>
              <p v-if="supportingText" class="qmt-tooltip-supporting">{{ supportingText }}</p>
            </slot>
          </div>

          <!-- Arrow element -->
          <div v-if="arrow" class="qmt-tooltip-arrow" :style="arrowStyle" />
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
/* QMT Tooltip (Figma Node 3345:33314 / 3345:33407) */
.qmt-tooltip-target-wrapper {
  position: relative;
  display: inline-flex;
}

.qmt-tooltip-bubble {
  position: fixed;
  z-index: 10000;
  border-radius: var(--qmt-tooltip-radius, 8px);
  padding: var(--qmt-tooltip-padding-y, 8px) var(--qmt-tooltip-padding-x, 12px);
  box-shadow: 0px 12px 16px -4px rgba(10, 13, 18, 0.08), 0px 4px 6px -2px rgba(10, 13, 18, 0.03);
  font-family: var(--qmt-font-family-sans);
  pointer-events: none;
  box-sizing: border-box;
  max-width: 280px;
  width: max-content;
}

/* Themes (Figma 3345:33407 Theme=Dark vs Theme=Light) */
.qmt-tooltip-bubble--dark {
  background-color: var(--qmt-tooltip-bg-dark, #171717);
  color: var(--qmt-tooltip-fg-dark, #f5f5f5);
}

.qmt-tooltip-bubble--dark .qmt-tooltip-supporting {
  color: var(--qmt-tooltip-desc-dark, #d4d4d4);
}

.qmt-tooltip-bubble--light {
  background-color: var(--qmt-tooltip-bg-light, #ffffff);
  color: var(--qmt-tooltip-fg-light, #171717);
  border: 1px solid var(--qmt-tooltip-border-light, #e5e5e5);
}

.qmt-tooltip-bubble--light .qmt-tooltip-supporting {
  color: var(--qmt-tooltip-desc-light, #737373);
}

/* Content */
.qmt-tooltip-content {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.qmt-tooltip-text {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: var(--qmt-line-height-sm, 18px);
  white-space: normal;
}

.qmt-tooltip-supporting {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  line-height: var(--qmt-line-height-xs, 16px);
  margin: 0;
  white-space: normal;
}

/* Arrow Pointer */
.qmt-tooltip-arrow {
  position: absolute;
  width: 0;
  height: 0;
  border-style: solid;
}

.qmt-tooltip-bubble--top .qmt-tooltip-arrow {
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border-width: 6px 6px 0 6px;
  border-color: var(--qmt-tooltip-bg-dark, #171717) transparent transparent transparent;
}

.qmt-tooltip-bubble--light.qmt-tooltip-bubble--top .qmt-tooltip-arrow {
  border-color: var(--alias-color-background-surface-elevated, #ffffff) transparent transparent transparent;
}

.qmt-tooltip-bubble--bottom .qmt-tooltip-arrow {
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  border-width: 0 6px 6px 6px;
  border-color: transparent transparent var(--qmt-tooltip-bg-dark, #171717) transparent;
}

.qmt-tooltip-bubble--light.qmt-tooltip-bubble--bottom .qmt-tooltip-arrow {
  border-color: transparent transparent var(--alias-color-background-surface-elevated, #ffffff) transparent;
}

.qmt-tooltip-bubble--left .qmt-tooltip-arrow {
  left: 100%;
  top: 50%;
  transform: translateY(-50%);
  border-width: 6px 0 6px 6px;
  border-color: transparent transparent transparent var(--qmt-tooltip-bg-dark, #171717);
}

.qmt-tooltip-bubble--light.qmt-tooltip-bubble--left .qmt-tooltip-arrow {
  border-color: transparent transparent transparent var(--alias-color-background-surface-elevated, #ffffff);
}

.qmt-tooltip-bubble--right .qmt-tooltip-arrow {
  right: 100%;
  top: 50%;
  transform: translateY(-50%);
  border-width: 6px 6px 6px 0;
  border-color: transparent var(--qmt-tooltip-bg-dark, #171717) transparent transparent;
}

.qmt-tooltip-bubble--light.qmt-tooltip-bubble--right .qmt-tooltip-arrow {
  border-color: transparent var(--alias-color-background-surface-elevated, #ffffff) transparent transparent;
}

/* Transition Animations */
.qmt-tooltip-fade-enter-active,
.qmt-tooltip-fade-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.qmt-tooltip-fade-enter-from,
.qmt-tooltip-fade-leave-to {
  opacity: 0;
  transform: scale(0.95);
}

.qmt-tooltip-bubble--top.qmt-tooltip-fade-enter-from,
.qmt-tooltip-bubble--top.qmt-tooltip-fade-leave-to {
  transform: translateY(4px);
}

.qmt-tooltip-bubble--bottom.qmt-tooltip-fade-enter-from,
.qmt-tooltip-bubble--bottom.qmt-tooltip-fade-leave-to {
  transform: translateY(-4px);
}
</style>
