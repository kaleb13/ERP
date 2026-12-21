<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount, useId } from 'vue';
import { Table2, TrendingUp } from 'lucide-vue-next';
import ChartLegend, { type ChartLegendItem } from './ChartLegend.vue';
import ChartTooltip, { type ChartTooltipRow } from './ChartTooltip.vue';
import {
  type ChartPalette,
  QMT_CHART_TOKENS,
  getChartSeriesColor,
  computeNiceTicks,
  defaultValueFormat
} from './chartTokens';

export interface LineChartSeries {
  name: string;
  data: number[];
  color?: string;
}

const props = withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    categories: string[];
    series: LineChartSeries[];
    variant?: 'line' | 'area';
    palette?: ChartPalette;
    minValue?: number;
    maxValue?: number;
    valueFormatter?: (value: number) => string;
    tickFormatter?: (value: number) => string;
    referenceLine?: { value: number; label?: string };
    showTableToggle?: boolean;
    /** Direct right-side end labels (Figma 5678:400: enabled by default for 2+ series). */
    showEndLabels?: boolean;
    /** Optional top legend (hidden by default when end labels are active). */
    showLegend?: boolean;
    /** Resting data point dots (Figma 5678:400: false — dots appear on hover only). */
    showDots?: boolean;
    /** Stroke width in pixels (default 1.5 for crisp, refined lines). */
    strokeWidth?: number;
    /** Fade area fill smoothly from top color down to transparent at baseline. */
    areaGradient?: boolean;
    /** Tooltip placement: 'side' (Figma 5678:400 left/right of crosshair) or 'above'. */
    tooltipPlacement?: 'side' | 'above';
    height?: number;
    bare?: boolean;
    emptyText?: string;
  }>(),
  {
    subtitle: '',
    variant: 'area',
    palette: 'brand',
    minValue: 0,
    maxValue: undefined,
    valueFormatter: undefined,
    tickFormatter: undefined,
    referenceLine: undefined,
    showTableToggle: true,
    showEndLabels: undefined,
    showLegend: undefined,
    showDots: false,
    strokeWidth: 1.5,
    areaGradient: true,
    tooltipPlacement: 'side',
    height: 224,
    bare: false,
    emptyText: 'No trend data available.'
  }
);

const chartUid = useId();
const viewMode = ref<'chart' | 'table'>('chart');
const hoveredIdx = ref<number | null>(null);
const hoveredSeriesIdx = ref<number | null>(null);
const plotRef = ref<HTMLDivElement | null>(null);
const measuredWidth = ref(560);
let resizeObserver: ResizeObserver | null = null;

watch(
  plotRef,
  (el) => {
    resizeObserver?.disconnect();
    resizeObserver = null;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const initial = el.getBoundingClientRect().width;
    if (initial > 0) measuredWidth.value = Math.round(initial);
    resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.round(entry.contentRect.width);
        if (w > 0 && w !== measuredWidth.value) {
          measuredWidth.value = w;
        }
      }
    });
    resizeObserver.observe(el);
  },
  { flush: 'post' }
);

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});

const formatVal = (v: number) =>
  props.valueFormatter ? props.valueFormatter(v) : defaultValueFormat(v);

const compactTick = (v: number): string => {
  if (props.tickFormatter) return props.tickFormatter(v);
  if (v === 0) return '0';
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (abs >= 1_000) return `${(v / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(v);
};

const hasData = computed(
  () => props.categories.length > 0 && props.series.length > 0 && props.series.some((s) => s.data.length > 0)
);

const effectiveSeries = computed(() => props.series.slice(0, 3));

const useEndLabels = computed(() =>
  props.showEndLabels !== undefined ? props.showEndLabels : effectiveSeries.value.length >= 2
);

const seriesColors = computed(() =>
  effectiveSeries.value.map((s, idx) =>
    getChartSeriesColor(props.palette, idx, { customColor: s.color })
  )
);

const legendItems = computed<ChartLegendItem[]>(() =>
  effectiveSeries.value.map((s, idx) => ({
    label: s.name,
    color: seriesColors.value[idx]
  }))
);

const showTopLegend = computed(() => {
  if (props.showLegend !== undefined) return props.showLegend && effectiveSeries.value.length > 1;
  return !useEndLabels.value && effectiveSeries.value.length > 1;
});

const axisScale = computed(() => {
  let rawMax = props.minValue + 1;
  for (const s of effectiveSeries.value) {
    for (const v of s.data) {
      if (Number(v) > rawMax) rawMax = Number(v);
    }
  }
  return computeNiceTicks(rawMax, {
    min: props.minValue,
    max: props.maxValue,
    tickCount: 5
  });
});

// ─── SVG Geometry (Responsive 1:1 Pixel Width — Crisp Strokes & Fixed Height) ─
const svgWidth = computed(() => Math.max(260, measuredWidth.value || 560));
const svgHeight = computed(() => props.height);
const padLeft = computed(() => {
  const longest = axisScale.value.ticks.reduce(
    (max, t) => Math.max(max, compactTick(t).length),
    1
  );
  return Math.max(30, Math.min(54, longest * 7.2 + 12));
});
const padRight = computed(() => {
  if (!useEndLabels.value) return 14;
  const longestLabel = effectiveSeries.value.reduce(
    (max, s) => Math.max(max, (s.name || '').length),
    4
  );
  return Math.max(76, Math.min(104, longestLabel * 7.4 + 14));
});
const pad = computed(() => ({ top: 10, right: padRight.value, bottom: 26, left: padLeft.value }));
const plotW = computed(() => Math.max(60, svgWidth.value - pad.value.left - pad.value.right));
const plotH = computed(() => Math.max(60, svgHeight.value - pad.value.top - pad.value.bottom));

function getX(cIdx: number): number {
  const n = props.categories.length;
  if (n <= 1) return pad.value.left + plotW.value / 2;
  return pad.value.left + (cIdx / (n - 1)) * plotW.value;
}

function getY(val: number): number {
  const span = Math.max(1, axisScale.value.max - axisScale.value.min);
  const ratio = (val - axisScale.value.min) / span;
  return pad.value.top + plotH.value - ratio * plotH.value;
}

const plottedSeries = computed(() =>
  effectiveSeries.value.map((s, sIdx) => {
    const pts = props.categories.map((_, cIdx) => {
      const val = Number(s.data[cIdx]) || 0;
      return { x: getX(cIdx), y: getY(val), val, cIdx };
    });

    const linePath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');

    const baselineY = pad.value.top + plotH.value;
    const areaPath =
      pts.length > 1
        ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
        : '';

    return {
      name: s.name,
      color: seriesColors.value[sIdx],
      pts,
      linePath,
      areaPath
    };
  })
);

/** Vertical de-collision so right-side end labels never overlap even when series finish close together. */
const endLabelPositions = computed(() => {
  if (!useEndLabels.value) return [];
  const raw = plottedSeries.value
    .map((s, sIdx) => ({
      sIdx,
      name: s.name,
      color: s.color,
      y: s.pts[s.pts.length - 1]?.y ?? pad.value.top
    }))
    .sort((a, b) => a.y - b.y);

  const minGap = 18;
  const maxBottom = pad.value.top + plotH.value - 4;
  for (let i = 1; i < raw.length; i++) {
    if (raw[i].y - raw[i - 1].y < minGap) {
      raw[i].y = raw[i - 1].y + minGap;
    }
  }
  for (let i = raw.length - 1; i >= 0; i--) {
    const ceiling = i === raw.length - 1 ? maxBottom : raw[i + 1].y - minGap;
    if (raw[i].y > ceiling) raw[i].y = Math.max(pad.value.top + 8, ceiling);
  }
  return raw;
});

const referenceY = computed(() =>
  props.referenceLine ? getY(props.referenceLine.value) : null
);

const hitSlices = computed(() => {
  const n = props.categories.length;
  if (n === 0) return [];
  if (n === 1) {
    return [{ cIdx: 0, x: pad.value.left, w: plotW.value }];
  }
  const step = plotW.value / (n - 1);
  return props.categories.map((_, cIdx) => {
    const cx = getX(cIdx);
    const x = cIdx === 0 ? pad.value.left : cx - step / 2;
    const w = cIdx === 0 || cIdx === n - 1 ? step / 2 : step;
    return { cIdx, x, w };
  });
});

const tooltipPosition = computed(() => {
  if (hoveredIdx.value === null || !plotRef.value) {
    return { x: 0, y: 0, align: 'side-left' as 'left' | 'right' | 'center' | 'side-left' | 'side-right' };
  }
  const rect = plotRef.value.getBoundingClientRect();
  const scaleX = rect.width / svgWidth.value;
  const scaleY = rect.height / svgHeight.value;
  const px = getX(hoveredIdx.value) * scaleX;
  const ys = plottedSeries.value.map((s) => s.pts[hoveredIdx.value!]?.y ?? pad.value.top);
  const topY = Math.min(...ys);
  const avgY = ys.reduce((a, b) => a + b, 0) / Math.max(1, ys.length);

  if (props.tooltipPlacement === 'above') {
    const py = Math.max(24, topY * scaleY - 4);
    let align: 'left' | 'right' | 'center' = 'center';
    if (px < 90) align = 'left';
    else if (px > rect.width - 90) align = 'right';
    return { x: px, y: py, align };
  }

  // Exact Figma 5678:400 behavior: float left of crosshair, flip right if near left edge
  const clampedY = Math.max(46, Math.min(rect.height - 54, avgY * scaleY));
  const align: 'side-left' | 'side-right' = px < 190 ? 'side-right' : 'side-left';
  return { x: px, y: clampedY, align };
});

const tooltipRows = computed<ChartTooltipRow[]>(() => {
  if (hoveredIdx.value === null) return [];
  const idx = hoveredIdx.value;
  return plottedSeries.value.map((s) => ({
    label: s.name,
    value: formatVal(s.pts[idx]?.val ?? 0),
    color: s.color
  }));
});
</script>

<template>
  <div class="qmt-chart-card" :class="{ 'qmt-chart-card--bare': bare }">
    <div class="qmt-chart-header">
      <div class="qmt-chart-heading">
        <h3 class="qmt-chart-title">{{ title }}</h3>
        <p v-if="subtitle" class="qmt-chart-subtitle">{{ subtitle }}</p>
      </div>
      <div class="qmt-chart-header-actions">
        <slot name="actions"></slot>
        <button
          v-if="showTableToggle && hasData"
          type="button"
          class="qmt-chart-toggle-btn"
          :class="{ 'is-active': viewMode === 'table' }"
          :title="viewMode === 'table' ? 'Switch to chart view' : 'Switch to table view'"
          :aria-label="viewMode === 'table' ? 'Switch to chart view' : 'Switch to table view'"
          @click="viewMode = viewMode === 'chart' ? 'table' : 'chart'"
        >
          <TrendingUp v-if="viewMode === 'table'" :size="15" />
          <Table2 v-else :size="15" />
        </button>
      </div>
    </div>

    <ChartLegend
      v-if="showTopLegend && hasData && viewMode === 'chart'"
      :items="legendItems"
      mark="line"
      direction="horizontal"
      :active-index="hoveredSeriesIdx"
      @hover="hoveredSeriesIdx = $event"
    />

    <div v-if="!hasData" class="qmt-chart-empty">
      <slot name="empty">
        <span>{{ emptyText }}</span>
      </slot>
    </div>

    <!-- Accessible QMT Data Table Mode -->
    <div v-else-if="viewMode === 'table'" class="qmt-chart-table-wrap">
      <table class="qmt-chart-table">
        <thead>
          <tr>
            <th>Period</th>
            <th v-for="s in effectiveSeries" :key="s.name" class="is-num">{{ s.name }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(cat, cIdx) in categories" :key="cat">
            <td>{{ cat }}</td>
            <td v-for="s in effectiveSeries" :key="s.name" class="is-num">
              {{ formatVal(Number(s.data[cIdx]) || 0) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Interactive SVG Chart Mode -->
    <div
      v-else
      ref="plotRef"
      class="qmt-chart-plot"
      @mouseleave="hoveredIdx = null"
    >
      <svg
        :viewBox="`0 0 ${svgWidth} ${svgHeight}`"
        :style="{ height: `${svgHeight}px` }"
        class="qmt-chart-svg"
        role="img"
        :aria-label="title"
      >
        <defs v-if="variant === 'area' && areaGradient">
          <linearGradient
            v-for="(s, sIdx) in plottedSeries"
            :key="`grad-${s.name}`"
            :id="`${chartUid}-area-grad-${sIdx}`"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop offset="0%" :stop-color="s.color" stop-opacity="0.18" />
            <stop offset="72%" :stop-color="s.color" stop-opacity="0.04" />
            <stop offset="100%" :stop-color="s.color" stop-opacity="0" />
          </linearGradient>
        </defs>
        <!-- Horizontal Gridlines & Y Ticks (one solid axis at baseline) -->
        <g v-for="tick in axisScale.ticks" :key="`lt-${tick}`">
          <line
            :x1="pad.left"
            :x2="svgWidth - pad.right"
            :y1="getY(tick)"
            :y2="getY(tick)"
            :stroke="tick === axisScale.min ? QMT_CHART_TOKENS.axis : QMT_CHART_TOKENS.grid"
            stroke-width="1"
          />
          <text
            :x="pad.left - 8"
            :y="getY(tick) + 4"
            text-anchor="end"
            class="qmt-axis-tick"
          >
            {{ compactTick(tick) }}
          </text>
        </g>

        <!-- Optional Target / Benchmark Dashed Line -->
        <g v-if="referenceLine && referenceY !== null">
          <line
            :x1="pad.left"
            :x2="svgWidth - pad.right"
            :y1="referenceY"
            :y2="referenceY"
            stroke="var(--alias-color-border-primary, #a3a3a3)"
            stroke-width="1"
            stroke-dasharray="4 4"
          />
          <text
            v-if="referenceLine.label"
            :x="svgWidth - pad.right"
            :y="referenceY - 5"
            text-anchor="end"
            class="qmt-ref-label"
          >
            {{ referenceLine.label }}
          </text>
        </g>

        <!-- Area Fills (smooth vertical fade to transparent by default) -->
        <template v-if="variant === 'area'">
          <path
            v-for="(s, sIdx) in plottedSeries"
            :key="`area-${s.name}`"
            v-show="s.areaPath"
            :d="s.areaPath"
            :fill="areaGradient ? `url(#${chartUid}-area-grad-${sIdx})` : s.color"
            :fill-opacity="areaGradient ? 1 : 0.1"
            class="qmt-line-area"
            :class="{ 'is-dimmed': hoveredSeriesIdx !== null && hoveredSeriesIdx !== sIdx }"
          />
        </template>

        <!-- Refined Round-Cap Series Lines (1.5px true pixel width) -->
        <path
          v-for="(s, sIdx) in plottedSeries"
          :key="`line-${s.name}`"
          :d="s.linePath"
          fill="none"
          :stroke="s.color"
          :stroke-width="strokeWidth"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="qmt-line-stroke"
          :class="{ 'is-dimmed': hoveredSeriesIdx !== null && hoveredSeriesIdx !== sIdx }"
        />

        <!-- Hover Crosshair (behind ringed hover markers) -->
        <line
          v-if="hoveredIdx !== null"
          :x1="getX(hoveredIdx)"
          :x2="getX(hoveredIdx)"
          :y1="pad.top"
          :y2="pad.top + plotH"
          :stroke="QMT_CHART_TOKENS.crosshair"
          stroke-width="1"
        />

        <!-- Ringed 8-10px Markers (Figma 5678:400: filled series color dot + crisp white outer ring on Hover) -->
        <g v-for="(s, sIdx) in plottedSeries" :key="`pts-${s.name}`">
          <circle
            v-for="pt in s.pts"
            :key="`dot-${sIdx}-${pt.cIdx}`"
            :cx="pt.x"
            :cy="pt.y"
            :r="hoveredIdx === pt.cIdx ? 4.5 : s.pts.length === 1 ? 4 : 2.8"
            :fill="s.color"
            :stroke="hoveredIdx === pt.cIdx ? 'var(--alias-color-background-surface-elevated, #ffffff)' : 'none'"
            :stroke-width="hoveredIdx === pt.cIdx ? 2 : 0"
            class="qmt-point-dot"
            :class="{
              'is-visible': hoveredIdx === pt.cIdx || (showDots && s.pts.length <= 12) || s.pts.length === 1,
              'is-dimmed': hoveredSeriesIdx !== null && hoveredSeriesIdx !== sIdx
            }"
          />
        </g>

        <!-- Direct Right-Side End Labels (Figma 5678:400: 2+ series) -->
        <g v-if="useEndLabels">
          <text
            v-for="lbl in endLabelPositions"
            :key="`endlbl-${lbl.sIdx}`"
            :x="svgWidth - pad.right + 10"
            :y="lbl.y + 4"
            class="qmt-end-label"
            :class="{ 'is-dimmed': hoveredSeriesIdx !== null && hoveredSeriesIdx !== lbl.sIdx }"
            @mouseenter="hoveredSeriesIdx = lbl.sIdx"
            @mouseleave="hoveredSeriesIdx = null"
          >
            {{ lbl.name }}
          </text>
        </g>

        <!-- X Axis Category Ticks -->
        <text
          v-for="(cat, cIdx) in categories"
          :key="`xc-${cat}-${cIdx}`"
          :x="getX(cIdx)"
          :y="svgHeight - 8"
          text-anchor="middle"
          class="qmt-axis-tick"
          :class="{ 'is-active-tick': hoveredIdx === cIdx }"
        >
          {{ cat }}
        </text>

        <!-- Invisible Hover Columns -->
        <rect
          v-for="slice in hitSlices"
          :key="`hit-${slice.cIdx}`"
          :x="slice.x"
          :y="pad.top"
          :width="slice.w"
          :height="plotH"
          fill="transparent"
          class="qmt-hit-col"
          @mouseenter="hoveredIdx = slice.cIdx"
        />
      </svg>

      <ChartTooltip
        :visible="hoveredIdx !== null"
        :title="hoveredIdx !== null ? categories[hoveredIdx] : ''"
        :rows="tooltipRows"
        :x="tooltipPosition.x"
        :y="tooltipPosition.y"
        :align="tooltipPosition.align"
      />
    </div>
  </div>
</template>

<style scoped>
.qmt-chart-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.qmt-chart-card--bare {
  border: none;
  border-radius: 0;
  padding: 0;
}

.qmt-chart-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.qmt-chart-heading {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.qmt-chart-title {
  margin: 0;
  font-size: 16px;
  line-height: 24px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-chart-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
}

.qmt-chart-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.qmt-chart-toggle-btn {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease, border-color 150ms ease;
}

.qmt-chart-toggle-btn:hover,
.qmt-chart-toggle-btn.is-active {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-chart-plot {
  position: relative;
  width: 100%;
}

.qmt-chart-svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.qmt-line-stroke,
.qmt-line-area {
  transition: opacity 150ms cubic-bezier(0.2, 0, 0, 1);
}

.qmt-line-stroke.is-dimmed,
.qmt-line-area.is-dimmed {
  opacity: 0.25;
}

.qmt-point-dot {
  opacity: 0;
  transition: opacity 120ms ease, r 120ms ease;
}

.qmt-point-dot.is-visible {
  opacity: 1;
}

.qmt-point-dot.is-dimmed {
  opacity: 0.25;
}

.qmt-end-label {
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  fill: var(--qmt-chart-label-fg, var(--alias-color-text-secondary, #404040));
  cursor: pointer;
  transition: opacity 150ms cubic-bezier(0.2, 0, 0, 1);
}

.qmt-end-label.is-dimmed {
  opacity: 0.25;
}

.qmt-hit-col {
  cursor: pointer;
}

.qmt-axis-tick {
  font-size: var(--qmt-font-size-xs, 11px);
  fill: var(--alias-color-text-tertiary, #737373);
  font-variant-numeric: tabular-nums;
}

.qmt-axis-tick.is-active-tick {
  fill: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

.qmt-ref-label {
  font-size: var(--qmt-font-size-xs, 11px);
  fill: var(--alias-color-text-tertiary, #737373);
}

.qmt-chart-empty {
  min-height: 180px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 13px);
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px dashed var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 24px;
}

.qmt-chart-table-wrap {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  overflow: hidden;
}

.qmt-chart-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--qmt-font-size-sm, 13px);
}

.qmt-chart-table thead th {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: 10px 14px;
  text-align: left;
  font-size: 12px;
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.qmt-chart-table tbody td {
  padding: 10px 14px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-text-secondary, #404040);
}

.qmt-chart-table tbody tr:last-child td {
  border-bottom: none;
}

.qmt-chart-table th.is-num,
.qmt-chart-table td.is-num {
  text-align: left;
  font-variant-numeric: tabular-nums;
}
</style>
