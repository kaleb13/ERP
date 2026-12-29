<!--
  Authoritative QMT Metric Card Component (Figma 6239:802)
  ===================================================================
  WHEN TO USE (SCENARIOS & PLACES):
  - Dashboard KPI summary cards (Procurement Dashboard, Stock Summary, HR KPIs).
  - Directory listing top summary rows (`4-up` grid).
  - Profile / detail inspection metric strips and telemetry widgets.

  FIGMA VARIANTS & PROPERTIES (6239:802):
  - `size`: `'Small' | 'Medium' | 'Large'` (also accepts `'sm' | 'md' | 'lg'`; default `'Small'`)
  - `state`: `'Default' | 'Hover' | 'Focused' | 'Loading' | 'Empty' | 'Error'` (default `'Default'`)
  - All boolean toggles default to `false` (Simple preset: label + value).
    * `leadingIcon` / `trailingIcon` with `icon` & `iconTone`
    * `showHelp` (+ `helpText`), `showMenu`
    * `showUnit` (+ `unit`), `showStatus` (+ `statusLabel`, `statusColor`, `statusDot`)
    * `showSupportingText` (+ `supportingText`)
    * `showChange` (+ `change`, `direction`, `sentiment`, `changeStyle`, `showChangeValue`, `comparison`)
    * `showSparkline` (+ `sparklinePoints`)
    * `showPrevious` (+ `previousLabel`, `previousValue`)
    * `showProgress` (+ `progress`, `progressCaption`)
    * `showTimestamp` (+ `time`, `dateTime`, `freshness`)
    * `showFooter` (+ `footerAction`)
    * `noDataText`, `errorMessage`, `clickable`
  - Also bridges legacy ERP props (`subtext`, `trend`, `trendType`) cleanly when explicit Figma booleans are omitted.
-->
<script setup lang="ts">
import type { Component } from 'vue';
import { computed, useAttrs, useId } from 'vue';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Banknote,
  BarChart3,
  CheckCircle2,
  Clock,
  HelpCircle,
  MoreVertical,
  RefreshCw,
  ShieldCheck
} from 'lucide-vue-next';
import BaseBadge, { type BadgeColor } from './BaseBadge.vue';
import BaseButton from './BaseButton.vue';
import MoneyValue from './MoneyValue.vue';
import { splitCurrencyValue } from '../../../utils/currencyFormat';

export type MetricCardSize = 'Small' | 'Medium' | 'Large' | 'sm' | 'md' | 'lg';
export type MetricCardState = 'Default' | 'Hover' | 'Focused' | 'Loading' | 'Empty' | 'Error';
export type MetricCardIconTone = 'brand' | 'success' | 'warning' | 'error' | 'info' | 'gray' | 'indigo' | 'purple';
export type MetricCardDirection = 'Up' | 'Down' | 'None' | 'up' | 'down' | 'none';
export type MetricCardSentiment =
  | 'Positive'
  | 'Negative'
  | 'Warning'
  | 'Neutral'
  | 'positive'
  | 'negative'
  | 'warning'
  | 'neutral';
export type MetricCardChangeStyle = 'Text' | 'Badge' | 'text' | 'badge';
export type MetricCardFreshness = 'Current' | 'Stale' | 'current' | 'stale';

defineOptions({
  inheritAttrs: false
});

const props = withDefaults(
  defineProps<{
    size?: MetricCardSize;
    state?: MetricCardState;
    clickable?: boolean;
    /** For a card that filters the table below it: true while its rows are shown. */
    selected?: boolean;
    label?: string;
    value?: string | number;
    leadingIcon?: boolean;
    trailingIcon?: boolean;
    icon?: Component;
    iconTone?: MetricCardIconTone;
    showHelp?: boolean;
    helpText?: string;
    showMenu?: boolean;
    showUnit?: boolean;
    unit?: string;
    showStatus?: boolean;
    statusLabel?: string;
    statusColor?: BadgeColor;
    statusDot?: boolean;
    showSupportingText?: boolean;
    supportingText?: string;
    subtext?: string;
    showChange?: boolean;
    change?: string;
    trend?: string;
    direction?: MetricCardDirection;
    sentiment?: MetricCardSentiment;
    trendType?: 'up' | 'down' | 'neutral';
    changeStyle?: MetricCardChangeStyle;
    showChangeValue?: boolean;
    comparison?: string;
    showSparkline?: boolean;
    sparklinePoints?: number[];
    showPrevious?: boolean;
    previousLabel?: string;
    previousValue?: string | number;
    showProgress?: boolean;
    progress?: number;
    progressCaption?: string;
    showTimestamp?: boolean;
    time?: string;
    dateTime?: string;
    freshness?: MetricCardFreshness;
    showFooter?: boolean;
    footerAction?: string;
    noDataText?: string;
    errorMessage?: string;
  }>(),
  {
    size: 'Small',
    state: 'Default',
    clickable: false,
    selected: undefined,
    label: 'Monthly revenue',
    value: 'ETB 850K',
    leadingIcon: false,
    trailingIcon: false,
    icon: undefined,
    iconTone: undefined,
    showHelp: false,
    helpText: '',
    showMenu: false,
    showUnit: false,
    unit: 'achieved',
    showStatus: false,
    statusLabel: 'On track',
    statusColor: 'success',
    statusDot: true,
    showSupportingText: undefined,
    supportingText: undefined,
    subtext: '',
    showChange: undefined,
    change: undefined,
    trend: '',
    direction: undefined,
    sentiment: undefined,
    trendType: undefined,
    changeStyle: 'Text',
    showChangeValue: true,
    comparison: undefined,
    showSparkline: false,
    sparklinePoints: undefined,
    showPrevious: false,
    previousLabel: 'Previous period',
    previousValue: '68%',
    showProgress: false,
    progress: 75,
    progressCaption: 'ETB 7.5M of the ETB 10M target',
    showTimestamp: false,
    time: 'Updated 09:30',
    dateTime: undefined,
    freshness: 'Current',
    showFooter: false,
    footerAction: 'View report',
    noDataText: 'No data',
    errorMessage: "Couldn't load this metric"
  }
);

const emit = defineEmits<{
  menuClick: [];
  retry: [];
  footerClick: [];
  helpClick: [];
}>();

const attrs = useAttrs();
const sparklineGradientId = `metricSparkGrad-${useId()}`;

const normalizedSize = computed<'sm' | 'md' | 'lg'>(() => {
  switch (props.size) {
    case 'Small':
    case 'sm':
      return 'sm';
    case 'Large':
    case 'lg':
      return 'lg';
    case 'Medium':
    case 'md':
    default:
      return 'md';
  }
});

const normalizedState = computed<'default' | 'hover' | 'focused' | 'loading' | 'empty' | 'error'>(() => {
  return props.state.toLowerCase() as 'default' | 'hover' | 'focused' | 'loading' | 'empty' | 'error';
});

const isDataReady = computed(() => {
  return normalizedState.value !== 'loading' && normalizedState.value !== 'empty' && normalizedState.value !== 'error';
});

const isInteractive = computed(() => {
  return Boolean(props.clickable || attrs.onClick);
});

const effectiveLeadingIcon = computed(() => Boolean(props.leadingIcon));

const effectiveTrailingIcon = computed(() => Boolean(props.trailingIcon && !props.leadingIcon));

const effectiveIconTone = computed<MetricCardIconTone>(() => {
  if (props.iconTone) return props.iconTone;

  const lbl = (props.label || '').toLowerCase();
  const text = `${lbl} ${props.supportingText || ''} ${props.subtext || ''}`.toLowerCase();

  if (
    props.sentiment?.toLowerCase() === 'negative' ||
    props.trendType === 'down' ||
    props.statusColor === 'error'
  ) {
    return 'error';
  }

  // Error / Risk / Breach / Rejection / Low Stock
  if (
    /\b(reject|declin|fail|error|breach|block|strict|disput|escalat|delayed|over-?budget|late arrival|open exception|open action|open claim|open docs|flagged|policy exception|expiring|realignment|non-responsive|missing|permanently closed|separated|low stock|out of stock)\b/.test(
      lbl
    )
  ) {
    return 'error';
  }

  // Warning / Pending / Awaiting / Review / Open
  if (
    /\b(pending|awaiting|in review|draft|probation|needs attention|needs approval|needs action|renewal|temporarily reopened|unread|in clearance|in evaluation|in progress|in-flight|announced|at gate|on hold|open)\b/.test(
      lbl
    ) &&
    !/\bopen sourcing\b/.test(lbl)
  ) {
    return 'warning';
  }

  // Inactive / Closed archive
  if (/\b(closed period|archived|inactive)\b/.test(lbl)) {
    return 'gray';
  }

  // Success / Approved / Active / Cleared / Completed / Awarded
  if (
    /\b(approv|active|clear|complet|verif|confirm|settl|signed|releas|praise|on target|passed|present|online|recover|ready|held|live execution|received|fulfilled|in effect|auto-match|usable|in-service|awarded)\b/.test(
      lbl
    ) ||
    (props.showStatus && props.statusColor === 'success')
  ) {
    return 'success';
  }

  // Indigo / Evaluation / Rules / Governance / Security / Compliance / Handover
  if (
    /\b(evaluat|policy|policies|rule|tolerance|mandate|route|security|audit|compliance|guarantee|statutory|committee|framework|waiver|claim|coaching|handover)\b/.test(
      lbl
    )
  ) {
    return 'indigo';
  }

  // Purple / Financial / Spend / Budget / Awards / Scorecards
  if (
    /\b(budget|spend|payout|invoice|gross|salary|cost|value|amount|award|score|rating|average|handover|payable|certified|capital|allocated|taken|balance|local commitment|in force)\b/.test(
      lbl
    )
  ) {
    return 'purple';
  }

  // Info / Telemetry / Global / Queue / Sourcing / Reports / Logistics
  if (
    /\b(queue|pipeline|sourcing|stock quantity|import|cross-border|global|branch|hierarchy|shipment|notice|reading|report|result|feedback|template|attendance|worked|roaming|rfid|terminal|biometric|heartbeat|return)\b/.test(
      lbl
    )
  ) {
    return 'info';
  }

  // Contextual subtext fallbacks when label is neutral
  if (/\b(exception|overdue|breach|reject)\b/.test(text)) return 'error';
  if (/\b(await|pending|review)\b/.test(text)) return 'warning';

  return 'brand';
});

const defaultToneIcons: Record<MetricCardIconTone, Component> = {
  brand: BarChart3,
  success: CheckCircle2,
  warning: Clock,
  error: AlertTriangle,
  info: Activity,
  indigo: ShieldCheck,
  purple: Banknote,
  gray: Archive
};

const resolvedIcon = computed<Component>(() => props.icon ?? defaultToneIcons[effectiveIconTone.value]);

const iconTilePx = computed(() => (normalizedSize.value === 'sm' ? 20 : 24));

const parsedSubtextMetric = computed<{
  num: string;
  rest: string;
  isPercent: boolean;
  sentiment: 'positive' | 'negative' | 'warning' | 'neutral';
  direction: 'up' | 'down' | 'none';
} | null>(() => {
  if (props.showChange !== undefined || props.showSupportingText === true || props.trend || props.change) return null;
  const raw = (props.supportingText ?? props.subtext ?? '').trim();
  if (!raw) return null;

  const pctMatch = raw.match(/^([+-]?\d+(?:[.,]\d+)?%)(?:\s+(.*))?$/);
  const countMatch = !pctMatch ? raw.match(/^([+-]?\d+(?:[.,]\d+)?)\s+(.+)$/) : null;
  const m = pctMatch || countMatch;
  if (!m) return null;

  const num = m[1];
  const rest = (m[2] || '').trim();
  // Avoid highlighting standalone 4-digit years (e.g. 2024) as KPI metrics
  if (!pctMatch && /^(?:19|20)\d{2}$/.test(num)) return null;

  const isPercent = num.endsWith('%');
  const ctx = `${props.label || ''} ${raw}`.toLowerCase();

  let sentiment: 'positive' | 'negative' | 'warning' | 'neutral' = 'positive';
  if (
    /\b(over-?budget|exceed|breach|reject|declin|overdue|fail|blocking|flagged|exception|unreturned|historical|late|missing|alert|0\s+active)\b/.test(
      ctx
    ) ||
    num.startsWith('-')
  ) {
    sentiment = 'negative';
  } else if (
    /\b(pending|await|review|scoring|probation|hold|draft|reopen|expir|in transit|in clearance|unplanned|below)\b/.test(
      ctx
    )
  ) {
    sentiment = 'warning';
  } else if (
    /\b(active|approv|clear|award|online|effected|complet|matched|occupanc|ready|unspent|usable|drawn|rate|resolved|returned)\b/.test(
      ctx
    )
  ) {
    sentiment = 'positive';
  } else if (effectiveIconTone.value === 'error') {
    sentiment = 'negative';
  } else if (effectiveIconTone.value === 'warning') {
    sentiment = 'warning';
  }

  let direction: 'up' | 'down' | 'none' = 'none';
  if (isPercent) {
    if (sentiment === 'negative' && num.startsWith('-')) direction = 'down';
    else if (sentiment === 'positive') direction = 'up';
  }

  return { num, rest, isPercent, sentiment, direction };
});

const effectiveShowChange = computed(() => {
  if (props.showChange !== undefined) return props.showChange;
  return Boolean(props.trend || props.change || parsedSubtextMetric.value);
});

const effectiveShowSupportingText = computed(() => {
  if (props.showSupportingText !== undefined) return props.showSupportingText;
  // Never stack a 4th description line alongside trend/change info (3 lines max)
  if (effectiveShowChange.value) return false;
  return Boolean(props.supportingText || props.subtext);
});

const effectiveSupportingText = computed(() => {
  if (props.supportingText !== undefined) return props.supportingText;
  return props.subtext || 'All business units';
});

const effectiveChange = computed(() => {
  if (props.change !== undefined) return props.change;
  if (props.trend) return props.trend;
  if (parsedSubtextMetric.value) return parsedSubtextMetric.value.num;
  return '12.4%';
});

const effectiveComparison = computed(() => {
  if (props.comparison !== undefined) return props.comparison;
  if (parsedSubtextMetric.value) return parsedSubtextMetric.value.rest;
  return props.showChange === true ? 'vs previous month' : '';
});

const normalizedDirection = computed<'up' | 'down' | 'none'>(() => {
  if (props.direction) {
    const d = props.direction.toLowerCase();
    if (d === 'none') return 'none';
    return d === 'down' ? 'down' : 'up';
  }
  if (props.trendType === 'down') return 'down';
  if (parsedSubtextMetric.value) return parsedSubtextMetric.value.direction;
  if (effectiveChange.value.trim().startsWith('-')) return 'down';
  return 'up';
});

const normalizedSentiment = computed<'positive' | 'negative' | 'warning' | 'neutral'>(() => {
  if (props.sentiment) {
    const s = props.sentiment.toLowerCase();
    if (s === 'positive' || s === 'negative' || s === 'warning' || s === 'neutral') return s;
  }
  if (props.trendType === 'up') return 'positive';
  if (props.trendType === 'down') return 'negative';
  if (parsedSubtextMetric.value) return parsedSubtextMetric.value.sentiment;
  return 'neutral';
});

const normalizedChangeStyle = computed<'text' | 'badge'>(() => {
  return props.changeStyle.toLowerCase() === 'badge' ? 'badge' : 'text';
});

const isStale = computed(() => props.freshness.toLowerCase() === 'stale');

const clampedProgress = computed(() => {
  const numeric = Number(props.progress);
  if (!Number.isFinite(numeric)) return 0;
  return Math.max(0, Math.min(100, numeric));
});

const parsedMoney = computed(() => splitCurrencyValue(props.value));

const sparklineGeometry = computed(() => {
  const raw = props.sparklinePoints && props.sparklinePoints.length >= 2
    ? props.sparklinePoints
    : [26, 34, 30, 46, 42, 58, 54, 76];
  const width = 112;
  const height = normalizedSize.value === 'sm' ? 32 : normalizedSize.value === 'lg' ? 48 : 40;
  const padX = 2;
  const padY = 4;
  const min = Math.min(...raw);
  const max = Math.max(...raw);
  const span = max - min || 1;
  const coords = raw.map((val, idx) => {
    const x = padX + (idx / (raw.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (val - min) / span) * (height - padY * 2);
    return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
  });
  const linePath = coords.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' ');
  const last = coords[coords.length - 1];
  const first = coords[0];
  const areaPath = `${linePath} L ${last.x} ${height} L ${first.x} ${height} Z`;
  return { width, height, linePath, areaPath };
});

function handleCardKeydown(event: KeyboardEvent) {
  if (!isInteractive.value || event.target !== event.currentTarget) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if (typeof attrs.onClick === 'function') {
      (attrs.onClick as (e: KeyboardEvent) => void)(event);
    }
  }
}
</script>

<template>
  <article
    v-bind="$attrs"
    :class="[
      'metric-card',
      `metric-card--${normalizedSize}`,
      `metric-card--state-${normalizedState}`,
      { 'metric-card--interactive': isInteractive, 'metric-card--selected': selected }
    ]"
    :tabindex="isInteractive ? 0 : undefined"
    :role="isInteractive ? 'button' : undefined"
    :aria-pressed="isInteractive ? selected : undefined"
    @keydown="handleCardKeydown"
  >
    <div class="metric-card-body">
      <!-- Top Row: Leading icon + Summary + Trailing icon / Menu -->
      <div class="metric-card-top">
        <div
          v-if="effectiveLeadingIcon"
          :class="['metric-icon-tile', `metric-icon-tile--${effectiveIconTone}`]"
          aria-hidden="true"
        >
          <component :is="resolvedIcon" :size="iconTilePx" :stroke-width="1.75" />
        </div>

        <div class="metric-summary">
          <div class="metric-label-row">
            <span class="metric-label" :title="label">{{ label }}</span>
            <button
              v-if="showHelp"
              type="button"
              class="metric-help-btn"
              :title="helpText || 'More information'"
              :aria-label="helpText || 'More information'"
              @click.stop="emit('helpClick')"
            >
              <HelpCircle :size="16" />
            </button>
          </div>

          <div v-if="normalizedState === 'loading'" class="metric-skeleton-value" aria-hidden="true" />

          <div v-else-if="normalizedState === 'empty' || normalizedState === 'error'" class="metric-value metric-no-value">
            —
          </div>

          <div v-else class="metric-value-row">
            <div class="metric-value-text">
              <div class="metric-value" :title="String(value)">
                <MoneyValue v-if="parsedMoney" :value="value" />
                <template v-else>{{ value }}</template>
              </div>
              <span v-if="showUnit && unit" class="metric-unit">{{ unit }}</span>
            </div>

            <BaseBadge
              v-if="showStatus"
              :color="statusColor"
              size="sm"
              :dot="statusDot"
              class="metric-status-badge"
            >
              {{ statusLabel }}
            </BaseBadge>
          </div>

          <p
            v-if="isDataReady && effectiveShowSupportingText && effectiveSupportingText"
            class="metric-supporting-text"
            :title="effectiveSupportingText"
          >
            {{ effectiveSupportingText }}
          </p>
        </div>

        <div v-if="effectiveTrailingIcon || showMenu" class="metric-top-actions">
          <div
            v-if="effectiveTrailingIcon"
            :class="['metric-icon-tile', `metric-icon-tile--${effectiveIconTone}`]"
            aria-hidden="true"
          >
            <component :is="resolvedIcon" :size="iconTilePx" :stroke-width="1.75" />
          </div>

          <button
            v-if="showMenu"
            type="button"
            class="btn-more-options"
            aria-label="Card options"
            @click.stop="emit('menuClick')"
          >
            <MoreVertical :size="16" />
          </button>
        </div>
      </div>

      <!-- Loading State Skeleton Meta -->
      <div v-if="normalizedState === 'loading'" class="metric-skeleton-meta" aria-hidden="true" />

      <!-- Empty State Row -->
      <div v-else-if="normalizedState === 'empty'" class="metric-empty-row">
        <span>{{ noDataText }}</span>
      </div>

      <!-- Error State Row -->
      <div v-else-if="normalizedState === 'error'" class="metric-error-block">
        <div class="metric-error-message-row">
          <AlertCircle :size="16" class="metric-error-icon" />
          <span class="metric-error-text">{{ errorMessage }}</span>
        </div>
        <BaseButton
          variant="secondary-gray"
          size="md"
          class="metric-retry-btn"
          @click.stop="emit('retry')"
        >
          <template #icon-left>
            <RefreshCw :size="14" />
          </template>
          Retry
        </BaseButton>
      </div>

      <!-- Meta: Change + Comparison + Sparkline -->
      <div v-else-if="(effectiveShowChange || showSparkline) && !$slots.bottom" class="metric-meta-row">
        <div
          v-if="effectiveShowChange"
          class="metric-change-group"
          :title="`${effectiveChange}${effectiveComparison ? ' ' + effectiveComparison : ''}`"
        >
          <span
            v-if="showChangeValue"
            :class="[
              'metric-change',
              `metric-change--${normalizedSentiment}`,
              `metric-change--style-${normalizedChangeStyle}`
            ]"
          >
            <ArrowDown v-if="normalizedDirection === 'down'" :size="13" class="metric-change-arrow" />
            <ArrowUp v-else-if="normalizedDirection === 'up'" :size="13" class="metric-change-arrow" />
            <span>{{ effectiveChange }}</span>
          </span>
          <span v-if="effectiveComparison" class="metric-comparison">{{ effectiveComparison }}</span>
        </div>

        <svg
          v-if="showSparkline"
          class="metric-sparkline"
          :width="sparklineGeometry.width"
          :height="sparklineGeometry.height"
          :viewBox="`0 0 ${sparklineGeometry.width} ${sparklineGeometry.height}`"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient :id="sparklineGradientId" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="var(--alias-color-brand-blue-primary, #0b529c)" stop-opacity="0.18" />
              <stop offset="100%" stop-color="var(--alias-color-brand-blue-primary, #0b529c)" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path :d="sparklineGeometry.areaPath" :fill="`url(#${sparklineGradientId})`" />
          <path
            :d="sparklineGeometry.linePath"
            stroke="var(--alias-color-brand-blue-primary, #0b529c)"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </div>

      <!-- Legacy custom bottom slot compatibility -->
      <div v-if="isDataReady && $slots.bottom" class="metric-card-bottom">
        <slot name="bottom" />
      </div>

      <!-- Previous Period Row -->
      <div v-if="isDataReady && showPrevious" class="metric-previous-row">
        <span class="metric-previous-label">{{ previousLabel }}</span>
        <span class="metric-previous-value">{{ previousValue }}</span>
      </div>

      <!-- Progress Bar Block -->
      <div v-if="isDataReady && showProgress" class="metric-progress-block">
        <div
          class="metric-progress-track"
          role="progressbar"
          :aria-valuenow="clampedProgress"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <div class="metric-progress-fill" :style="{ width: `${clampedProgress}%` }" />
        </div>
        <p v-if="progressCaption" class="metric-progress-caption">{{ progressCaption }}</p>
      </div>

      <!-- Timestamp Row (Allowed in Default, Hover, Focused, Empty, Error) -->
      <div
        v-if="normalizedState !== 'loading' && showTimestamp"
        :class="['metric-timestamp-row', { 'metric-timestamp-row--stale': isStale }]"
      >
        <AlertTriangle v-if="isStale" :size="16" class="metric-timestamp-icon" />
        <Clock v-else :size="16" class="metric-timestamp-icon" />
        <time :datetime="dateTime" class="metric-timestamp-text">
          <template v-if="isStale">Delayed · </template>{{ time }}
        </time>
      </div>
    </div>

    <!-- Edge-to-Edge Footer Link -->
    <button
      v-if="showFooter"
      type="button"
      class="metric-card-footer"
      @click.stop="emit('footerClick')"
    >
      <span>{{ footerAction }}</span>
      <ArrowRight :size="16" />
    </button>
  </article>
</template>

<style scoped>
.metric-card {
  background-color: var(--qmt-metric-card-bg, #ffffff);
  border: var(--qmt-metric-card-border-width, 1px) solid var(--qmt-metric-card-border, #e5e5e5);
  border-radius: var(--qmt-metric-card-radius, 16px);
  box-shadow: var(--qmt-metric-card-shadow-default);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  transition: border-color 0.16s ease, box-shadow 0.16s ease, background-color 0.16s ease;
  box-sizing: border-box;
  min-width: 0;
  --metric-padding: var(--qmt-metric-card-md-padding, 24px);
  --metric-gap: var(--qmt-metric-card-md-gap, 12px);
  --metric-icon-box: 48px;
}

.metric-card--sm {
  --metric-padding: var(--qmt-metric-card-sm-padding, 20px);
  --metric-gap: var(--qmt-metric-card-sm-gap, 8px);
  --metric-icon-box: 40px;
}

.metric-card--md {
  --metric-padding: var(--qmt-metric-card-md-padding, 24px);
  --metric-gap: var(--qmt-metric-card-md-gap, 12px);
  --metric-icon-box: 48px;
}

.metric-card--lg {
  --metric-padding: var(--qmt-metric-card-lg-padding, 24px);
  --metric-gap: var(--qmt-metric-card-lg-gap, 16px);
  --metric-icon-box: 48px;
}

.metric-card--interactive {
  cursor: pointer;
}

.metric-card--state-hover,
.metric-card--interactive:hover {
  border-color: var(--qmt-metric-card-border-hover, #d4d4d4);
  box-shadow: var(--qmt-metric-card-shadow-hover);
}

.metric-card--selected,
.metric-card--interactive.metric-card--selected:hover {
  border-color: var(--alias-color-border-brand, #0b529c);
  background: var(--alias-color-background-brand-subtle, #f1f7fe);
}

.metric-card--state-focused,
.metric-card--interactive:focus-visible {
  outline: none;
  border-color: var(--qmt-metric-card-border-hover, #d4d4d4);
  box-shadow: var(--qmt-metric-card-shadow-focus);
}

.metric-card-body {
  padding: var(--metric-padding);
  display: flex;
  flex-direction: column;
  gap: var(--metric-gap);
  flex: 1;
  min-width: 0;
}

/* ── Top Section (Icon + Summary + Trailing/Menu) ── */
.metric-card-top {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
}

.metric-summary {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.metric-top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  align-self: flex-start;
  margin-top: 2px;
}

.metric-icon-tile {
  width: var(--metric-icon-box);
  height: var(--metric-icon-box);
  border-radius: var(--qmt-metric-card-icon-radius, 8px);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.metric-icon-tile--brand {
  background-color: var(--qmt-badge-brand-bg, #e1eefd);
  color: var(--qmt-badge-brand-icon, #0b529c);
}

.metric-icon-tile--success {
  background-color: var(--qmt-badge-success-bg, #d0fae5);
  color: var(--qmt-badge-success-icon, #009966);
}

.metric-icon-tile--warning {
  background-color: var(--qmt-badge-warning-bg, #fef3c6);
  color: var(--qmt-badge-warning-icon, #bb4d00);
}

.metric-icon-tile--error {
  background-color: var(--qmt-badge-error-bg, #ffe2e2);
  color: var(--qmt-badge-error-icon, #e7000b);
}

.metric-icon-tile--info {
  background-color: var(--qmt-badge-blue-bg, #f0f9ff);
  color: var(--qmt-badge-blue-icon, #0084d1);
}

.metric-icon-tile--indigo {
  background-color: var(--qmt-badge-indigo-bg, #eef2ff);
  color: var(--qmt-badge-indigo-icon, #615fff);
}

.metric-icon-tile--purple {
  background-color: var(--qmt-badge-purple-bg, #faf5ff);
  color: var(--qmt-badge-purple-icon, #ad46ff);
}

.metric-icon-tile--gray {
  background-color: var(--qmt-badge-gray-bg, #e5e5e5);
  color: var(--qmt-badge-gray-icon, #737373);
}

/* A row of exactly four cards always shows four different icon colours, by position.
   This overrides the tone guessed from the label or passed by the page. */
.metric-card:nth-child(1):nth-last-child(4) .metric-icon-tile {
  background-color: var(--qmt-badge-brand-bg, #e1eefd);
  color: var(--qmt-badge-brand-icon, #0b529c);
}

.metric-card:nth-child(2):nth-last-child(3) .metric-icon-tile {
  background-color: var(--qmt-badge-success-bg, #d0fae5);
  color: var(--qmt-badge-success-icon, #009966);
}

.metric-card:nth-child(3):nth-last-child(2) .metric-icon-tile {
  background-color: var(--qmt-badge-warning-bg, #fef3c6);
  color: var(--qmt-badge-warning-icon, #bb4d00);
}

.metric-card:nth-child(4):nth-last-child(1) .metric-icon-tile {
  background-color: var(--qmt-badge-purple-bg, #faf5ff);
  color: var(--qmt-badge-purple-icon, #ad46ff);
}

/* ── Label Row ── */
.metric-label-row {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.metric-label {
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: var(--qmt-font-weight-medium, 500);
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--qmt-metric-card-label-fg, var(--alias-color-text-secondary));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.metric-help-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px;
  border: none;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  border-radius: 4px;
  cursor: pointer;
  flex-shrink: 0;
  transition: color 0.15s ease;
}

.metric-help-btn:hover {
  color: var(--alias-color-icon-secondary, #404040);
}

.btn-more-options {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
  border-radius: 6px;
  flex-shrink: 0;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.btn-more-options:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

/* ── Value Row ── */
.metric-value-row {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  margin-top: 2px;
  min-width: 0;
  width: 100%;
}

.metric-value-text {
  display: flex;
  align-items: baseline;
  flex-wrap: nowrap;
  gap: 4px;
  min-width: 0;
  max-width: 100%;
}

.metric-value {
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-2xl, 21px);
  font-weight: var(--qmt-font-weight-semibold, 600);
  line-height: 28px;
  letter-spacing: -0.02em;
  color: var(--qmt-metric-card-value-fg, var(--alias-color-text-secondary));
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}

.metric-card--sm .metric-value {
  font-size: 20px;
  line-height: 26px;
}

.metric-card--lg .metric-value {
  font-size: var(--qmt-font-size-3xl, 26px);
  line-height: 36px;
}

.metric-no-value {
  margin-top: 2px;
  color: var(--qmt-metric-card-caption-fg, #737373);
}

.metric-unit {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: var(--qmt-font-weight-regular, 400);
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--qmt-metric-card-unit-fg, var(--alias-color-text-tertiary));
  white-space: nowrap;
  flex-shrink: 0;
}

.metric-status-badge {
  margin-top: 2px;
}

.metric-supporting-text {
  margin: 4px 0 0;
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 15px;
  font-weight: var(--qmt-font-weight-regular, 400);
  color: var(--qmt-metric-card-caption-fg, var(--alias-color-text-tertiary));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

/* ── Meta Row (Change + Comparison + Sparkline) ── */
.metric-meta-row,
.metric-card-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: nowrap;
  min-width: 0;
}

.metric-change-group {
  display: inline-flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
}

.metric-change {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: var(--qmt-font-weight-medium, 500);
  line-height: var(--qmt-line-height-xs, 16px);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  flex-shrink: 0;
}

.metric-change--style-badge {
  padding: 1px 7px;
  line-height: 15px;
  font-weight: var(--qmt-font-weight-semibold, 600);
  border-radius: 9999px;
}

.metric-change--positive {
  color: var(--qmt-badge-success-icon, #007a55);
}

.metric-change--style-badge.metric-change--positive {
  background-color: var(--qmt-badge-success-bg, #d0fae5);
  color: var(--qmt-badge-success-fg, #007a55);
}

.metric-change--negative {
  color: var(--qmt-badge-error-icon, #c10007);
}

.metric-change--style-badge.metric-change--negative {
  background-color: var(--qmt-badge-error-bg, #ffe2e2);
  color: var(--qmt-badge-error-fg, #c10007);
}

.metric-change--warning {
  color: var(--qmt-badge-warning-icon, #bb4d00);
}

.metric-change--style-badge.metric-change--warning {
  background-color: var(--qmt-badge-warning-bg, #fef3c6);
  color: var(--qmt-badge-warning-fg, #bb4d00);
}

.metric-change--neutral {
  color: var(--qmt-metric-card-change-fg-neutral, #737373);
}

.metric-change--style-badge.metric-change--neutral {
  background-color: var(--qmt-badge-gray-bg, #e5e5e5);
  color: var(--qmt-badge-gray-fg, #404040);
}

.metric-change-arrow {
  flex-shrink: 0;
}

.metric-comparison {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 15px;
  font-weight: var(--qmt-font-weight-regular, 400);
  color: var(--qmt-metric-card-caption-fg, var(--alias-color-text-tertiary));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}

.metric-sparkline {
  flex-shrink: 0;
  display: block;
}

/* ── Previous Period Row ── */
.metric-previous-row {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-line-height-sm, 18px);
}

.metric-previous-label {
  color: var(--qmt-metric-card-caption-fg, #737373);
}

.metric-previous-value {
  font-weight: var(--qmt-font-weight-semibold, 600);
  color: var(--qmt-metric-card-label-fg, #404040);
  font-variant-numeric: tabular-nums;
}

/* ── Progress Bar ── */
.metric-progress-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.metric-progress-track {
  width: 100%;
  height: var(--qmt-metric-card-progress-height, 8px);
  border-radius: 9999px;
  background-color: var(--qmt-metric-card-progress-track, #e5e5e5);
  overflow: hidden;
}

.metric-progress-fill {
  height: 100%;
  border-radius: 9999px;
  background-color: var(--qmt-metric-card-progress-fill, #0b529c);
  transition: width 0.3s ease;
}

.metric-progress-caption {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: var(--qmt-line-height-xs, 16px);
  color: var(--qmt-metric-card-caption-fg, #737373);
}

/* ── Timestamp Row ── */
.metric-timestamp-row {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: var(--qmt-line-height-xs, 16px);
  color: var(--qmt-metric-card-caption-fg, #737373);
}

.metric-timestamp-row--stale {
  color: var(--alias-color-icon-warning, #e17100);
}

.metric-timestamp-icon {
  flex-shrink: 0;
}

/* ── Loading / Empty / Error States ── */
.metric-skeleton-value,
.metric-skeleton-meta {
  background-color: var(--qmt-metric-card-skeleton-bg, #e5e5e5);
  border-radius: var(--qmt-metric-card-skeleton-radius, 4px);
  animation: metricPulse 1.6s ease-in-out infinite;
}

.metric-skeleton-value {
  width: 126px;
  height: 32px;
  margin-top: 6px;
}

.metric-skeleton-meta {
  width: 112px;
  height: 16px;
}

@keyframes metricPulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
}

.metric-empty-row {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--qmt-metric-card-caption-fg, #737373);
}

.metric-error-block {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.metric-error-message-row {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--qmt-metric-card-error-fg, #c10007);
}

.metric-error-icon {
  color: var(--qmt-metric-card-error-icon, #e7000b);
  flex-shrink: 0;
}

/* ── Edge-to-Edge Footer Link ── */
.metric-card-footer {
  width: 100%;
  border: none;
  border-top: 1px solid var(--qmt-metric-card-footer-border, #e5e5e5);
  background: transparent;
  padding: var(--qmt-metric-card-footer-padding-y, 12px) var(--metric-padding);
  display: flex;
  align-items: center;
  gap: 4px;
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: var(--qmt-font-weight-semibold, 600);
  line-height: var(--qmt-line-height-sm, 18px);
  color: var(--qmt-metric-card-footer-link-fg, #0b529c);
  cursor: pointer;
  text-align: left;
  transition: background-color 0.15s ease;
}

.metric-card-footer:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

@media (max-width: 768px) {
  .metric-card {
    --metric-padding: 12px;
    --metric-gap: 4px;
    --metric-icon-box: 28px;
    border-radius: 12px;
  }

  .metric-card-top {
    gap: 8px;
  }

  .metric-label {
    font-size: var(--qmt-font-size-xs, 11px);
    line-height: 15px;
  }

  .metric-value,
  .metric-card--sm .metric-value {
    font-size: 16.5px;
    line-height: 22px;
  }

  .metric-card--lg .metric-value {
    font-size: 19px;
    line-height: 24px;
  }

  .metric-supporting-text,
  .metric-comparison {
    font-size: 11px;
    line-height: 14px;
  }

  .metric-sparkline,
  .metric-help-btn {
    display: none;
  }

  .metric-card-footer {
    padding: 8px 12px;
    font-size: 12px;
  }
}
</style>
