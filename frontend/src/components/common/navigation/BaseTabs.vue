<!--
  ══════════════════════════════════════════════════════════════════════════════
  AUTHORITATIVE ARCHITECTURAL CONTRACT FOR AGENTS & DEVELOPERS:
  1. TABULAR SEPARATION FOR 1:N LINES: Whenever an entity creation form includes related
     lines, child schemas, or 1:N associations (e.g. PurchaseMethodThreshold, ProcurementUnitMember),
     NEVER place them on the same page below the master card.
  2. DEDICATED TABS: Use primary capsule tabs (default rounded/pill):
     - Tab 1: Master entity parameters ([Entity] Details)
     - Tab 2+: Child rosters / line items using <DynamicSubTable />
  3. REACTIVE COUNTERS: Always pass reactive numeric counts via the tab's `count` prop
     so they render as QMT badges — NEVER place numbers in parentheses/brackets inside `label`.
  4. VALIDATION ROUTE-BACK: If Tab 1 validation fails while on Tab 2, switch activeTab to Tab 1.
  ══════════════════════════════════════════════════════════════════════════════
-->
<script setup lang="ts" generic="T extends string | number">
import { computed, nextTick, onActivated, onMounted, onUnmounted, ref, watch, type Component } from 'vue';
import BaseBadge, { type BadgeColor } from '../ui/BaseBadge.vue';
import { useCardBleed } from '../../../composables/useCardBleed';

export type TabType = 'rounded' | 'underline' | 'segmented' | 'button' | 'outline';
export type TabColor = 'light' | 'brand';
export type TabSize = 'sm' | 'md' | 'lg';
export type TabOrientation = 'horizontal' | 'vertical';

export interface BaseTabItem<IdType = string | number> {
  id: IdType;
  label: string;
  icon?: Component;
  count?: number | string;
  /** Optional semantic BaseBadge color override (e.g. 'warning' for items needing attention). Renders pill-color when inactive and solid when active. */
  countColor?: BadgeColor;
  badge?: string;
  badgeVariant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'primary';
  disabled?: boolean;
  tooltip?: string;
  customClass?: string;
}

// Backwards-compatible alias for existing views
export type TabItem<IdType = string> = BaseTabItem<IdType>;

const props = withDefaults(
  defineProps<{
    /** Currently active tab id (use with v-model). */
    modelValue: T;
    /** Tabs to render. `icon` is an optional component. */
    tabs: BaseTabItem<T>[];
    /** 
     * Tab variant type matching QMT Library:
     * - `rounded` (Primary Tab: Figma Node 5603:2799 - pill bar with white pill active item)
     * - `underline` (Secondary Tab: Figma Node 5578:110 - bottom border with blue accent)
     * - `segmented` (Figma Node 5578:316 - 8px radius pill bar)
     * - `button` (Figma Node 5578:180 - standalone pill buttons)
     * - `outline` (Figma Node 5578:452 - stroked outline tabs)
     */
    type?: TabType;
    /** Color scheme. `light` (default for rounded/segmented) or `brand` (#0b529c, default for underline). */
    color?: TabColor;
    /** Visual size. `sm` (36px standard default), `md` (40px), `lg` (44px). */
    size?: TabSize;
    /** Orientation: `horizontal` (default) or `vertical`. */
    orientation?: TabOrientation;
    /** Whether tabs expand to fill 100% width. */
    fullWidth?: boolean;
    /** Whether to show count badges on tabs. Defaults to true. */
    showCount?: boolean;
  }>(),
  {
    type: 'rounded',
    color: undefined,
    size: 'sm',
    orientation: 'horizontal',
    fullWidth: false,
    showCount: true
  }
);

// Effective color: default to 'brand' for underline, 'light' for rounded/segmented/button/outline
const effectiveColor = computed<TabColor>(() => {
  if (props.color) return props.color;
  return props.type === 'underline' ? 'brand' : 'light';
});

const resolveTabBadgeColor = (tab: BaseTabItem<T>): BadgeColor | null => {
  if (tab.countColor) return tab.countColor;
  switch (tab.badgeVariant) {
    case 'warning':
      return 'warning';
    case 'danger':
      return 'error';
    case 'success':
      return 'success';
    case 'info':
      return 'blue';
    case 'primary':
      return 'primary';
    default:
      return null;
  }
};

const emit = defineEmits<{
  'update:modelValue': [value: T];
  'tab-click': [tab: BaseTabItem<T>];
}>();

const tabsBarRef = ref<HTMLElement | null>(null);
const pillRect = ref<{ left: number; top: number; width: number; height: number } | null>(null);
const pillReady = ref(false);
let pillResizeObserver: ResizeObserver | null = null;

/** Keeps the active tab visible inside a bar that is narrower than its tabs. Never scrolls the page. */
const revealActiveTab = () => {
  const bar = tabsBarRef.value;
  const active = bar?.querySelector<HTMLElement>('.qmt-tab.active');
  if (!bar || !active || bar.scrollWidth <= bar.clientWidth) return;
  const start = active.offsetLeft - 3;
  const end = active.offsetLeft + active.offsetWidth + 3;
  if (start < bar.scrollLeft) bar.scrollLeft = start;
  else if (end > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = end - bar.clientWidth;
};

/** There is no scrollbar, so a mouse wheel moves the tabs sideways. */
const onTabsWheel = (event: WheelEvent) => {
  const bar = tabsBarRef.value;
  if (!bar || props.type === 'underline' || props.orientation !== 'horizontal') return;
  if (bar.scrollWidth <= bar.clientWidth || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
  const before = bar.scrollLeft;
  bar.scrollLeft += event.deltaY;
  if (bar.scrollLeft !== before) event.preventDefault();
};

const measureSlidingPill = () => {
  const container = tabsBarRef.value;
  if (!container || props.type !== 'rounded') {
    pillRect.value = null;
    pillReady.value = false;
    return;
  }
  const activeEl = container.querySelector<HTMLElement>('.qmt-tab--rounded.active');
  if (!activeEl) {
    pillRect.value = null;
    pillReady.value = false;
    return;
  }
  pillRect.value = {
    left: activeEl.offsetLeft,
    top: activeEl.offsetTop,
    width: activeEl.offsetWidth,
    height: activeEl.offsetHeight
  };
  if (!pillReady.value) {
    requestAnimationFrame(() => {
      pillReady.value = true;
    });
  }
};

const activePillStyle = computed(() => {
  if (!pillRect.value) return undefined;
  return {
    width: `${pillRect.value.width}px`,
    height: `${pillRect.value.height}px`,
    transform: `translate3d(${pillRect.value.left}px, ${pillRect.value.top}px, 0)`
  };
});

onMounted(() => {
  if (typeof ResizeObserver !== 'undefined' && tabsBarRef.value) {
    pillResizeObserver = new ResizeObserver(measureSlidingPill);
    pillResizeObserver.observe(tabsBarRef.value);
  }
  nextTick(() => {
    measureSlidingPill();
    revealActiveTab();
  });
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(measureSlidingPill).catch(() => {});
  }
});

onActivated(() => {
  nextTick(measureSlidingPill);
});

onUnmounted(() => {
  if (pillResizeObserver) {
    pillResizeObserver.disconnect();
    pillResizeObserver = null;
  }
});

watch(
  () => [props.modelValue, props.tabs, props.size, props.type, props.fullWidth, props.orientation],
  () => {
    nextTick(() => {
      measureSlidingPill();
      revealActiveTab();
    });
  },
  { deep: true }
);

const { bleedLeft, bleedRight } = useCardBleed(
  tabsBarRef,
  () => props.type === 'underline' && props.orientation === 'horizontal'
);
const containerInlineStyle = computed(() =>
  props.type === 'underline' && props.orientation === 'horizontal'
    ? {
        '--qmt-tab-bleed-left': `${bleedLeft.value}px`,
        '--qmt-tab-bleed-right': `${bleedRight.value}px`
      }
    : undefined
);

const handleTabClick = (tab: BaseTabItem<T>) => {
  if (!tab.disabled) {
    emit('update:modelValue', tab.id);
    emit('tab-click', tab);
  }
};
// A zero count shows no badge; badges appear from 1 upwards
const hasCount = (count?: number | string) => count !== undefined && count !== 0 && count !== '0';
</script>

<template>
  <div
    class="qmt-tabs-wrapper"
    :class="{ 'qmt-tabs-wrapper--full': fullWidth || (type === 'underline' && orientation === 'horizontal') }"
  >
    <!-- Optional Prefix Slot -->
    <slot name="prefix" />

    <!-- Main Tab Bar -->
    <div
      ref="tabsBarRef"
      @wheel="onTabsWheel"
      :class="[
        'qmt-tabs',
        `qmt-tabs--${type}`,
        `qmt-tabs--${size}`,
        `qmt-tabs--${effectiveColor}`,
        `qmt-tabs--${orientation}`,
        {
          'qmt-tabs--full': fullWidth,
          'has-sliding-pill': type === 'rounded' && Boolean(activePillStyle)
        }
      ]"
      :style="containerInlineStyle"
      role="tablist"
      :aria-orientation="orientation"
    >
      <!-- Sliding Active Pill Backdrop for Primary Rounded Tabs -->
      <div
        v-if="type === 'rounded' && activePillStyle"
        :class="[
          'qmt-tab-sliding-pill',
          `is-${effectiveColor}`,
          { 'is-animated': pillReady }
        ]"
        :style="activePillStyle"
        aria-hidden="true"
      />

      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        role="tab"
        :aria-selected="modelValue === tab.id"
        :disabled="tab.disabled"
        :title="tab.tooltip"
        :class="[
          'qmt-tab',
          `qmt-tab--${type}`,
          `qmt-tab--${size}`,
          `qmt-tab--${effectiveColor}`,
          `qmt-tab--${orientation}`,
          tab.customClass,
          { 
            active: modelValue === tab.id,
            'is-disabled': tab.disabled,
            'flex-1': fullWidth
          }
        ]"
        @click="handleTabClick(tab)"
      >
        <!-- Custom Tab Scoped Slot -->
        <slot name="tab" :tab="tab" :isActive="modelValue === tab.id">
          <!-- Leading Icon -->
          <component
            :is="tab.icon"
            v-if="tab.icon"
            :size="size === 'sm' ? 16 : size === 'lg' ? 20 : 18"
            class="qmt-tab__icon"
          />

          <!-- Label -->
          <span class="qmt-tab__label">{{ tab.label }}</span>

          <!-- Count Badge (Authoritative QMT BaseBadge for semantic/attention states, matching UnderlineTabs) -->
          <BaseBadge
            v-if="showCount && hasCount(tab.count) && resolveTabBadgeColor(tab)"
            size="sm"
            :type="modelValue === tab.id ? 'solid' : 'pill-color'"
            :color="resolveTabBadgeColor(tab)!"
            class="qmt-tab__native-badge"
          >
            {{ tab.count }}
          </BaseBadge>
          <span
            v-else-if="showCount && hasCount(tab.count)"
            :class="[
              'qmt-tab__count',
              { 'count-active': modelValue === tab.id }
            ]"
          >
            {{ tab.count }}
          </span>

          <!-- Text Badge -->
          <span 
            v-if="tab.badge" 
            :class="[
              'qmt-tab__badge',
              `badge-variant-${tab.badgeVariant || 'primary'}`
            ]"
          >
            {{ tab.badge }}
          </span>
        </slot>

        <!-- Underline active indicator for underline type -->
        <div 
          v-if="type === 'underline' && modelValue === tab.id" 
          class="qmt-tab__underline-indicator" 
        />
      </button>
    </div>

    <!-- Optional Suffix Slot -->
    <slot name="suffix" />
  </div>
</template>

<style scoped>
/* QMT Tabs Base Wrapper & Containers */
.qmt-tabs-wrapper {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  font-family: var(--qmt-font-family-sans);
}

.qmt-tabs-wrapper--full {
  display: flex;
  width: 100%;
}

.qmt-tabs {
  display: inline-flex;
  align-items: center;
  position: relative;
  user-select: none;
  box-sizing: border-box;
}

.qmt-tabs--vertical {
  flex-direction: column;
  align-items: stretch;
}

.qmt-tabs--full {
  display: flex;
  width: 100%;
}

/* ══════════════════════════════════════════════════════════════════
   1. PRIMARY TAB: Type Rounded (Figma Node 5603:2799 — Refined Capsule)
   - Track: color/background/secondary (#F5F5F5) + 1px #E5E5E5 border + 3px inset
   - Inactive: #737373 Medium (500), subtle hover tint (#404040)
   - Active: Sliding crisp white pill (#FFFFFF) with subtle border & elevation
   ══════════════════════════════════════════════════════════════════ */
.qmt-tabs--rounded {
  background-color: var(--qmt-tab-rounded-list-bg, var(--alias-color-background-secondary, #f5f5f5));
  border: 1px solid var(--qmt-tab-rounded-list-border, var(--alias-color-border-subtle, #e5e5e5));
  border-radius: var(--qmt-tab-rounded-list-radius, 9999px);
  padding: 3px;
  gap: 2px;
  box-sizing: border-box;
}

.qmt-tabs--rounded.qmt-tabs--vertical {
  border-radius: 16px;
}

.qmt-tab-sliding-pill {
  position: absolute;
  top: 0;
  left: 0;
  border-radius: var(--qmt-tab-rounded-radius, 9999px);
  pointer-events: none;
  z-index: 0;
  box-sizing: border-box;
}

.qmt-tab-sliding-pill.is-animated {
  transition:
    transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1),
    width 200ms cubic-bezier(0.2, 0.8, 0.2, 1),
    height 200ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

@media (prefers-reduced-motion: reduce) {
  .qmt-tab-sliding-pill.is-animated {
    transition: none;
  }
}

.qmt-tab-sliding-pill.is-light {
  background-color: var(--qmt-tab-segmented-current-bg, var(--alias-color-background-surface-elevated, #ffffff));
  border: 1px solid var(--qmt-tab-rounded-border-current, var(--alias-color-border-subtle, #e5e5e5));
  box-shadow:
    0px 1px 2px rgba(10, 13, 18, 0.06),
    0px 1px 1px rgba(10, 13, 18, 0.04);
}

.qmt-tab-sliding-pill.is-brand {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  border: 1px solid var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0px 1px 3px rgba(11, 82, 156, 0.24);
}

.qmt-tab--rounded {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--qmt-tab-rounded-radius, 9999px);
  border: 1px solid transparent;
  background-color: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.15s ease, background-color 0.15s ease;
  outline: none;
  box-sizing: border-box;
}

.qmt-tab--rounded.qmt-tab--sm {
  height: 32px;
  padding: 0 12px;
  gap: 6px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 18px;
}

.qmt-tab--rounded.qmt-tab--md {
  height: 36px;
  padding: 0 14px;
  gap: 7px;
  font-size: 13px;
  line-height: 18px;
}

.qmt-tab--rounded.qmt-tab--lg {
  height: 40px;
  padding: 0 16px;
  gap: 8px;
  font-size: 14px;
  line-height: 20px;
}

.qmt-tab--rounded:hover:not(.active):not(.is-disabled) {
  color: var(--alias-color-text-secondary, #404040);
  background-color: rgba(10, 13, 18, 0.045);
}

:global([data-theme="dark"]) .qmt-tab--rounded:hover:not(.active):not(.is-disabled) {
  background-color: rgba(255, 255, 255, 0.06);
}

.qmt-tab--rounded.active.qmt-tab--light {
  color: var(--qmt-tab-light-fg-current, var(--alias-color-text-secondary, #404040));
  font-weight: 600;
}

.qmt-tab--rounded.active.qmt-tab--brand {
  color: #ffffff;
  font-weight: 600;
}

.qmt-tabs--rounded:not(.has-sliding-pill) .qmt-tab--rounded.active.qmt-tab--light {
  background-color: var(--qmt-tab-segmented-current-bg, var(--alias-color-background-surface-elevated, #ffffff));
  border-color: var(--qmt-tab-rounded-border-current, var(--alias-color-border-subtle, #e5e5e5));
  box-shadow:
    0px 1px 2px rgba(10, 13, 18, 0.06),
    0px 1px 1px rgba(10, 13, 18, 0.04);
}

.qmt-tabs--rounded:not(.has-sliding-pill) .qmt-tab--rounded.active.qmt-tab--brand {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0px 1px 3px rgba(11, 82, 156, 0.24);
}

/* ══════════════════════════════════════════════════════════════════
   2. SECONDARY TAB: Type Underline (Transparent, Full-Width Baseline)
   - Full-width subtle baseline across container
   - Active: transparent background, primary brand text & 2px primary underline
   - Inactive: #737373 text, hover #404040 without background fill
   ══════════════════════════════════════════════════════════════════ */
.qmt-tabs--underline {
  gap: var(--qmt-tab-gap, 4px);
  width: 100%;
  border-bottom: none;
}

.qmt-tabs--underline:not(.qmt-tabs--vertical)::before {
  content: '';
  position: absolute;
  left: calc(-1 * var(--qmt-tab-bleed-left, 0px));
  right: calc(-1 * var(--qmt-tab-bleed-right, 0px));
  bottom: 0;
  height: 1px;
  background-color: var(--qmt-tab-border-color, var(--alias-color-border-subtle, #e5e5e5));
  z-index: 1;
  pointer-events: none;
}

.qmt-tabs--underline.qmt-tabs--vertical {
  width: auto;
  border-bottom: none;
  border-right: 1px solid var(--qmt-tab-border-color, var(--alias-color-border-subtle, #e5e5e5));
}

.qmt-tab--underline {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--qmt-tab-gap, 8px);
  border: none;
  background: transparent;
  color: var(--qmt-tab-fg, var(--alias-color-text-tertiary, #737373));
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  border-radius: 0;
  transition: color 0.15s ease;
  outline: none;
}

.qmt-tab--underline.qmt-tab--sm {
  height: var(--qmt-tab-sm-height, 34px);
  padding: 0 var(--qmt-tab-sm-padding-x, 12px);
  font-size: var(--qmt-alias-font-size-sm, 13px);
  line-height: var(--qmt-alias-line-height-sm, 18px);
}

.qmt-tab--underline.qmt-tab--md {
  height: var(--qmt-tab-md-height, 36px);
  padding: 0 var(--qmt-tab-md-padding-x, 14px);
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-line-height-sm, 18px);
}

.qmt-tab--underline.qmt-tab--lg {
  height: var(--qmt-tab-lg-height, 40px);
  padding: 0 var(--qmt-tab-lg-padding-x, 16px);
  font-size: var(--qmt-font-size-md, 14px);
  line-height: var(--qmt-line-height-md, 20px);
}

.qmt-tab--underline:hover:not(.is-disabled) {
  background-color: transparent;
  color: var(--qmt-tab-fg-hover, var(--alias-color-text-secondary, #404040));
}

.qmt-tab--underline.qmt-tab--brand.active,
.qmt-tab--underline.qmt-tab--light.active {
  background-color: transparent;
  color: var(--qmt-tab-brand-fg-current, var(--alias-color-text-brand-primary, #0b529c));
}

.qmt-tab__underline-indicator {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 2px;
  background-color: var(--qmt-tab-brand-indicator, var(--alias-color-text-brand-primary, #0b529c));
  border-radius: 2px 2px 0 0;
  z-index: 2;
}

.qmt-tabs--vertical .qmt-tab__underline-indicator {
  bottom: 0;
  top: 0;
  left: auto;
  right: 0;
  width: 2px;
  height: 100%;
  border-radius: 2px 0 0 2px;
}

.qmt-tab--light .qmt-tab__underline-indicator {
  background-color: var(--qmt-tab-brand-indicator, var(--alias-color-text-brand-primary, #0b529c));
}

/* ══════════════════════════════════════════════════════════════════
   3. TYPE: Segmented Control (Figma Node 5578:316)
   - 8px radius list container with color/background/secondary (#F5F5F5) bg
   - Stroke / Outline: color/border/subtle (1px solid #E5E5E5)
   - Active: White rect with 6px radius, subtle shadow
   ══════════════════════════════════════════════════════════════════ */
.qmt-tabs--segmented {
  background-color: var(--qmt-tab-segmented-list-bg, var(--alias-color-background-secondary, #f5f5f5));
  border: 1px solid var(--qmt-tab-segmented-list-border, var(--alias-color-border-subtle, #e5e5e5));
  border-radius: var(--qmt-tab-list-radius, 8px);
  padding: var(--qmt-tab-list-padding, 4px);
  gap: var(--qmt-tab-list-gap, 4px);
  box-sizing: border-box;
}

.qmt-tab--segmented {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: 6px;
  border: none;
  background-color: transparent;
  color: var(--qmt-tab-segmented-fg, #404040);
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease-in-out;
  outline: none;
}

.qmt-tab--segmented.qmt-tab--sm {
  height: var(--qmt-tab-sm-height, 34px);
  padding: 0 var(--qmt-tab-sm-padding-x, 12px);
  font-size: var(--qmt-font-size-sm, 13px);
}

.qmt-tab--segmented.qmt-tab--md {
  height: var(--qmt-tab-md-height, 36px);
  padding: 0 var(--qmt-tab-md-padding-x, 14px);
  font-size: var(--qmt-font-size-sm, 13px);
}

.qmt-tab--segmented.qmt-tab--lg {
  height: var(--qmt-tab-lg-height, 40px);
  padding: 0 var(--qmt-tab-lg-padding-x, 16px);
  font-size: var(--qmt-font-size-md, 14px);
}

.qmt-tab--segmented:hover:not(.active):not(.is-disabled) {
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.qmt-tab--segmented.active.qmt-tab--light {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
  box-shadow: 0px 1px 1px rgba(10, 13, 18, 0.06), 0px 1px 1.5px rgba(10, 13, 18, 0.1);
}

.qmt-tab--segmented.active.qmt-tab--brand {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
  box-shadow: 0px 1px 2px rgba(11, 82, 156, 0.2);
}

/* ══════════════════════════════════════════════════════════════════
   4. TYPE: Button Tabs (Figma Node 5578:180)
   - Transparent list container with gap 4px
   - Active: #F5F5F5 bg with #404040 text (Light) or #0B529C with white (Brand)
   ══════════════════════════════════════════════════════════════════ */
.qmt-tabs--button {
  gap: var(--qmt-tab-list-gap, 4px);
  background-color: transparent;
}

.qmt-tab--button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: var(--qmt-tab-radius, 8px);
  border: 1px solid transparent;
  background-color: transparent;
  color: var(--qmt-tab-fg, #737373);
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease-in-out;
  outline: none;
}

.qmt-tab--button.qmt-tab--sm {
  height: var(--qmt-tab-sm-height, 34px);
  padding: 0 var(--qmt-tab-sm-padding-x, 12px);
  font-size: var(--qmt-font-size-sm, 13px);
}

.qmt-tab--button.qmt-tab--md {
  height: var(--qmt-tab-md-height, 36px);
  padding: 0 var(--qmt-tab-md-padding-x, 14px);
  font-size: var(--qmt-font-size-sm, 13px);
}

.qmt-tab--button.qmt-tab--lg {
  height: var(--qmt-tab-lg-height, 40px);
  padding: 0 var(--qmt-tab-lg-padding-x, 16px);
  font-size: var(--qmt-font-size-md, 14px);
}

.qmt-tab--button:hover:not(.active):not(.is-disabled) {
  background-color: var(--qmt-tab-bg-hover, #f5f5f5);
  color: var(--qmt-tab-fg-hover, #404040);
}

.qmt-tab--button.active.qmt-tab--light {
  background-color: var(--qmt-tab-light-bg-current, #f5f5f5);
  color: var(--qmt-tab-light-fg-current, #404040);
}

.qmt-tab--button.active.qmt-tab--brand {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
}

/* ══════════════════════════════════════════════════════════════════
   5. TYPE: Outline Tabs (Figma Node 5578:452)
   - Transparent list container with gap 4px
   - Active: White bg with 1px border (#D4D4D4 for Light, #0B529C for Brand)
   ══════════════════════════════════════════════════════════════════ */
.qmt-tabs--outline {
  gap: var(--qmt-tab-list-gap, 4px);
  background-color: transparent;
}

.qmt-tab--outline {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: var(--qmt-tab-radius, 8px);
  border: 1px solid transparent;
  background-color: transparent;
  color: var(--qmt-tab-fg, #737373);
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease-in-out;
  outline: none;
}

.qmt-tab--outline.qmt-tab--sm {
  height: var(--qmt-tab-sm-height, 34px);
  padding: 0 var(--qmt-tab-sm-padding-x, 12px);
  font-size: var(--qmt-font-size-sm, 13px);
}

.qmt-tab--outline.qmt-tab--md {
  height: var(--qmt-tab-md-height, 36px);
  padding: 0 var(--qmt-tab-md-padding-x, 14px);
  font-size: var(--qmt-font-size-sm, 13px);
}

.qmt-tab--outline.qmt-tab--lg {
  height: var(--qmt-tab-lg-height, 40px);
  padding: 0 var(--qmt-tab-lg-padding-x, 16px);
  font-size: var(--qmt-font-size-md, 14px);
}

.qmt-tab--outline:hover:not(.active):not(.is-disabled) {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-tab--outline.active.qmt-tab--light {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-color: var(--qmt-tab-outline-border, #d4d4d4);
  color: var(--alias-color-text-secondary, #404040);
  box-shadow: 0 1px 2px rgba(10, 13, 18, 0.05);
}

.qmt-tab--outline.active.qmt-tab--brand {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-color: var(--qmt-tab-outline-border-brand, #0b529c);
  color: var(--alias-color-text-brand-primary, #0b529c);
  box-shadow: 0 1px 2px rgba(11, 82, 156, 0.1);
}

/* ══════════════════════════════════════════════════════════════════
   Common Shared Elements (Icons, Badges, Count, Disabled)
   ══════════════════════════════════════════════════════════════════ */
.qmt-tab.is-disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.qmt-tab__icon {
  color: currentColor;
  flex-shrink: 0;
}

.qmt-tab__label {
  font-family: inherit;
  font-weight: inherit;
  white-space: nowrap;
}

.qmt-tab__native-badge {
  flex-shrink: 0;
}

/* Count Badge */
.qmt-tab__count {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  padding: 1px 7px;
  border-radius: 9999px;
  line-height: 16px;
  min-width: 20px;
  text-align: center;
  transition: all 0.15s ease-in-out;
  display: inline-block;
}

/* Count badges on rounded / segmented tabs */
.qmt-tab--rounded .qmt-tab__count {
  background-color: rgba(115, 115, 115, 0.12);
  color: var(--alias-color-text-tertiary, #737373);
}

.qmt-tab--rounded:hover:not(.active):not(.is-disabled) .qmt-tab__count {
  color: var(--alias-color-text-secondary, #404040);
}

:global([data-theme="dark"]) .qmt-tab--rounded .qmt-tab__count {
  background-color: rgba(255, 255, 255, 0.1);
}

.qmt-tab--segmented .qmt-tab__count {
  background-color: var(--qmt-tab-count-bg, rgba(255, 255, 255, 0.65));
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-tab__count.count-variant-warning {
  background-color: var(--alias-color-background-warning-subtle, #fef3c6) !important;
  color: var(--alias-color-text-warning, #bb4d00) !important;
}

.qmt-tab__count.count-variant-success {
  background-color: var(--alias-color-background-success-subtle, #d0fae5) !important;
  color: var(--alias-color-text-success, #007a55) !important;
}

.qmt-tab__count.count-variant-danger {
  background-color: var(--alias-color-background-error-subtle, #ffe2e2) !important;
  color: var(--alias-color-text-error, #c10007) !important;
}

.qmt-tab__count.count-variant-primary {
  background-color: var(--alias-color-background-brand-blue-subtle, #e1eefd) !important;
  color: var(--alias-color-text-brand-primary, #0b529c) !important;
}

.qmt-tab--rounded.active.qmt-tab--light .qmt-tab__count,
.qmt-tab--segmented.active.qmt-tab--light .qmt-tab__count {
  background-color: var(--alias-color-background-secondary, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-tab--rounded.active.qmt-tab--brand .qmt-tab__count,
.qmt-tab--segmented.active.qmt-tab--brand .qmt-tab__count {
  background-color: rgba(255, 255, 255, 0.22);
  color: #ffffff;
}

/* Count badges on underline tabs */
.qmt-tab--underline .qmt-tab__count {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-tertiary, #737373);
}

.qmt-tab--underline.active.qmt-tab--brand .qmt-tab__count {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  color: #ffffff;
}

.qmt-tab--underline.active.qmt-tab--light .qmt-tab__count {
  background-color: var(--alias-color-text-secondary, #404040);
  color: #ffffff;
}

/* Text Badges */
.qmt-tab__badge {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
  text-transform: uppercase;
  letter-spacing: 0;
}

.badge-variant-primary {
  background-color: var(--alias-color-background-brand-blue-subtle, #e1eefd);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.badge-variant-success {
  background-color: var(--alias-color-background-success-subtle, #d0fae5);
  color: var(--alias-color-text-success, #007a55);
}

.badge-variant-warning {
  background-color: var(--alias-color-background-warning-subtle, #fef3c6);
  color: var(--alias-color-text-warning, #bb4d00);
}

.badge-variant-danger {
  background-color: var(--alias-color-background-error-subtle, #ffe2e2);
  color: var(--alias-color-text-error, #c10007);
}

.badge-variant-info {
  background-color: var(--alias-color-background-info-surface, #f0f9ff);
  color: var(--alias-color-text-info, #0069a8);
}

/* Pill bars keep their background and scroll their tabs inside it, with no scrollbar */
.qmt-tabs-wrapper {
  max-width: 100%;
  min-width: 0;
}
.qmt-tabs--rounded.qmt-tabs--horizontal,
.qmt-tabs--segmented.qmt-tabs--horizontal {
  max-width: 100%;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}
.qmt-tabs--rounded.qmt-tabs--horizontal::-webkit-scrollbar,
.qmt-tabs--segmented.qmt-tabs--horizontal::-webkit-scrollbar {
  display: none;
}
.qmt-tabs--rounded.qmt-tabs--horizontal > .qmt-tab,
.qmt-tabs--segmented.qmt-tabs--horizontal > .qmt-tab {
  flex-shrink: 0;
}

@media (max-width: 768px) {
  .qmt-tabs-wrapper {
    max-width: 100%;
    overflow-x: auto;
    scrollbar-width: none;
    -ms-overflow-style: none;
    -webkit-overflow-scrolling: touch;
  }

  .qmt-tabs-wrapper::-webkit-scrollbar {
    display: none;
  }

  .qmt-tabs {
    max-width: 100%;
  }

  .qmt-tab--rounded.qmt-tab--sm {
    height: 30px;
    padding: 0 10px;
    font-size: 12px;
    gap: 5px;
  }

  .qmt-tab--rounded.qmt-tab--md {
    height: 32px;
    padding: 0 11px;
    font-size: var(--qmt-font-size-sm, 13px);
    gap: 6px;
  }

  .qmt-tab--rounded.qmt-tab--lg {
    height: 34px;
    padding: 0 12px;
    font-size: 13px;
  }

  .qmt-tab--underline.qmt-tab--sm,
  .qmt-tab--underline.qmt-tab--md {
    height: 32px;
    padding: 0 10px;
    font-size: var(--qmt-font-size-sm, 13px);
    gap: 6px;
  }

  .qmt-tab__count {
    font-size: 10.5px;
    padding: 0 6px;
    line-height: 15px;
    min-width: 18px;
  }
}
</style>
