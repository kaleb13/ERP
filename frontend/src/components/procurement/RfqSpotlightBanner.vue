<!--
  Approved / Active RFQ Spotlight Banner (Procurement Module Emerald Editorial Card)
  - Mirrors the clean 2-column horizontal announcement layout:
      Left:  Emerald blueprint drafting grid + centered RFQ icon squircle (Procurement module palette)
      Right: Status eyebrow, clickable title, concise scope summary, live milestone progress bar,
             creator BaseAvatar + name + unit on left, formatted dates + count on right, and × dismiss button.
  - Dark-mode safe using QMT semantic CSS tokens (--alias-color-*, --qmt-font-size-*, --qmt-font-family-sans).
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ChevronLeft, ChevronRight, Megaphone, X } from 'lucide-vue-next';
import BaseAvatar from '../common/ui/BaseAvatar.vue';
import MoneyValue from '../common/ui/MoneyValue.vue';
import { formatDisplayDate } from '../../utils/dateFormat';

export interface RfqSpotlightItem {
  id: number;
  rfqNumber: string;
  eyebrow: string;
  title: string;
  description: string;
  stageLabel: string;
  stageStep: number;
  stageTotal: number;
  progressPct: number;
  creatorName: string;
  creatorAvatar?: string;
  unitName: string;
  issuedDate: string;
  closingDate: string;
  linesCount: number;
  invitedCount: number;
  respondedCount: number;
  estimatedValue: number;
  currencyCode: string;
  to: string;
}

interface Props {
  items: RfqSpotlightItem[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'open', item: RfqSpotlightItem): void;
  (e: 'dismiss', id: number): void;
}>();

const currentIndex = ref(0);

const safeItems = computed(() => props.items ?? []);
const totalCount = computed(() => safeItems.value.length);

const activeItem = computed<RfqSpotlightItem | null>(() => {
  if (totalCount.value === 0) return null;
  const idx = Math.min(currentIndex.value, totalCount.value - 1);
  return safeItems.value[idx] ?? null;
});

watch(totalCount, (len) => {
  if (len === 0) {
    currentIndex.value = 0;
  } else if (currentIndex.value >= len) {
    currentIndex.value = Math.max(0, len - 1);
  }
});

const goPrev = () => {
  if (totalCount.value <= 1) return;
  currentIndex.value = (currentIndex.value - 1 + totalCount.value) % totalCount.value;
};

const goNext = () => {
  if (totalCount.value <= 1) return;
  currentIndex.value = (currentIndex.value + 1) % totalCount.value;
};

const handleOpen = () => {
  if (activeItem.value) emit('open', activeItem.value);
};

const handleDismiss = () => {
  if (activeItem.value) emit('dismiss', activeItem.value.id);
};

const formattedAmount = computed(() => {
  if (!activeItem.value) return '';
  const code = activeItem.value.currencyCode || 'ETB';
  const val = Number(activeItem.value.estimatedValue) || 0;
  if (val >= 1_000_000) return `${code} ${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `${code} ${(val / 1_000).toFixed(1)}K`;
  return `${code} ${Math.round(val).toLocaleString('en-US')}`;
});
</script>

<template>
  <Transition name="rfq-spotlight-fade">
    <section
      v-if="activeItem"
      class="rfq-spotlight-card"
      :aria-label="`${activeItem.eyebrow}: ${activeItem.title}`"
    >
      <!-- Close / Dismiss Button -->
      <button
        type="button"
        class="rfq-spotlight-close"
        title="Dismiss"
        aria-label="Dismiss RFQ update"
        @click.stop="handleDismiss"
      >
        <X :size="16" />
      </button>

      <!-- Left Decorative Module-Color Artwork Panel -->
      <div class="rfq-spotlight-art" aria-hidden="true" @click="handleOpen">
        <!-- Drafting grid & concentric circle decoration -->
        <svg class="rfq-art-grid" viewBox="0 0 320 216" preserveAspectRatio="xMidYMid slice" fill="none">
          <defs>
            <radialGradient id="rfqGridMaskGrad" cx="50%" cy="50%" r="58%">
              <stop offset="0%" stop-color="white" stop-opacity="1" />
              <stop offset="75%" stop-color="white" stop-opacity="0.55" />
              <stop offset="100%" stop-color="white" stop-opacity="0" />
            </radialGradient>
            <mask id="rfqGridFadeMask">
              <rect width="320" height="216" fill="url(#rfqGridMaskGrad)" />
            </mask>
          </defs>
          <g mask="url(#rfqGridFadeMask)" stroke="currentColor" stroke-width="1">
            <!-- Vertical blueprint lines -->
            <line x1="68" y1="0" x2="68" y2="216" stroke-opacity="0.16" />
            <line x1="114" y1="0" x2="114" y2="216" stroke-opacity="0.22" stroke-dasharray="3 3" />
            <line x1="160" y1="0" x2="160" y2="216" stroke-opacity="0.14" stroke-dasharray="3 3" />
            <line x1="206" y1="0" x2="206" y2="216" stroke-opacity="0.22" stroke-dasharray="3 3" />
            <line x1="252" y1="0" x2="252" y2="216" stroke-opacity="0.16" />
            <!-- Horizontal blueprint lines -->
            <line x1="0" y1="36" x2="320" y2="36" stroke-opacity="0.12" />
            <line x1="0" y1="62" x2="320" y2="62" stroke-opacity="0.22" stroke-dasharray="3 3" />
            <line x1="0" y1="108" x2="320" y2="108" stroke-opacity="0.14" stroke-dasharray="3 3" />
            <line x1="0" y1="154" x2="320" y2="154" stroke-opacity="0.22" stroke-dasharray="3 3" />
            <line x1="0" y1="180" x2="320" y2="180" stroke-opacity="0.12" />
            <!-- Diagonal construction hairlines -->
            <line x1="92" y1="40" x2="228" y2="176" stroke-opacity="0.14" />
            <line x1="228" y1="40" x2="92" y2="176" stroke-opacity="0.14" />
            <!-- Concentric icon guide rings -->
            <circle cx="160" cy="108" r="72" stroke-opacity="0.16" />
            <circle cx="160" cy="108" r="56" stroke-opacity="0.12" stroke-dasharray="4 4" />
          </g>
        </svg>

        <!-- Centered Primary Brand Icon Tile with RFQ Sidebar Icon -->
        <div class="rfq-art-icon-shell">
          <div class="rfq-art-icon-inner">
            <Megaphone :size="38" :stroke-width="1.5" class="rfq-art-glyph" />
          </div>
        </div>
      </div>

      <!-- Right Editorial Content Panel -->
      <div class="rfq-spotlight-body">
        <Transition name="rfq-content-swap" mode="out-in">
          <div :key="activeItem.id" class="rfq-spotlight-content" @click="handleOpen">
            <!-- Eyebrow -->
            <div class="rfq-eyebrow-row">
              <span class="rfq-eyebrow">{{ activeItem.eyebrow }}</span>
              <span class="rfq-eyebrow-sep" aria-hidden="true">·</span>
              <span class="rfq-eyebrow-code tabular-nums">{{ activeItem.rfqNumber }}</span>
            </div>

            <!-- Headline -->
            <h3 class="rfq-title">{{ activeItem.title }}</h3>

            <!-- Description -->
            <p class="rfq-description">{{ activeItem.description }}</p>

            <!-- Compact Live Progress Strip -->
            <div class="rfq-progress-block">
              <div class="rfq-progress-track" role="progressbar" :aria-valuenow="activeItem.progressPct" aria-valuemin="0" aria-valuemax="100">
                <div class="rfq-progress-fill" :style="{ width: `${activeItem.progressPct}%` }" />
              </div>
              <div class="rfq-progress-meta">
                <span class="rfq-progress-stage">
                  Stage {{ activeItem.stageStep }} of {{ activeItem.stageTotal }} · {{ activeItem.stageLabel }}
                </span>
                <span class="rfq-progress-stats tabular-nums">
                  {{ activeItem.respondedCount }}/{{ activeItem.invitedCount }} responses ·
                  <MoneyValue :value="formattedAmount" />
                </span>
              </div>
            </div>
          </div>
        </Transition>

        <!-- Bottom Attribution Footer (Creator Avatar + Name | Dates + Multi-RFQ Stepper) -->
        <div class="rfq-footer-row">
          <div class="rfq-creator-wrap">
            <BaseAvatar :src="activeItem.creatorAvatar" :name="activeItem.creatorName" size="xs" />
            <span class="rfq-creator-name">{{ activeItem.creatorName }}</span>
            <span v-if="activeItem.unitName" class="rfq-creator-unit">· {{ activeItem.unitName }}</span>
          </div>

          <div class="rfq-footer-right">
            <span class="rfq-date-meta tabular-nums">
              {{ formatDisplayDate(activeItem.issuedDate) }} · Closes {{ formatDisplayDate(activeItem.closingDate) }} · {{ activeItem.linesCount }} {{ activeItem.linesCount === 1 ? 'line' : 'lines' }}
            </span>

            <div v-if="totalCount > 1" class="rfq-pager" @click.stop>
              <button
                type="button"
                class="rfq-pager-btn"
                title="Previous RFQ"
                aria-label="Previous RFQ"
                @click="goPrev"
              >
                <ChevronLeft :size="14" />
              </button>
              <span class="rfq-pager-count tabular-nums">{{ currentIndex + 1 }}/{{ totalCount }}</span>
              <button
                type="button"
                class="rfq-pager-btn"
                title="Next RFQ"
                aria-label="Next RFQ"
                @click="goNext"
              >
                <ChevronRight :size="14" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  </Transition>
</template>

<style scoped>
.rfq-spotlight-card {
  position: relative;
  display: grid;
  grid-template-columns: minmax(220px, 310px) minmax(0, 1fr);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  box-shadow: 0 1px 2px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.04));
  overflow: hidden;
  font-family: var(--qmt-font-family-sans);
  letter-spacing: 0;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.rfq-spotlight-card:hover {
  border-color: var(--alias-color-border-primary, #d4d4d4);
  box-shadow: 0 4px 14px -4px var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.08));
}

/* Dismiss × Button */
.rfq-spotlight-close {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 4;
  width: 30px;
  height: 30px;
  padding: 0;
  border: none;
  border-radius: 9999px;
  background-color: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.rfq-spotlight-close:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

/* Left Artwork Panel (QMT Primary Brand Blue Palette) */
.rfq-spotlight-art {
  position: relative;
  min-height: 204px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(
    circle at 50% 50%,
    var(--alias-color-background-brand-blue-subtle, #e1eefd) 0%,
    var(--alias-color-background-brand-blue-surface, #f1f7fe) 70%
  );
  border-right: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  overflow: hidden;
  cursor: pointer;
}

.rfq-art-grid {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  color: var(--alias-color-icon-brand, #0b529c);
  pointer-events: none;
}

.rfq-art-icon-shell {
  position: relative;
  z-index: 2;
  width: 92px;
  height: 92px;
  padding: 5px;
  border-radius: 24px;
  background: linear-gradient(
    145deg,
    var(--primitive-color-brand-blue-400, #419eef) 0%,
    var(--primitive-color-brand-blue-600, #0c65bd) 56%,
    var(--primitive-color-brand-blue-700, #0b529c) 100%
  );
  box-shadow:
    0 16px 32px -8px rgba(11, 82, 156, 0.34),
    0 4px 12px -2px rgba(12, 101, 189, 0.2),
    inset 0 1px 0 rgba(255, 255, 255, 0.35);
  box-sizing: border-box;
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
}

.rfq-spotlight-card:hover .rfq-art-icon-shell {
  transform: translateY(-2px) scale(1.02);
}

.rfq-art-icon-inner {
  width: 100%;
  height: 100%;
  border-radius: 19px;
  border: 1.5px solid rgba(255, 255, 255, 0.45);
  background: linear-gradient(
    160deg,
    rgba(255, 255, 255, 0.16) 0%,
    rgba(255, 255, 255, 0.04) 100%
  );
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.rfq-art-glyph {
  color: var(--primitive-color-neutral-50, #fafafa);
  filter: drop-shadow(0 2px 4px rgba(11, 82, 156, 0.32));
}

/* Right Editorial Body */
.rfq-spotlight-body {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 16px;
  padding: 22px 28px 20px 28px;
  min-width: 0;
  background: transparent;
}

.rfq-spotlight-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 28px;
  cursor: pointer;
  background: transparent;
}

.rfq-eyebrow-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: transparent;
}

.rfq-eyebrow {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 16px;
  letter-spacing: 0;
  text-transform: uppercase;
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.rfq-eyebrow-sep,
.rfq-eyebrow-code {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
}

.rfq-title {
  margin: 0;
  font-size: var(--qmt-font-size-2xl, 21px);
  font-weight: 600;
  line-height: 28px;
  letter-spacing: 0;
  color: var(--alias-color-text-secondary, #404040);
  transition: color 0.15s ease;
}

.rfq-spotlight-content:hover .rfq-title {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.rfq-description {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  max-width: 68ch;
}

/* Live Progress Bar */
.rfq-progress-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 6px;
  background: transparent;
}

.rfq-progress-track {
  width: 100%;
  height: 4px;
  border-radius: 9999px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
  overflow: hidden;
}

.rfq-progress-fill {
  height: 100%;
  border-radius: 9999px;
  background-color: var(--alias-color-icon-brand, #0b529c);
  transition: width 0.6s cubic-bezier(0.22, 1, 0.36, 1);
}

.rfq-progress-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  background: transparent;
}

.rfq-progress-stage {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  line-height: 16px;
  color: var(--alias-color-text-secondary, #404040);
}

.rfq-progress-stats {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
}

/* Footer Row: Creator Avatar + Meta + Optional Pager */
.rfq-footer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 2px;
  background: transparent;
}

.rfq-creator-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  background: transparent;
}

.rfq-creator-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.rfq-creator-unit {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rfq-footer-right {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  background: transparent;
}

.rfq-date-meta {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}

.rfq-pager {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding-left: 10px;
  border-left: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.rfq-pager-btn {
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
  transition: background-color 0.15s ease, color 0.15s ease;
}

.rfq-pager-btn:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.rfq-pager-count {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
  min-width: 24px;
  text-align: center;
}

/* Transitions */
.rfq-spotlight-fade-enter-active,
.rfq-spotlight-fade-leave-active {
  transition: opacity 0.24s ease, transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
}

.rfq-spotlight-fade-enter-from,
.rfq-spotlight-fade-leave-to {
  opacity: 0;
  transform: translateY(-8px) scale(0.99);
}

.rfq-content-swap-enter-active,
.rfq-content-swap-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.rfq-content-swap-enter-from {
  opacity: 0;
  transform: translateX(10px);
}

.rfq-content-swap-leave-to {
  opacity: 0;
  transform: translateX(-10px);
}

@media (max-width: 860px) {
  .rfq-spotlight-card {
    grid-template-columns: 1fr;
  }

  .rfq-spotlight-art {
    min-height: 136px;
    border-right: none;
    border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  }

  .rfq-art-icon-shell {
    width: 72px;
    height: 72px;
    border-radius: 20px;
  }

  .rfq-art-icon-inner {
    border-radius: 15px;
  }

  .rfq-spotlight-body {
    padding: 18px 18px 16px;
  }

  .rfq-title {
    font-size: var(--qmt-font-size-xl, 18px);
    line-height: 26px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .rfq-spotlight-fade-enter-active,
  .rfq-spotlight-fade-leave-active,
  .rfq-content-swap-enter-active,
  .rfq-content-swap-leave-active,
  .rfq-art-icon-shell,
  .rfq-progress-fill {
    transition: none;
  }
}
</style>
