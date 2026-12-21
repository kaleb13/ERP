<!--
  Authoritative QMT Insights Carousel Card
  ==========================================
  Calm, editorial insight card with auto-advancing segmented progress indicator:
  - Soft circular icon + title header with contextual BaseDropdownMenu actions
  - Oversized tabular-nums hero figure with semantic directional arrow
  - Highlighted key phrase + concise tertiary supporting description
  - Minimal prev / segmented progress bar / next carousel controls
  - Dark-mode safe using exclusively QMT semantic CSS tokens (--alias-color-*, --qmt-*)
-->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Lightbulb,
  Minus,
  MoreHorizontal,
  Pause,
  Play
} from 'lucide-vue-next';
import BaseDropdownMenu, { type DropdownMenuItem } from '../overlays/BaseDropdownMenu.vue';

export type InsightTone = 'success' | 'brand' | 'warning' | 'error';
export type InsightDirection = 'up' | 'down' | 'flat';

export interface DashboardInsightItem {
  id: string;
  value: string;
  direction?: InsightDirection;
  tone: InsightTone;
  highlight: string;
  textAfter: string;
  description: string;
  to?: string;
  actionLabel?: string;
}

interface Props {
  title?: string;
  items: DashboardInsightItem[];
  intervalMs?: number;
  autoplay?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  title: 'Insights',
  intervalMs: 6500,
  autoplay: true
});

const emit = defineEmits<{
  (e: 'navigate', item: DashboardInsightItem): void;
  (e: 'copy', item: DashboardInsightItem): void;
}>();

const currentIndex = ref(0);
const slideDirection = ref<'next' | 'prev'>('next');
const isHovered = ref(false);
const isPausedByUser = ref(false);
const progressTick = ref(0);

let autoTimer: ReturnType<typeof setInterval> | null = null;
let reducedMotion = false;

const safeItems = computed(() => props.items ?? []);
const totalCount = computed(() => safeItems.value.length);

const activeItem = computed<DashboardInsightItem | null>(() => {
  if (totalCount.value === 0) return null;
  const idx = Math.min(currentIndex.value, totalCount.value - 1);
  return safeItems.value[idx] ?? null;
});

const isAutoRunning = computed(
  () => props.autoplay && !isPausedByUser.value && !isHovered.value && totalCount.value > 1 && !reducedMotion
);

const clearAutoTimer = () => {
  if (autoTimer) {
    clearInterval(autoTimer);
    autoTimer = null;
  }
};

const restartAutoTimer = () => {
  clearAutoTimer();
  if (!isAutoRunning.value) return;
  autoTimer = setInterval(() => {
    goNext(false);
  }, props.intervalMs);
};

const goTo = (index: number, resetTimer = true) => {
  if (totalCount.value <= 0) return;
  const normalized = ((index % totalCount.value) + totalCount.value) % totalCount.value;
  slideDirection.value = normalized >= currentIndex.value ? 'next' : 'prev';
  currentIndex.value = normalized;
  progressTick.value += 1;
  if (resetTimer) restartAutoTimer();
};

const goNext = (resetTimer = true) => {
  if (totalCount.value <= 1) return;
  slideDirection.value = 'next';
  currentIndex.value = (currentIndex.value + 1) % totalCount.value;
  progressTick.value += 1;
  if (resetTimer) restartAutoTimer();
};

const goPrev = () => {
  if (totalCount.value <= 1) return;
  slideDirection.value = 'prev';
  currentIndex.value = (currentIndex.value - 1 + totalCount.value) % totalCount.value;
  progressTick.value += 1;
  restartAutoTimer();
};

const toggleAutoPause = () => {
  isPausedByUser.value = !isPausedByUser.value;
};

const handleKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'ArrowRight') {
    event.preventDefault();
    goNext();
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault();
    goPrev();
  }
};

const handleSlideActivate = () => {
  if (!activeItem.value?.to) return;
  emit('navigate', activeItem.value);
};

const handleCopyActive = () => {
  if (!activeItem.value) return;
  const item = activeItem.value;
  const line = `${item.value} — ${item.highlight} ${item.textAfter}. ${item.description}`;
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    navigator.clipboard.writeText(line).catch(() => {});
  }
  emit('copy', item);
};

const menuItems = computed<DropdownMenuItem[]>(() => {
  const items: DropdownMenuItem[] = [];
  if (activeItem.value?.to) {
    items.push({
      key: 'open',
      label: activeItem.value.actionLabel || 'Open Related View',
      icon: ExternalLink,
      onClick: handleSlideActivate
    });
  }
  if (activeItem.value) {
    items.push({
      key: 'copy',
      label: 'Copy Insight',
      icon: Copy,
      onClick: handleCopyActive
    });
  }
  if (totalCount.value > 1) {
    items.push({ key: 'div-auto', divider: true });
    items.push({
      key: 'toggle-autoplay',
      label: isPausedByUser.value ? 'Resume Rotation' : 'Pause Rotation',
      icon: isPausedByUser.value ? Play : Pause,
      onClick: toggleAutoPause
    });
    items.push({
      key: 'next',
      label: 'Next Insight',
      icon: ChevronRight,
      onClick: () => goNext()
    });
  }
  return items;
});

watch(isAutoRunning, (running) => {
  if (running) restartAutoTimer();
  else clearAutoTimer();
});

watch(totalCount, (len) => {
  if (len === 0) {
    currentIndex.value = 0;
  } else if (currentIndex.value >= len) {
    currentIndex.value = 0;
  }
});

onMounted(() => {
  if (typeof window !== 'undefined' && window.matchMedia) {
    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  restartAutoTimer();
});

onBeforeUnmount(() => {
  clearAutoTimer();
});
</script>

<template>
  <article
    class="insights-card"
    :class="activeItem ? `tone-${activeItem.tone}` : ''"
    tabindex="0"
    aria-roledescription="carousel"
    :aria-label="`${title} carousel`"
    @mouseenter="isHovered = true"
    @mouseleave="isHovered = false"
    @keydown="handleKeyDown"
  >
    <!-- Header -->
    <div class="insights-header">
      <div class="insights-header-left">
        <span class="insights-icon-pill" aria-hidden="true">
          <Lightbulb :size="15" class="insights-bulb-icon" />
        </span>
        <h3 class="insights-title">{{ title }}</h3>
      </div>

      <BaseDropdownMenu :items="menuItems" align="right" minWidth="190px">
        <template #trigger="{ toggle, isOpen }">
          <button
            type="button"
            class="insights-menu-btn"
            :class="{ 'is-active': isOpen }"
            title="Insight options"
            aria-label="Insight options"
            @click.stop="toggle"
          >
            <MoreHorizontal :size="16" />
          </button>
        </template>
      </BaseDropdownMenu>
    </div>

    <!-- Active Slide Body -->
    <div
      v-if="activeItem"
      class="insights-stage"
      :class="{ 'is-clickable': Boolean(activeItem.to) }"
      @click="handleSlideActivate"
    >
      <Transition
        :name="slideDirection === 'next' ? 'insight-slide-next' : 'insight-slide-prev'"
        mode="out-in"
      >
        <div :key="activeItem.id" class="insights-slide">
          <div class="insights-metric-row">
            <span class="insights-metric-value tabular-nums">{{ activeItem.value }}</span>
            <ArrowDownRight
              v-if="activeItem.direction === 'down'"
              :size="20"
              class="insights-trend-arrow"
              aria-hidden="true"
            />
            <Minus
              v-else-if="activeItem.direction === 'flat'"
              :size="18"
              class="insights-trend-arrow"
              aria-hidden="true"
            />
            <ArrowUpRight
              v-else
              :size="20"
              class="insights-trend-arrow"
              aria-hidden="true"
            />
          </div>

          <p class="insights-headline">
            <span class="insights-highlight">{{ activeItem.highlight }}</span>{{ ' ' }}<span v-if="activeItem.textAfter" class="insights-headline-tail">{{ activeItem.textAfter }}</span>
          </p>

          <p class="insights-description">{{ activeItem.description }}</p>
        </div>
      </Transition>
    </div>

    <div v-else class="insights-empty">
      <p class="insights-description">No live insights available for this selection.</p>
    </div>

    <!-- Bottom Carousel Footer: Prev / Segmented Progress Track / Next -->
    <div v-if="totalCount > 1" class="insights-footer">
      <button
        type="button"
        class="insights-nav-btn"
        title="Previous insight"
        aria-label="Previous insight"
        @click.stop="goPrev"
      >
        <ChevronLeft :size="15" />
      </button>

      <div class="insights-segments" role="tablist" aria-label="Choose insight">
        <button
          v-for="(item, idx) in safeItems"
          :key="item.id"
          type="button"
          class="insights-segment"
          :class="{
            'is-active': idx === currentIndex,
            'is-past': idx < currentIndex
          }"
          role="tab"
          :aria-selected="idx === currentIndex"
          :aria-label="`Insight ${idx + 1} of ${totalCount}: ${item.highlight}`"
          @click.stop="goTo(idx)"
        >
          <span
            v-if="idx === currentIndex"
            :key="`fill-${progressTick}`"
            class="insights-segment-fill"
            :class="{
              'is-animating': autoplay && !reducedMotion,
              'is-paused': !isAutoRunning
            }"
            :style="{ animationDuration: `${intervalMs}ms` }"
          />
          <span v-else-if="idx < currentIndex" class="insights-segment-fill is-complete" />
        </button>
      </div>

      <button
        type="button"
        class="insights-nav-btn"
        title="Next insight"
        aria-label="Next insight"
        @click.stop="goNext()"
      >
        <ChevronRight :size="15" />
      </button>
    </div>
  </article>
</template>

<style scoped>
.insights-card {
  --insight-accent: var(--alias-color-icon-success, #009966);
  --insight-accent-text: var(--alias-color-text-success, #007a55);

  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 20px;
  height: 100%;
  padding: 20px 24px 18px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  box-shadow: 0 1px 2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.04));
  font-family: var(--qmt-font-family-sans);
  letter-spacing: 0;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.insights-card:hover {
  border-color: var(--alias-color-border-primary, #d4d4d4);
  box-shadow: 0 4px 14px -4px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.08));
}

.insights-card:focus-visible {
  border-color: var(--alias-color-border-brand-primary, #0b529c);
  box-shadow: 0 0 0 3px var(--qmt-color-focus-ring-brand, #e1eefd);
}

.insights-card.tone-success {
  --insight-accent: var(--alias-color-icon-success, #009966);
  --insight-accent-text: var(--alias-color-text-success, #007a55);
}

.insights-card.tone-brand {
  --insight-accent: var(--alias-color-icon-brand, #0b529c);
  --insight-accent-text: var(--alias-color-text-brand-primary, #0b529c);
}

.insights-card.tone-warning {
  --insight-accent: var(--alias-color-icon-warning, #e17100);
  --insight-accent-text: var(--alias-color-text-warning, #bb4d00);
}

.insights-card.tone-error {
  --insight-accent: var(--alias-color-icon-error, #e7000b);
  --insight-accent-text: var(--alias-color-text-error, #c10007);
}

/* Header */
.insights-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.insights-header-left {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  background: transparent;
}

.insights-icon-pill {
  width: 32px;
  height: 32px;
  border-radius: 9999px;
  background-color: var(--alias-color-background-warning-surface, #fffbeb);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.insights-bulb-icon {
  color: var(--alias-color-icon-warning, #e17100);
}

.insights-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 500;
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  background: transparent;
}

.insights-menu-btn {
  width: 32px;
  height: 32px;
  padding: 0;
  border-radius: 9999px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.insights-menu-btn:hover,
.insights-menu-btn.is-active {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
  color: var(--alias-color-icon-secondary, #404040);
}

/* Slide Stage */
.insights-stage {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 184px;
  overflow: hidden;
  background: transparent;
}

.insights-stage.is-clickable {
  cursor: pointer;
}

.insights-slide {
  display: flex;
  flex-direction: column;
  gap: 14px;
  background: transparent;
}

.insights-metric-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  background: transparent;
}

.insights-metric-value {
  font-size: var(--qmt-font-size-5xl, 40px);
  font-weight: 500;
  line-height: 44px;
  letter-spacing: 0;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.insights-trend-arrow {
  margin-top: 4px;
  color: var(--insight-accent);
  flex-shrink: 0;
  transition: color 0.25s ease;
}

.insights-headline {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 500;
  line-height: 24px;
  letter-spacing: 0;
  color: var(--alias-color-text-secondary, #404040);
}

.insights-highlight {
  color: var(--insight-accent-text);
  font-weight: 500;
  transition: color 0.25s ease;
}

.insights-headline-tail {
  color: var(--alias-color-text-secondary, #404040);
}

.insights-description {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.insights-empty {
  flex: 1;
  display: flex;
  align-items: center;
  min-height: 160px;
}

/* Carousel Footer */
.insights-footer {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 4px;
}

.insights-nav-btn {
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 9999px;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.insights-nav-btn:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.insights-segments {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
}

.insights-segment {
  position: relative;
  flex: 1;
  height: 14px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  display: flex;
  align-items: center;
}

.insights-segment::before {
  content: '';
  display: block;
  width: 100%;
  height: 3px;
  border-radius: 9999px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
  transition: background-color 0.15s ease;
}

.insights-segment:hover::before {
  background-color: var(--alias-color-border-primary, #d4d4d4);
}

.insights-segment-fill {
  position: absolute;
  left: 0;
  top: 50%;
  height: 3px;
  width: 0;
  border-radius: 9999px;
  transform: translateY(-50%);
  background-color: var(--alias-color-icon-brand, #0b529c);
  pointer-events: none;
}

.insights-segment-fill.is-complete {
  width: 100%;
  opacity: 0.32;
}

.insights-segment-fill.is-animating {
  animation-name: insightProgressFill;
  animation-timing-function: linear;
  animation-fill-mode: forwards;
}

.insights-segment-fill:not(.is-animating):not(.is-complete) {
  width: 100%;
}

.insights-segment-fill.is-paused {
  animation-play-state: paused;
}

@keyframes insightProgressFill {
  from {
    width: 0%;
  }
  to {
    width: 100%;
  }
}

/* Smooth Slide Transitions */
.insight-slide-next-enter-active,
.insight-slide-next-leave-active,
.insight-slide-prev-enter-active,
.insight-slide-prev-leave-active {
  transition: opacity 0.26s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.insight-slide-next-enter-from {
  opacity: 0;
  transform: translateX(14px);
}
.insight-slide-next-leave-to {
  opacity: 0;
  transform: translateX(-14px);
}

.insight-slide-prev-enter-from {
  opacity: 0;
  transform: translateX(-14px);
}
.insight-slide-prev-leave-to {
  opacity: 0;
  transform: translateX(14px);
}

@media (prefers-reduced-motion: reduce) {
  .insight-slide-next-enter-active,
  .insight-slide-next-leave-active,
  .insight-slide-prev-enter-active,
  .insight-slide-prev-leave-active {
    transition: none;
  }
  .insights-segment-fill.is-animating {
    animation: none;
    width: 100%;
  }
}
</style>
