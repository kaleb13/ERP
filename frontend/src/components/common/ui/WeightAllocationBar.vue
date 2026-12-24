<!--
  Authoritative QMT WeightAllocationBar Component
  ===============================================
  WHEN TO USE:
  - Stacked weight / share allocation meter for 1:N weighted lines that must reconcile
    against a target total (e.g. 100.00% leaf criteria in EvaluationCriteriaSet,
    PerformanceFramework.score_max in EvaluationSchemeComponent, Scorecard perspectives/measures).
  - Supports nested 2-level block breakdowns showing each child's calculated Effective Share:
    `blockWeight * (childWeight / sum(siblingWeights))`.
  - Uses QMT light/dark semantic CSS variables only (zero bare hexes).
-->
<script setup lang="ts">
import { computed } from 'vue';
import BaseBadge, { type BadgeColor } from './BaseBadge.vue';

export interface WeightBlockChildShare {
  key: string;
  label: string;
  rawWeight: number;
  effectiveShare: number;
}

export interface WeightAllocationSegment {
  key: string;
  label: string;
  weight: number;
  isBlock?: boolean;
  children?: WeightBlockChildShare[];
}

const props = withDefaults(
  defineProps<{
    title?: string;
    targetTotal?: number;
    unit?: string;
    segments: WeightAllocationSegment[];
    helperNote?: string;
  }>(),
  {
    title: 'Weight Allocation',
    targetTotal: 100,
    unit: '%',
    helperNote: ''
  }
);

const validSegments = computed(() =>
  props.segments.filter((s) => Number.isFinite(s.weight) && s.weight > 0)
);

const allocatedTotal = computed(() => {
  const sum = validSegments.value.reduce((acc, s) => acc + s.weight, 0);
  return Math.round(sum * 100) / 100;
});

const statusMode = computed<'empty' | 'exact' | 'under' | 'over'>(() => {
  if (validSegments.value.length === 0 && allocatedTotal.value === 0) return 'empty';
  const diff = Math.round((allocatedTotal.value - props.targetTotal) * 100) / 100;
  if (Math.abs(diff) < 0.01) return 'exact';
  return diff < 0 ? 'under' : 'over';
});

const statusBadgeColor = computed<BadgeColor>(() => {
  switch (statusMode.value) {
    case 'exact':
      return 'success';
    case 'over':
      return 'error';
    case 'under':
    case 'empty':
    default:
      return 'warning';
  }
});

const statusLabel = computed(() => {
  const u = props.unit;
  if (statusMode.value === 'exact') {
    return `Balanced (${props.targetTotal.toFixed(2)}${u})`;
  }
  if (statusMode.value === 'over') {
    const excess = Math.round((allocatedTotal.value - props.targetTotal) * 100) / 100;
    return `Over by ${excess.toFixed(2)}${u}`;
  }
  const rem = Math.max(0, Math.round((props.targetTotal - allocatedTotal.value) * 100) / 100);
  return `${rem.toFixed(2)}${u} unallocated`;
});

const barDenominator = computed(() =>
  Math.max(props.targetTotal, allocatedTotal.value, 1)
);

const tones = ['brand', 'indigo', 'blue', 'purple', 'success'] as const;

const renderedSegments = computed(() =>
  validSegments.value.map((seg, idx) => ({
    ...seg,
    tone: tones[idx % tones.length],
    widthPct: Math.max(3, Math.round((seg.weight / barDenominator.value) * 10000) / 100)
  }))
);

const blockBreakdowns = computed(() =>
  validSegments.value.filter((s) => s.children && s.children.length > 0)
);
</script>

<template>
  <div
    v-if="statusMode !== 'empty'"
    class="weight-alloc-card"
    :class="{
      'weight-alloc-card--over': statusMode === 'over',
      'weight-alloc-card--under': statusMode === 'under'
    }"
  >
    <div class="weight-alloc-header">
      <div class="weight-alloc-title-wrap">
        <span class="weight-alloc-title">{{ title }}</span>
        <span v-if="helperNote" class="weight-alloc-note">{{ helperNote }}</span>
      </div>

      <div class="weight-alloc-summary">
        <span class="weight-alloc-numbers tabular-nums">
          {{ allocatedTotal.toFixed(2) }}{{ unit }} / {{ targetTotal.toFixed(2) }}{{ unit }}
        </span>
        <BaseBadge :color="statusBadgeColor" size="sm" rounded="pill">
          {{ statusLabel }}
        </BaseBadge>
      </div>
    </div>

    <div class="weight-track" role="list" :aria-label="title">
      <div
        v-for="seg in renderedSegments"
        :key="seg.key"
        role="listitem"
        class="weight-seg"
        :class="`weight-seg--${seg.tone}`"
        :style="{ width: `${seg.widthPct}%` }"
        :title="`${seg.label}: ${seg.weight.toFixed(2)}${unit}`"
      >
        <span class="weight-seg-text tabular-nums">
          {{ seg.label }} · {{ seg.weight.toFixed(2) }}{{ unit }}
        </span>
      </div>
      <div
        v-if="statusMode === 'under'"
        class="weight-seg-empty"
      />
    </div>

    <!-- Nested 2-Level Block Effective-Share Breakdown (when parent blocks exist) -->
    <div v-if="blockBreakdowns.length > 0" class="block-breakdown-list">
      <div
        v-for="blk in blockBreakdowns"
        :key="`blk-${blk.key}`"
        class="block-breakdown-row"
      >
        <span class="block-breakdown-head tabular-nums">
          {{ blk.label }} ({{ blk.weight.toFixed(2) }}{{ unit }} block):
        </span>
        <div class="block-breakdown-chips">
          <span
            v-for="ch in blk.children"
            :key="ch.key"
            class="block-child-chip tabular-nums"
          >
            {{ ch.label }}: {{ ch.rawWeight.toFixed(2) }} &rarr;
            <strong>{{ ch.effectiveShare.toFixed(2) }}{{ unit }}</strong> eff.
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.weight-alloc-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  background-color: var(--alias-color-background-primary);
  border: 1px solid var(--alias-color-border-subtle);
  border-radius: var(--alias-radius-xl);
  padding: 14px 16px;
  font-family: var(--qmt-font-family-sans);
}

.weight-alloc-card--over {
  border-color: var(--alias-color-border-error);
}

.weight-alloc-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.weight-alloc-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.weight-alloc-title {
  font-size: var(--qmt-font-size-xs);
  font-weight: 600;
  line-height: 16px;
  color: var(--alias-color-text-secondary);
}

.weight-alloc-note {
  font-size: var(--qmt-font-size-xs);
  font-weight: 400;
  line-height: 16px;
  color: var(--alias-color-text-tertiary);
}

.weight-alloc-summary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.weight-alloc-numbers {
  font-size: var(--qmt-font-size-sm);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary);
}

.weight-track {
  display: flex;
  width: 100%;
  height: 30px;
  border-radius: var(--alias-radius-lg);
  border: 1px solid var(--alias-color-border-subtle);
  background-color: var(--alias-color-background-surface-elevated);
  overflow: hidden;
}

.weight-seg {
  display: flex;
  align-items: center;
  padding: 0 10px;
  min-width: 0;
  border-right: 1px solid var(--alias-color-border-subtle);
}

.weight-seg:last-child {
  border-right: none;
}

.weight-seg--brand {
  background-color: var(--qmt-badge-brand-bg);
  color: var(--qmt-badge-brand-fg);
}

.weight-seg--indigo {
  background-color: var(--qmt-badge-indigo-bg);
  color: var(--qmt-badge-indigo-fg);
}

.weight-seg--blue {
  background-color: var(--qmt-badge-blue-bg);
  color: var(--qmt-badge-blue-fg);
}

.weight-seg--purple {
  background-color: var(--qmt-badge-purple-bg);
  color: var(--qmt-badge-purple-fg);
}

.weight-seg--success {
  background-color: var(--qmt-badge-success-bg);
  color: var(--qmt-badge-success-fg);
}

.weight-seg-text {
  font-size: var(--qmt-font-size-xs);
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.weight-seg-empty {
  flex: 1 1 auto;
  background-color: var(--alias-color-background-primary);
}

.block-breakdown-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px solid var(--alias-color-border-subtle);
}

.block-breakdown-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.block-breakdown-head {
  font-size: var(--qmt-font-size-xs);
  font-weight: 600;
  color: var(--alias-color-text-secondary);
}

.block-breakdown-chips {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.block-child-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: var(--alias-radius-md);
  background-color: var(--alias-color-background-surface-elevated);
  border: 1px solid var(--alias-color-border-subtle);
  font-size: var(--qmt-font-size-xs);
  font-weight: 400;
  color: var(--alias-color-text-secondary);
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}
</style>

