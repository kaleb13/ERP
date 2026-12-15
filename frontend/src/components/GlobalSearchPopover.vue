<!--
  Authoritative QMT Global Search Menu Popover
  =============================================
  - Covers every ERP module & page via `GLOBAL_SEARCH_CATALOG`
  - Built-in safe inline calculator for quick expressions (`1250 * 1.15`, `2400 + 15%`, `15% of 8000`)
  - Custom QMT thin scrollbar aligned with `AppSidebar.vue`
  - Figma Search Footer (`12730:59504`): `Enter` action keycap + `?` shortcuts guide toggle
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Calculator, Copy, CornerDownLeft, HelpCircle, ArrowLeft } from 'lucide-vue-next';
import BaseBadge from './BaseBadge.vue';
import {
  MODULE_BADGE_COLORS,
  type GlobalSearchItem
} from '../utils/globalSearchCatalog';
import type { CalculationResult } from '../utils/quickCalculator';

const props = defineProps<{
  query: string;
  results: GlobalSearchItem[];
  calcResult: CalculationResult | null;
  activeIndex: number;
  variant?: 'topbar' | 'hero';
}>();

const emit = defineEmits<{
  (e: 'update:activeIndex', index: number): void;
  (e: 'select-item', item: GlobalSearchItem): void;
  (e: 'copy-calculation', calc: CalculationResult): void;
}>();

const showShortcuts = ref(false);

watch(
  () => props.query,
  () => {
    showShortcuts.value = false;
  }
);

const pageStartOffset = computed(() => (props.calcResult ? 1 : 0));

const footerHintText = computed(() => {
  if (showShortcuts.value) return 'Back to Search';
  if (props.calcResult && props.activeIndex === 0) return 'Copy Result';
  return 'Go to Page';
});

const toggleShortcuts = () => {
  showShortcuts.value = !showShortcuts.value;
};

const closeShortcuts = () => {
  showShortcuts.value = false;
};

const shortcutsList = [
  { keys: ['⌘', 'K'], label: 'Open global search from any page' },
  { keys: ['↑', '↓'], label: 'Move between matching pages or results' },
  { keys: ['↵'], label: 'Open highlighted page or copy calculation' },
  { keys: ['Esc'], label: 'Close the search menu' }
];

const calcExamples = [
  { expr: '1250 * 1.15', note: 'Multiply & tax factor' },
  { expr: '2400 + 15%', note: 'Add percentage markup' },
  { expr: '15% of 8000', note: 'Compute percentage of value' }
];

defineExpose({
  showShortcuts,
  closeShortcuts
});
</script>

<template>
  <div
    class="qmt-search-popover"
    :class="`qmt-search-popover--${variant || 'topbar'}`"
    role="listbox"
    @mousedown.prevent
  >
    <!-- BODY: Shortcuts Help OR Scrollable Results + Inline Calculator -->
    <div v-if="showShortcuts" class="qmt-search-scroll qmt-search-help-body">
      <div class="help-section">
        <div class="help-section-title">Keyboard Shortcuts</div>
        <div class="help-rows">
          <div v-for="(item, idx) in shortcutsList" :key="idx" class="help-row">
            <span class="help-label">{{ item.label }}</span>
            <span class="help-keys">
              <kbd v-for="(k, ki) in item.keys" :key="ki" class="help-keycap">{{ k }}</kbd>
            </span>
          </div>
        </div>
      </div>

      <div class="help-divider" />

      <div class="help-section">
        <div class="help-section-title">Fast Calculator</div>
        <p class="help-subtitle">
          Type any math expression directly in the search input, then press Enter or click to copy the result.
        </p>
        <div class="help-examples">
          <div v-for="(ex, idx) in calcExamples" :key="idx" class="help-example-row">
            <code class="help-expr">{{ ex.expr }}</code>
            <span class="help-example-note">{{ ex.note }}</span>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="qmt-search-scroll qmt-search-results-body">
      <!-- Inline Calculator Result -->
      <button
        v-if="calcResult"
        type="button"
        class="search-calc-row"
        :class="{ 'is-highlighted': activeIndex === 0 }"
        role="option"
        :aria-selected="activeIndex === 0"
        @mousedown.prevent="emit('copy-calculation', calcResult)"
        @mouseenter="emit('update:activeIndex', 0)"
      >
        <div class="calc-left">
          <div class="calc-icon-box">
            <Calculator :size="16" />
          </div>
          <div class="calc-text-stack">
            <span class="calc-value">= {{ calcResult.formatted }}</span>
            <span class="calc-expression">{{ calcResult.expression }}</span>
          </div>
        </div>
        <div class="calc-right">
          <BaseBadge color="primary" size="sm">Calculator</BaseBadge>
          <span class="calc-copy-hint">
            <Copy :size="13" />
          </span>
        </div>
      </button>

      <!-- Page & Module Matches -->
      <button
        v-for="(item, idx) in results"
        :key="item.id"
        type="button"
        class="search-result-row"
        :class="{
          'is-highlighted': idx + pageStartOffset === activeIndex,
          'is-unsubscribed': !item.subscribed
        }"
        role="option"
        :aria-selected="idx + pageStartOffset === activeIndex"
        @mousedown.prevent="emit('select-item', item)"
        @mouseenter="emit('update:activeIndex', idx + pageStartOffset)"
      >
        <div class="search-result-main">
          <span class="search-result-label">{{ item.label }}</span>
          <span class="search-result-section">{{ item.section }}</span>
        </div>
        <BaseBadge :color="MODULE_BADGE_COLORS[item.moduleId]" size="sm">
          {{ item.module }}
        </BaseBadge>
      </button>

      <div v-if="!calcResult && results.length === 0" class="search-result-empty">
        No matching modules, pages, or calculations found.
      </div>
    </div>

    <!-- FIGMA SEARCH FOOTER (Node 12730:59504) -->
    <div class="qmt-search-footer">
      <button
        v-if="showShortcuts"
        type="button"
        class="sf-back-btn"
        @mousedown.prevent="closeShortcuts"
      >
        <span class="sf-keycap">
          <ArrowLeft :size="13" />
        </span>
        <span class="sf-action-label">Back to Search</span>
      </button>
      <div v-else class="sf-left-hint">
        <span class="sf-keycap" aria-hidden="true">
          <CornerDownLeft :size="13" />
        </span>
        <span class="sf-action-label">{{ footerHintText }}</span>
      </div>

      <button
        type="button"
        class="sf-help-btn"
        :class="{ 'is-active': showShortcuts }"
        title="Keyboard shortcuts & calculator tips"
        aria-label="Toggle keyboard shortcuts and calculator tips"
        :aria-pressed="showShortcuts"
        @mousedown.prevent="toggleShortcuts"
      >
        <HelpCircle :size="16" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.qmt-search-popover {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  right: 0;
  background-color: var(--qmt-dropdown-panel-bg, var(--alias-color-background-surface-elevated, #ffffff));
  border: 1px solid var(--qmt-dropdown-panel-border, var(--alias-color-border-subtle, #e5e5e5));
  border-radius: var(--alias-radius-xl, 12px);
  box-shadow:
    0 16px 32px -6px var(--qmt-color-shadow-medium, rgba(10, 13, 18, 0.16)),
    0 4px 10px -2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.06));
  overflow: hidden;
  display: flex;
  flex-direction: column;
  z-index: 9999;
  text-align: left;
  font-family: var(--qmt-font-family-sans);
}

.qmt-search-results-body {
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 316px;
  overflow-y: auto;
}

.qmt-search-help-body {
  padding: 14px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-height: 316px;
  overflow-y: auto;
}

/* Custom QMT Scrollbar */
.qmt-search-scroll {
  scrollbar-width: thin;
  scrollbar-color: var(--alias-color-border-primary, #d4d4d4) transparent;
}

.qmt-search-scroll::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

.qmt-search-scroll::-webkit-scrollbar-track {
  background: transparent;
  margin: 4px 0;
}

.qmt-search-scroll::-webkit-scrollbar-thumb {
  background-color: var(--alias-color-border-primary, #d4d4d4);
  border-radius: 9999px;
}

.qmt-search-scroll::-webkit-scrollbar-thumb:hover {
  background-color: var(--alias-color-text-tertiary, #737373);
}

/* Calculator Row */
.search-calc-row {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  margin-bottom: 4px;
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  border-radius: var(--alias-radius-lg, 8px);
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  cursor: pointer;
  font-family: inherit;
  text-align: left;
  transition: background-color 140ms ease, border-color 140ms ease;
}

.search-calc-row.is-highlighted,
.search-calc-row:hover {
  border-color: var(--alias-color-brand-blue-primary, #0b529c);
  background-color: var(--alias-color-background-brand-blue-surface-hover, #e1eefd);
}

.calc-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.calc-icon-box {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  color: var(--alias-color-brand-blue-primary, #0b529c);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.calc-text-stack {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.calc-value {
  font-size: var(--qmt-font-size-md, 16px);
  font-weight: 600;
  color: var(--alias-color-brand-blue-primary, #0b529c);
  font-variant-numeric: tabular-nums;
}

.calc-expression {
  font-size: var(--qmt-font-size-xs, 12px);
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.calc-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.calc-copy-hint {
  color: var(--alias-color-brand-blue-primary, #0b529c);
  display: inline-flex;
  align-items: center;
}

/* Result Rows */
.search-result-row {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 12px;
  border: none;
  border-radius: var(--alias-radius-lg, 8px);
  background: transparent;
  cursor: pointer;
  font-family: inherit;
  text-align: left;
  transition: background-color 120ms ease;
}

.search-result-row.is-unsubscribed {
  opacity: 0.72;
}

.search-result-row.is-highlighted,
.search-result-row:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.search-result-main {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.search-result-label {
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.search-result-section {
  font-size: var(--qmt-font-size-xs, 12px);
  color: var(--alias-color-text-tertiary, #737373);
}

.search-result-empty {
  padding: 18px 12px;
  font-size: var(--qmt-font-size-xs, 12px);
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
}

/* Shortcuts & Calculator Tips View */
.help-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.help-section-title {
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0;
  color: var(--alias-color-text-tertiary, #737373);
}

.help-subtitle {
  margin: 0;
  font-size: 12px;
  line-height: 17px;
  color: var(--alias-color-text-tertiary, #737373);
}

.help-rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.help-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.help-label {
  font-size: var(--qmt-font-size-xs, 12px);
  color: var(--alias-color-text-secondary, #404040);
}

.help-keys {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.help-keycap {
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 6px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-family: inherit;
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.help-divider {
  height: 1px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
}

.help-examples {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.help-example-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.help-expr {
  padding: 2px 8px;
  border-radius: 6px;
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  font-size: 12px;
  font-weight: 500;
  color: var(--alias-color-brand-blue-primary, #0b529c);
}

.help-example-note {
  font-size: 12px;
  color: var(--alias-color-text-tertiary, #737373);
}

/* Figma Search Footer (Node 12730:59504) */
.qmt-search-footer {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: 8px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-shrink: 0;
}

.sf-left-hint {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.sf-back-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  font-family: inherit;
}

.sf-keycap {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.sf-action-label {
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.sf-back-btn:hover .sf-action-label {
  color: var(--alias-color-text-secondary, #404040);
}

.sf-help-btn {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}

.sf-help-btn:hover,
.sf-help-btn.is-active {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}
</style>
