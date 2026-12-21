<!--
  Authoritative QMT MoneyValue Component
  ==============================================================================
  WHEN TO USE:
  - Anywhere monetary amounts are rendered in tables, sub-tables, stat boxes,
    KPI cards, and detail dossiers.
  - Always renders the currency code/symbol IN FRONT of the numeric figure,
    in a smaller font size (`0.8em`) and Tertiary color (`#737373`), with
    baseline alignment and `tabular-nums` on the amount.
-->
<script setup lang="ts">
import { computed } from 'vue';
import {
  formatMoneyParts,
  splitCurrencyValue,
  type ParsedMoneyParts
} from '../../../utils/currencyFormat';

interface Props {
  /** Pre-formatted money string (e.g. "ETB 12,500.00", "ETB 7.75M"). */
  value?: string | number | null;
  /** Raw numeric amount (used when `value` is omitted). */
  amount?: number | null;
  /** Currency code/symbol when using `amount` (defaults to "ETB"). */
  currency?: string;
  /** Decimal precision when using `amount` (defaults to 2). */
  fractionDigits?: number;
  /** Fallback string when null/empty. */
  fallback?: string;
  /** Force currency prefix to inherit the parent's semantic color instead of tertiary gray. */
  inheritColor?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  value: undefined,
  amount: undefined,
  currency: 'ETB',
  fractionDigits: 2,
  fallback: '—',
  inheritColor: false
});

const parts = computed<ParsedMoneyParts | null>(() => {
  if (props.amount !== undefined && props.amount !== null) {
    return formatMoneyParts(props.amount, props.currency, props.fractionDigits);
  }
  if (props.value !== undefined && props.value !== null) {
    return splitCurrencyValue(props.value);
  }
  return null;
});

const plainText = computed(() => {
  if (props.value !== undefined && props.value !== null && String(props.value).trim() !== '') {
    return String(props.value);
  }
  return props.fallback;
});
</script>

<template>
  <span v-if="parts" class="qmt-money" :class="{ 'qmt-money--inherit-color': inheritColor }">
    <span v-if="parts.sign" class="qmt-money-sign">{{ parts.sign }}</span>
    <span class="qmt-money-currency">{{ parts.currency }}</span>
    <span class="qmt-money-amount">{{ parts.amount }}</span>
  </span>
  <span v-else class="qmt-money-plain">{{ plainText }}</span>
</template>

<style scoped>
.qmt-money {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.qmt-money-sign {
  margin-right: -2px;
}

.qmt-money-currency {
  color: var(--qmt-money-currency-color, var(--alias-color-text-tertiary, #737373));
  opacity: var(--qmt-money-currency-opacity, 1);
  font-size: 0.8em;
  font-weight: 500;
  letter-spacing: 0;
  line-height: 1;
}

.qmt-money--inherit-color .qmt-money-currency {
  color: inherit;
  opacity: 0.82;
}

.qmt-money-amount {
  font-variant-numeric: tabular-nums;
}

.qmt-money-plain {
  font-variant-numeric: tabular-nums;
}
</style>
