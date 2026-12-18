<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, ArrowRight, Check, MousePointerClick } from 'lucide-vue-next';
import AppButton from './AppButton.vue';
import BaseBadge from './BaseBadge.vue';
import haletaLogoUrl from '../assets/haleta-logo.svg';
import { useGuidedTour } from '../composables/useGuidedTour';
import { useAppLoader } from '../composables/useAppLoader';
import type { TourPlacement } from '../tours/tourTypes';

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

const route = useRoute();
const router = useRouter();
const { isAppLoading } = useAppLoader();
const {
  isActive,
  activeTour,
  currentStep,
  stepIndex,
  totalSteps,
  goToStep,
  nextStep,
  prevStep,
  endTour,
  shouldAutoStart,
  startTour,
  routeMatches
} = useGuidedTour();

const popoverRef = ref<HTMLElement | null>(null);
const targetEl = ref<HTMLElement | null>(null);
const spotlightRect = ref<RectBox | null>(null);
const popoverStyle = ref<Record<string, string>>({});
const arrowSide = ref<TourPlacement | null>(null);
const arrowOffsetPx = ref<number>(0);

let mutationObserver: MutationObserver | null = null;
let findRetryTimer: number | null = null;
let autoStartTimer: number | null = null;
let clickAdvanceTimer: number | null = null;
let rafId: number | null = null;

const isFirstStep = computed(() => stepIndex.value === 0);
const isLastStep = computed(() => stepIndex.value >= totalSteps.value - 1);
const isStepForCurrentRoute = computed(() => {
  if (!isActive.value || !currentStep.value) return false;
  return routeMatches(currentStep.value.route, route.path);
});
const hasTarget = computed(() => Boolean(currentStep.value?.selector && spotlightRect.value));

const interactionMode = computed<'none' | 'click' | 'input'>(() => {
  const step = currentStep.value;
  if (!step) return 'none';
  if (step.advanceOn === 'click') return 'click';
  return step.interaction ?? 'none';
});

const viewportWidth = () => window.innerWidth;
const viewportHeight = () => window.innerHeight;

const clearRetryTimer = () => {
  if (findRetryTimer !== null) {
    window.clearInterval(findRetryTimer);
    findRetryTimer = null;
  }
};

const clearAutoStartTimer = () => {
  if (autoStartTimer !== null) {
    window.clearTimeout(autoStartTimer);
    autoStartTimer = null;
  }
};

const clearClickAdvanceTimer = () => {
  if (clickAdvanceTimer !== null) {
    window.clearTimeout(clickAdvanceTimer);
    clickAdvanceTimer = null;
  }
};

const syncHtmlClasses = () => {
  if (typeof document === 'undefined') return;
  const allowSelect = Boolean(isStepForCurrentRoute.value && interactionMode.value === 'input');
  document.documentElement.classList.toggle('qmt-tour-allow-select', allowSelect);
};

const isElementVisible = (el: HTMLElement | null): el is HTMLElement => {
  if (!el || !el.isConnected) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
};

const isNodePermittedForPointer = (node: EventTarget | null): boolean => {
  if (!(node instanceof Node)) return false;
  if (popoverRef.value?.contains(node)) return true;

  if (interactionMode.value === 'none') return false;

  if (targetEl.value && targetEl.value.contains(node)) {
    return true;
  }

  if (interactionMode.value === 'input' && node instanceof Element) {
    if (node.closest('.qmt-select-popover, .columns-dropdown-teleported')) {
      return true;
    }
  }

  return false;
};

const computeSpotlightAndPopover = () => {
  const step = currentStep.value;
  if (!isStepForCurrentRoute.value || !step) {
    spotlightRect.value = null;
    arrowSide.value = null;
    return;
  }

  if (!step.selector) {
    spotlightRect.value = null;
    arrowSide.value = null;
    popoverStyle.value = {
      position: 'fixed',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)'
    };
    return;
  }

  const el = targetEl.value;
  if (!isElementVisible(el)) {
    spotlightRect.value = null;
    arrowSide.value = null;
    popoverStyle.value = {
      position: 'fixed',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)'
    };
    return;
  }

  const raw = el.getBoundingClientRect();
  const pad = step.padding ?? 8;
  const vw = viewportWidth();
  const vh = viewportHeight();

  const left = Math.max(4, raw.left - pad);
  const top = Math.max(4, raw.top - pad);
  const right = Math.min(vw - 4, raw.right + pad);
  const bottom = Math.min(vh - 4, raw.bottom + pad);
  const width = Math.max(0, right - left);
  const height = Math.max(0, bottom - top);

  spotlightRect.value = { top, left, width, height };

  const popEl = popoverRef.value;
  const popW = popEl ? Math.min(popEl.offsetWidth || 356, vw - 24) : 356;
  const popH = popEl ? popEl.offsetHeight || 210 : 210;
  const gap = 16;
  const margin = 12;

  const preferred: TourPlacement = step.placement ?? 'bottom';
  const orderMap: Record<TourPlacement, Array<'bottom' | 'top' | 'right' | 'left'>> = {
    auto: ['bottom', 'top', 'right', 'left'],
    bottom: ['bottom', 'top', 'right', 'left'],
    top: ['top', 'bottom', 'right', 'left'],
    right: ['right', 'left', 'bottom', 'top'],
    left: ['left', 'right', 'bottom', 'top']
  };

  const fits = (side: 'bottom' | 'top' | 'right' | 'left'): boolean => {
    if (side === 'bottom') return bottom + gap + popH <= vh - margin;
    if (side === 'top') return top - gap - popH >= margin;
    if (side === 'right') return right + gap + popW <= vw - margin;
    return left - gap - popW >= margin;
  };

  const chosen = orderMap[preferred].find(fits) ?? orderMap[preferred][0];

  let popTop = 0;
  let popLeft = 0;
  const targetCenterX = left + width / 2;
  const targetCenterY = top + height / 2;

  if (chosen === 'bottom') {
    popTop = Math.min(vh - popH - margin, bottom + gap);
    popLeft = Math.min(vw - popW - margin, Math.max(margin, targetCenterX - popW / 2));
    arrowSide.value = 'top';
    arrowOffsetPx.value = Math.min(popW - 24, Math.max(24, targetCenterX - popLeft));
  } else if (chosen === 'top') {
    popTop = Math.max(margin, top - gap - popH);
    popLeft = Math.min(vw - popW - margin, Math.max(margin, targetCenterX - popW / 2));
    arrowSide.value = 'bottom';
    arrowOffsetPx.value = Math.min(popW - 24, Math.max(24, targetCenterX - popLeft));
  } else if (chosen === 'right') {
    popLeft = Math.min(vw - popW - margin, right + gap);
    popTop = Math.min(vh - popH - margin, Math.max(margin, targetCenterY - popH / 2));
    arrowSide.value = 'left';
    arrowOffsetPx.value = Math.min(popH - 24, Math.max(24, targetCenterY - popTop));
  } else {
    popLeft = Math.max(margin, left - gap - popW);
    popTop = Math.min(vh - popH - margin, Math.max(margin, targetCenterY - popH / 2));
    arrowSide.value = 'right';
    arrowOffsetPx.value = Math.min(popH - 24, Math.max(24, targetCenterY - popTop));
  }

  popoverStyle.value = {
    position: 'fixed',
    top: `${Math.round(popTop)}px`,
    left: `${Math.round(popLeft)}px`,
    transform: 'none'
  };
};

const scheduleMeasure = () => {
  if (rafId !== null) window.cancelAnimationFrame(rafId);
  rafId = window.requestAnimationFrame(() => {
    rafId = null;
    computeSpotlightAndPopover();
  });
};

const locateTarget = (scrollIntoViewIfNeeded = false) => {
  const step = currentStep.value;
  if (!isStepForCurrentRoute.value || !step) {
    targetEl.value = null;
    spotlightRect.value = null;
    return false;
  }

  if (!step.selector) {
    targetEl.value = null;
    nextTick(scheduleMeasure);
    return true;
  }

  const found = document.querySelector(step.selector) as HTMLElement | null;
  if (isElementVisible(found)) {
    targetEl.value = found;
    if (scrollIntoViewIfNeeded) {
      const r = found.getBoundingClientRect();
      const outOfView = r.top < 64 || r.bottom > viewportHeight() - 64;
      if (outOfView) {
        found.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
    }
    nextTick(scheduleMeasure);
    return true;
  }

  targetEl.value = null;
  nextTick(scheduleMeasure);
  return false;
};

const startStepSync = () => {
  clearRetryTimer();

  if (!isStepForCurrentRoute.value || !currentStep.value) return;

  const foundNow = locateTarget(true);
  if (!foundNow && currentStep.value.selector) {
    let attempts = 0;
    findRetryTimer = window.setInterval(() => {
      attempts += 1;
      if (locateTarget(true) || attempts >= 40) {
        clearRetryTimer();
      }
    }, 100);
  }
};

const handleBack = async () => {
  const tour = activeTour.value;
  const step = currentStep.value;
  if (!tour || !step) return;

  const targetIdx = step.backTo
    ? tour.steps.findIndex((s) => s.id === step.backTo)
    : stepIndex.value - 1;

  if (targetIdx < 0) return;
  const destStep = tour.steps[targetIdx];

  if (step.closeSelectorOnBack) {
    const closeCtrl = document.querySelector(step.closeSelectorOnBack) as HTMLElement | null;
    closeCtrl?.click();
  }

  prevStep();

  if (destStep?.route && typeof destStep.route === 'string' && !routeMatches(destStep.route, route.path)) {
    await router.push(destStep.route);
  }
};

const handleNext = async () => {
  const tour = activeTour.value;
  const step = currentStep.value;
  if (!tour || !step || step.advanceOn === 'click') return;

  const nextIdx = stepIndex.value + 1;
  const destStep = tour.steps[nextIdx];

  nextStep();

  if (destStep?.route && typeof destStep.route === 'string' && !routeMatches(destStep.route, route.path)) {
    await router.push(destStep.route);
  }
};

const blockPointerEventIfDisallowed = (event: Event) => {
  if (!isStepForCurrentRoute.value) return;
  if (isNodePermittedForPointer(event.target)) return;

  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
};

const handleWindowClickCapture = (event: MouseEvent) => {
  if (!isStepForCurrentRoute.value) return;
  const step = currentStep.value;
  if (!step) return;

  if (!isNodePermittedForPointer(event.target)) {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    return;
  }

  if (
    step.advanceOn === 'click' &&
    targetEl.value &&
    event.target instanceof Node &&
    targetEl.value.contains(event.target)
  ) {
    clearClickAdvanceTimer();
    clickAdvanceTimer = window.setTimeout(() => {
      clickAdvanceTimer = null;
      if (isActive.value && currentStep.value?.id === step.id) {
        nextStep();
      }
    }, 80);
  }
};

const handleWindowKeydownCapture = (event: KeyboardEvent) => {
  if (!isStepForCurrentRoute.value) return;

  // Never allow Esc or Cmd/Ctrl+K shortcuts to dismiss or bypass the active step; Skip is the only exit.
  if (event.key === 'Escape' || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')) {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    return;
  }

  if (isNodePermittedForPointer(event.target)) return;

  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
};

const backdropPanels = computed(() => {
  const r = spotlightRect.value;
  if (!r) return null;
  const top = Math.max(0, r.top);
  const left = Math.max(0, r.left);
  const bottom = top + r.height;
  const right = left + r.width;
  return {
    top: { top: '0px', left: '0px', width: '100vw', height: `${top}px` },
    bottom: { top: `${bottom}px`, left: '0px', width: '100vw', height: `calc(100vh - ${bottom}px)` },
    left: { top: `${top}px`, left: '0px', width: `${left}px`, height: `${r.height}px` },
    right: { top: `${top}px`, left: `${right}px`, width: `calc(100vw - ${right}px)`, height: `${r.height}px` }
  };
});

const ringStyle = computed(() => {
  const r = spotlightRect.value;
  if (!r) return {};
  return {
    top: `${r.top}px`,
    left: `${r.left}px`,
    width: `${r.width}px`,
    height: `${r.height}px`
  };
});

const arrowStyle = computed(() => {
  if (!arrowSide.value) return {};
  if (arrowSide.value === 'top' || arrowSide.value === 'bottom') {
    return { left: `${Math.round(arrowOffsetPx.value)}px` };
  }
  return { top: `${Math.round(arrowOffsetPx.value)}px` };
});

watch(
  [isStepForCurrentRoute, () => currentStep.value?.id, interactionMode],
  () => {
    syncHtmlClasses();
    if (isStepForCurrentRoute.value) {
      nextTick(startStepSync);
    } else {
      clearRetryTimer();
      targetEl.value = null;
      spotlightRect.value = null;
    }
  },
  { immediate: true }
);

watch(
  [() => route.path, isAppLoading],
  ([newPath, loading]) => {
    clearAutoStartTimer();
    if (isActive.value && activeTour.value && currentStep.value) {
      if (!routeMatches(currentStep.value.route, newPath)) {
        const nextMatchingIdx = activeTour.value.steps.findIndex(
          (s, idx) => idx > stepIndex.value && routeMatches(s.route, newPath)
        );
        if (nextMatchingIdx >= 0) {
          clearClickAdvanceTimer();
          goToStep(nextMatchingIdx);
          return;
        }
      }
      nextTick(startStepSync);
      return;
    }
    if (!loading && shouldAutoStart(newPath)) {
      autoStartTimer = window.setTimeout(() => {
        const pendingTour = shouldAutoStart(route.path);
        if (!isActive.value && !isAppLoading.value && pendingTour) {
          startTour(pendingTour.id, 0);
        }
      }, 280);
    }
  },
  { immediate: true }
);

const guardedEvents = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'dblclick', 'contextmenu'] as const;

onMounted(() => {
  for (const evt of guardedEvents) {
    window.addEventListener(evt, blockPointerEventIfDisallowed, true);
  }
  window.addEventListener('click', handleWindowClickCapture, true);
  window.addEventListener('keydown', handleWindowKeydownCapture, true);
  window.addEventListener('resize', scheduleMeasure);
  window.addEventListener('scroll', scheduleMeasure, true);

  mutationObserver = new MutationObserver(() => {
    if (!isStepForCurrentRoute.value) return;
    if (!isElementVisible(targetEl.value) && currentStep.value?.selector) {
      locateTarget(false);
    } else {
      scheduleMeasure();
    }
  });
  mutationObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style', 'class', 'aria-selected']
  });
});

onUnmounted(() => {
  clearRetryTimer();
  clearAutoStartTimer();
  clearClickAdvanceTimer();
  if (rafId !== null) window.cancelAnimationFrame(rafId);
  document.documentElement.classList.remove('qmt-tour-allow-select');
  for (const evt of guardedEvents) {
    window.removeEventListener(evt, blockPointerEventIfDisallowed, true);
  }
  window.removeEventListener('click', handleWindowClickCapture, true);
  window.removeEventListener('keydown', handleWindowKeydownCapture, true);
  window.removeEventListener('resize', scheduleMeasure);
  window.removeEventListener('scroll', scheduleMeasure, true);
  mutationObserver?.disconnect();
});
</script>

<template>
  <Teleport to="body">
    <Transition name="qmt-tour-fade">
      <div
        v-if="isStepForCurrentRoute && currentStep"
        class="qmt-tour-layer"
        role="dialog"
        aria-modal="true"
        :aria-label="currentStep.title"
      >
        <!-- Dimmed Backdrop: 4 click-blocking panels around the spotlight cutout -->
        <template v-if="hasTarget && backdropPanels">
          <div class="qmt-tour-backdrop-panel" :style="backdropPanels.top" />
          <div class="qmt-tour-backdrop-panel" :style="backdropPanels.bottom" />
          <div class="qmt-tour-backdrop-panel" :style="backdropPanels.left" />
          <div class="qmt-tour-backdrop-panel" :style="backdropPanels.right" />
          <!-- Transparent shield prevents accidental clicks on read-only informational steps -->
          <div
            v-if="interactionMode === 'none'"
            class="qmt-tour-cutout-shield"
            :style="ringStyle"
          />
          <div class="qmt-tour-spotlight-ring" :style="ringStyle" />
        </template>
        <div v-else class="qmt-tour-backdrop-full" />

        <!-- Guided Popover Card -->
        <div
          ref="popoverRef"
          class="qmt-tour-popover"
          :class="{ 'is-centered': !hasTarget }"
          :style="popoverStyle"
        >
          <span
            v-if="hasTarget && arrowSide"
            class="qmt-tour-arrow"
            :class="`qmt-tour-arrow--${arrowSide}`"
            :style="arrowStyle"
          />

          <div class="qmt-tour-header">
            <BaseBadge color="primary" size="sm">
              Step {{ stepIndex + 1 }} of {{ totalSteps }}
            </BaseBadge>
            <span v-if="activeTour" class="qmt-tour-name">{{ activeTour.name }}</span>
          </div>

          <div class="qmt-tour-body">
            <div class="qmt-tour-title-row">
              <img
                v-if="isFirstStep"
                :src="haletaLogoUrl"
                alt=""
                aria-hidden="true"
                class="qmt-tour-title-logo"
              />
              <h3 class="qmt-tour-title">{{ currentStep.title }}</h3>
            </div>
            <p class="qmt-tour-desc">{{ currentStep.body }}</p>

            <ul v-if="currentStep.bullets?.length" class="qmt-tour-bullets">
              <li v-for="(item, idx) in currentStep.bullets" :key="idx">
                <span class="qmt-tour-bullet-dot" aria-hidden="true" />
                <span>{{ item }}</span>
              </li>
            </ul>

            <div v-if="currentStep.advanceOn === 'click'" class="qmt-tour-click-hint">
              <MousePointerClick :size="14" class="qmt-tour-hint-icon" />
              <span>Click the highlighted control to continue.</span>
            </div>
          </div>

          <div class="qmt-tour-footer">
            <button
              type="button"
              class="qmt-tour-skip-btn"
              @click="endTour('dismissed')"
            >
              Skip
            </button>

            <div class="qmt-tour-nav-actions">
              <AppButton
                v-if="stepIndex > 0"
                variant="secondary-gray"
                size="sm"
                @click="handleBack"
              >
                <template #icon-left><ArrowLeft :size="14" /></template>
                Back
              </AppButton>

              <AppButton
                v-if="currentStep.advanceOn !== 'click'"
                variant="primary"
                size="sm"
                @click="handleNext"
              >
                {{ currentStep.nextLabel || (isLastStep ? 'Finish guide' : 'Next') }}
                <template #icon-right>
                  <Check v-if="isLastStep" :size="14" />
                  <ArrowRight v-else :size="14" />
                </template>
              </AppButton>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style>
html.qmt-tour-allow-select .qmt-select-popover.is-teleported {
  z-index: 160050 !important;
}
</style>

<style scoped>
.qmt-tour-layer {
  position: fixed;
  inset: 0;
  z-index: 160000;
  pointer-events: none;
  font-family: var(--qmt-font-family-sans);
}

.qmt-tour-backdrop-full {
  position: fixed;
  inset: 0;
  background-color: rgba(10, 13, 18, 0.56);
  pointer-events: auto;
}

.qmt-tour-backdrop-panel {
  position: fixed;
  background-color: rgba(10, 13, 18, 0.56);
  pointer-events: auto;
  transition:
    top 160ms ease,
    left 160ms ease,
    width 160ms ease,
    height 160ms ease;
}

.qmt-tour-cutout-shield {
  position: fixed;
  pointer-events: auto;
  background: transparent;
  cursor: default;
}

.qmt-tour-spotlight-ring {
  position: fixed;
  pointer-events: none;
  border-radius: 10px;
  border: 2px solid var(--alias-color-brand-blue-primary, #0b529c);
  box-shadow: 0 0 0 4px rgba(11, 82, 156, 0.24);
  transition:
    top 160ms ease,
    left 160ms ease,
    width 160ms ease,
    height 160ms ease;
}

.qmt-tour-popover {
  position: fixed;
  width: 356px;
  max-width: calc(100vw - 24px);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-radius: var(--alias-radius-2xl, 16px);
  box-shadow:
    0 20px 28px -6px rgba(10, 13, 18, 0.16),
    0 8px 12px -4px rgba(10, 13, 18, 0.08);
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  transition:
    top 180ms ease,
    left 180ms ease;
}

.qmt-tour-popover.is-centered {
  width: 420px;
}

.qmt-tour-arrow {
  position: absolute;
  width: 12px;
  height: 12px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-top: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-left: 1px solid var(--alias-color-border-primary, #d4d4d4);
  pointer-events: none;
}

.qmt-tour-arrow--top {
  top: -7px;
  transform: translateX(-50%) rotate(45deg);
}

.qmt-tour-arrow--bottom {
  bottom: -7px;
  background-color: var(--alias-color-background-primary, #fafafa);
  transform: translateX(-50%) rotate(225deg);
}

.qmt-tour-arrow--left {
  left: -7px;
  transform: translateY(-50%) rotate(-45deg);
}

.qmt-tour-arrow--right {
  right: -7px;
  transform: translateY(-50%) rotate(135deg);
}

.qmt-tour-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 16px 18px 0 18px;
}

.qmt-tour-name {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qmt-tour-body {
  padding: 12px 18px 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.qmt-tour-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.qmt-tour-title-logo {
  width: 24px;
  height: auto;
  aspect-ratio: 614 / 548;
  margin-left: -3px;
  object-fit: contain;
  display: block;
  flex-shrink: 0;
  background: transparent;
}

.qmt-tour-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: var(--qmt-line-height-md, 20px);
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-tour-desc {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--alias-color-text-tertiary, #737373);
}

.qmt-tour-bullets {
  list-style: none;
  margin: 4px 0 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.qmt-tour-bullets li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: var(--qmt-font-size-sm, 14px);
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-tour-bullet-dot {
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  background-color: var(--alias-color-brand-blue-primary, #0b529c);
  flex-shrink: 0;
  margin-top: 6px;
}

.qmt-tour-click-hint {
  margin-top: 4px;
  padding: 8px 10px;
  border-radius: 8px;
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 500;
  color: var(--alias-color-brand-blue-primary, #0b529c);
}

.qmt-tour-hint-icon {
  flex-shrink: 0;
}

.qmt-tour-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 18px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom-left-radius: var(--alias-radius-2xl, 16px);
  border-bottom-right-radius: var(--alias-radius-2xl, 16px);
}

.qmt-tour-skip-btn {
  background: transparent;
  border: none;
  padding: 6px 8px;
  border-radius: 8px;
  font-family: inherit;
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  transition:
    background-color 140ms ease,
    color 140ms ease;
}

.qmt-tour-skip-btn:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-tour-nav-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.qmt-tour-fade-enter-active,
.qmt-tour-fade-leave-active {
  transition: opacity 160ms ease;
}

.qmt-tour-fade-enter-from,
.qmt-tour-fade-leave-to {
  opacity: 0;
}
</style>
