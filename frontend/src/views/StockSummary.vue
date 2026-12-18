<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import {
  MoreVertical,
  Bell,
  Filter,
  Calendar,
  ChevronDown,
  ExternalLink,
  ScrollText,
  X,
  Pause,
  Play,
  Download,
  RotateCcw
} from 'lucide-vue-next';
import MetricCard from '../components/MetricCard.vue';
import AppBreadcrumb from '../components/AppBreadcrumb.vue';
import AppButton from '../components/AppButton.vue';
import BadgeGroup from '../components/BadgeGroup.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../components/BaseDropdownMenu.vue';
import BaseTabs from '../components/BaseTabs.vue';
import { useToast } from '../composables/useToast';
import { formatDisplayDate } from '../utils/dateFormat';
import {
  warehousesStore,
  alertsStore,
  ledgerStore,
  STATUS_META,
  PERIOD_MULTIPLIERS,
  emitLiveStockMovement,
  resolveInventoryAlert,
  type ValuationPeriod,
  type LedgerPeriod,
  type OperationType,
  type StockStatusKey,
  type StockLedgerEntry,
  type InventoryAlertItem
} from './stockSummaryData';

const router = useRouter();
const { toast } = useToast();

// ─── Live Morph Engine ──────────────────────────────────────────────────────
const isLive = ref(true);
const nowTick = ref(Date.now());
const valuationPeriod = ref<ValuationPeriod>('monthly');
const valuationSort = ref<'default' | 'desc' | 'asc'>('default');
const selectedCategoryFilter = ref<string>('all');
const ledgerTypeFilter = ref<'all' | OperationType>('all');
const ledgerPeriodFilter = ref<LedgerPeriod>('week');

// Hover-only interactive states (everything hover-driven stays hidden until hover)
const hoveredBar = ref<number | null>(null);
const hoveredStatusKey = ref<StockStatusKey | null>(null);

// Modals (only open on explicit click)
const inspectingOperation = ref<StockLedgerEntry | null>(null);
const showAllAlertsModal = ref(false);
const alertsModalTab = ref<'active' | 'resolved'>('active');

// Live animated morph offsets so the donut & bars visibly breathe & morph smoothly
const morphPhase = ref(0);
let initialTickTimeoutId: ReturnType<typeof setTimeout> | null = null;
let morphIntervalId: ReturnType<typeof setInterval> | null = null;
let clockIntervalId: ReturnType<typeof setInterval> | null = null;

// Smoothly morphing display values (interpolated toward target for fluid motion)
const animatedHealthPct = ref(73);
const animatedTotalValue = ref(12500680);
const animatedStockQty = ref(142580);

const activeRafs = new Map<object, number>();
const animateNumber = (
  sourceRef: { value: number },
  target: number,
  duration = 700
) => {
  const existingRaf = activeRafs.get(sourceRef);
  if (existingRaf !== undefined) {
    cancelAnimationFrame(existingRaf);
    activeRafs.delete(sourceRef);
  }
  const start = sourceRef.value;
  const diff = target - start;
  if (Math.abs(diff) < 0.01) {
    sourceRef.value = target;
    return;
  }
  const t0 = performance.now();
  const step = (now: number) => {
    const p = Math.min(1, (now - t0) / duration);
    // Ease out cubic
    const eased = 1 - Math.pow(1 - p, 3);
    sourceRef.value = start + diff * eased;
    if (p < 1) {
      activeRafs.set(sourceRef, requestAnimationFrame(step));
    } else {
      sourceRef.value = target;
      activeRafs.delete(sourceRef);
    }
  };
  activeRafs.set(sourceRef, requestAnimationFrame(step));
};

// Live valuation targets (keep the original 5 categories & 0–600K chart proportion!)
const liveValuationBars = ref([
  { key: 'electronics', label: 'Electronics', value: 320000 },
  { key: 'apparel', label: 'Apparel', value: 250000 },
  { key: 'hardware', label: 'Hardware', value: 78000 },
  { key: 'stationery', label: 'Stationary', value: 520322 },
  { key: 'other', label: 'Other', value: 165000 }
]);

// Live donut distribution targets (starts at exact original proportions)
const liveStatusCounts = ref<Record<StockStatusKey, number>>({
  healthy: 6400,
  low_stock: 1120,
  critical: 512,
  out_of_stock: 400,
  overstocked: 320
});

const runLiveMorphCycle = () => {
  morphPhase.value += 1;
  const phase = morphPhase.value;

  // 1. Apply an authentic live stock movement to store + ledger
  const entry = emitLiveStockMovement('all');
  nowTick.value = Date.now();

  // 2. Morph the Valuation bars smoothly with realistic live fluctuation
  liveValuationBars.value = liveValuationBars.value.map((bar, idx) => {
    const wave = Math.sin(phase * 1.15 + idx * 1.4) * 38000;
    const boost = bar.key === entry.categoryKey ? (entry.valueDelta > 0 ? 42000 : -34000) : 0;
    const baseCenters = [320000, 250000, 145000, 495000, 190000];
    const nextVal = Math.round(
      Math.max(48000, Math.min(575000, baseCenters[idx] + wave + boost + (Math.random() - 0.5) * 28000))
    );
    return { ...bar, value: nextVal };
  });

  // 3. Morph the Donut status slices smoothly so segments visibly glide
  const deltaH = Math.round(Math.sin(phase * 0.9) * 260 + (entry.qtyDelta > 0 ? 140 : -110));
  const deltaLow = Math.round(Math.cos(phase * 1.1) * 140);
  const deltaCrit = Math.round(Math.sin(phase * 1.4 + 1) * 95);
  const deltaOut = Math.round(Math.cos(phase * 0.8 + 2) * 70);
  const deltaOver = Math.round(Math.sin(phase * 1.2 + 3) * 85);

  liveStatusCounts.value = {
    healthy: Math.max(5400, Math.min(7000, 6400 + deltaH)),
    low_stock: Math.max(760, Math.min(1550, 1120 + deltaLow)),
    critical: Math.max(290, Math.min(820, 512 + deltaCrit)),
    out_of_stock: Math.max(220, Math.min(620, 400 + deltaOut)),
    overstocked: Math.max(180, Math.min(560, 320 + deltaOver))
  };
};

const toggleLiveStream = () => {
  isLive.value = !isLive.value;
  if (isLive.value) {
    runLiveMorphCycle();
  }
};

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    inspectingOperation.value = null;
    showAllAlertsModal.value = false;
  }
};

onMounted(() => {
  clockIntervalId = setInterval(() => {
    nowTick.value = Date.now();
  }, 1000);

  // Trigger a gentle initial live morph shortly after mount so it feels alive right away
  morphIntervalId = setInterval(() => {
    if (isLive.value) {
      runLiveMorphCycle();
    }
  }, 3800);

  initialTickTimeoutId = setTimeout(() => {
    if (isLive.value) runLiveMorphCycle();
  }, 1400);

  window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  if (morphIntervalId) clearInterval(morphIntervalId);
  if (initialTickTimeoutId) clearTimeout(initialTickTimeoutId);
  if (clockIntervalId) clearInterval(clockIntervalId);
  activeRafs.forEach((id) => cancelAnimationFrame(id));
  activeRafs.clear();
  window.removeEventListener('keydown', handleKeydown);
});

// ─── Computed Live Metrics ──────────────────────────────────────────────────
const periodMeta = computed(() => PERIOD_MULTIPLIERS[valuationPeriod.value]);

const totalProducts = computed(() =>
  warehousesStore.value.reduce((sum, w) => sum + w.totalProducts, 0)
);

const rawStockQty = computed(() =>
  warehousesStore.value.reduce((sum, w) => sum + w.totalQuantity, 0)
);

const rawTotalValuation = computed(() => {
  const base = warehousesStore.value.reduce(
    (sum, w) => sum + w.categories.reduce((cs, c) => cs + c.value, 0),
    0
  );
  return Math.round(base * periodMeta.value.factor);
});

const lowStockCount = computed(() =>
  warehousesStore.value.reduce((sum, w) => sum + w.lowStockProducts, 0)
);

const trendPct = computed(() => {
  const avg =
    warehousesStore.value.reduce((s, w) => s + w.trendPct, 0) /
    Math.max(1, warehousesStore.value.length);
  const scaled = (avg * periodMeta.value.trendDelta) / 12.3;
  return Number(scaled.toFixed(1));
});

watch(rawTotalValuation, (next) => animateNumber(animatedTotalValue, next, 750), { immediate: true });
watch(rawStockQty, (next) => animateNumber(animatedStockQty, next, 750), { immediate: true });

const formatCompactETB = (val: number): string => {
  if (val >= 1_000_000) return `ETB ${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `ETB ${(val / 1_000).toFixed(1)}K`;
  return `ETB ${Math.round(val).toLocaleString('en-US')}`;
};

const formatETB = (n: number) =>
  'ETB ' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const kpis = computed(() => [
  {
    id: 'value',
    label: 'TOTAL INVENTORY VALUE',
    value: formatCompactETB(animatedTotalValue.value),
    sub: `vs previous ${valuationPeriod.value.replace('ly', '')}`,
    trend: `${trendPct.value >= 0 ? '+' : ''}${trendPct.value}%`,
    isTrend: true
  },
  {
    id: 'products',
    label: 'TOTAL PRODUCTS',
    value: totalProducts.value.toLocaleString('en-US'),
    sub: 'Active catalog'
  },
  {
    id: 'qty',
    label: 'TOTAL STOCK QUANTITY',
    value: Math.round(animatedStockQty.value).toLocaleString('en-US'),
    sub: 'Across 14 warehouses'
  },
  {
    id: 'low_stock',
    label: 'LOW STOCK PRODUCT',
    value: String(lowStockCount.value),
    sub: 'Below order level'
  }
]);

// ─── Inventory Status Distribution (Morphing Donut) ─────────────────────────
const statusData = computed(() => {
  const counts = liveStatusCounts.value;
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  return STATUS_META.map((meta) => ({
    key: meta.key,
    label: meta.label,
    color: meta.color,
    count: counts[meta.key],
    pct: Math.round((counts[meta.key] / total) * 100)
  }));
});

const centerTarget = computed(() => {
  const key = hoveredStatusKey.value || 'healthy';
  const found = statusData.value.find((s) => s.key === key) || statusData.value[0];
  return {
    pct: found.pct,
    label: key === 'healthy' ? 'HEALTH' : found.label.toUpperCase()
  };
});

watch(
  () => centerTarget.value.pct,
  (next) => animateNumber(animatedHealthPct, next, 550),
  { immediate: true }
);

const RADIUS = 70;
const CIRC = 2 * Math.PI * RADIUS;

const donutSegments = computed(() => {
  const total = statusData.value.reduce((sum, s) => sum + s.count, 0) || 1;
  let offset = 0;
  return statusData.value.map((s) => {
    const len = (s.count / total) * CIRC;
    const seg = {
      key: s.key,
      color: s.color,
      dashArray: `${len} ${Math.max(0, CIRC - len)}`,
      dashOffset: -offset
    };
    offset += len;
    return seg;
  });
});

// ─── Inventory Alerts (Hover-Reveal Actions) ────────────────────────────────
const activeAlerts = computed(() => alertsStore.value.filter((a) => !a.resolved));
const resolvedAlerts = computed(() => alertsStore.value.filter((a) => a.resolved));

const alertsModalTabs = computed(() => [
  { id: 'active' as const, label: 'Active Alerts', count: activeAlerts.value.length },
  { id: 'resolved' as const, label: 'Resolved', count: resolvedAlerts.value.length }
]);

const handleAlertAction = (alert: InventoryAlertItem) => {
  const entry = resolveInventoryAlert(alert.id);
  if (!entry) return;
  nowTick.value = Date.now();
  // Reflect resolution immediately in live morphing charts
  liveStatusCounts.value = {
    ...liveStatusCounts.value,
    healthy: Math.min(7200, liveStatusCounts.value.healthy + 180),
    low_stock: Math.max(620, liveStatusCounts.value.low_stock - 120),
    critical: Math.max(220, liveStatusCounts.value.critical - 60)
  };
  liveValuationBars.value = liveValuationBars.value.map((bar) =>
    bar.key === alert.categoryKey
      ? { ...bar, value: Math.min(AXIS_MAX - 18000, bar.value + 48000) }
      : bar
  );
  toast.success(
    alert.actionType === 'reorder' ? 'Reorder restock posted' : 'Alert resolved',
    `${entry.docNumber} logged to Stock Ledger.`
  );
};

// ─── Inventory Valuation Analysis (Morphing Bar Chart) ──────────────────────
const AXIS_MAX = 600000;
const axisTicks = [600000, 400000, 300000, 150000, 0];

const barHeightPct = (val: number): number =>
  Math.max(4, Math.min(100, (val / AXIS_MAX) * 100));

const valuation = computed(() => {
  let list = liveValuationBars.value.map((bar) => ({
    ...bar,
    value: Math.min(AXIS_MAX - 12000, Math.round(bar.value * periodMeta.value.factor))
  }));
  if (selectedCategoryFilter.value !== 'all') {
    list = list.filter((b) => b.key === selectedCategoryFilter.value);
  }
  if (valuationSort.value === 'desc') {
    list = [...list].sort((a, b) => b.value - a.value);
  } else if (valuationSort.value === 'asc') {
    list = [...list].sort((a, b) => a.value - b.value);
  }
  return list;
});

// ─── Stock Ledger Explorer (No Badges, Hover-Reveal Document Button) ────────
const formatRelativeTime = (timestampMs: number, isoDate?: string): string => {
  const diffSec = Math.max(0, Math.floor((nowTick.value - timestampMs) / 1000));
  if (diffSec < 6) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays <= 6) return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
  return isoDate ? formatDisplayDate(isoDate) : formatDisplayDate(new Date(timestampMs).toISOString());
};

const filteredLedger = computed(() => {
  const cutoffMs = (() => {
    const now = nowTick.value;
    if (ledgerPeriodFilter.value === 'today') return now - 24 * 3600 * 1000;
    if (ledgerPeriodFilter.value === 'week') return now - 7 * 24 * 3600 * 1000;
    if (ledgerPeriodFilter.value === 'month') return now - 30 * 24 * 3600 * 1000;
    return 0;
  })();

  return ledgerStore.value.filter((entry) => {
    if (ledgerTypeFilter.value !== 'all' && entry.operationType !== ledgerTypeFilter.value) {
      return false;
    }
    if (cutoffMs > 0 && entry.timestampMs < cutoffMs) {
      return false;
    }
    return true;
  });
});

// ─── CSV Export & Dropdown Menus (Exact Original Buttons, Wired Live) ───────
const exportValuationCsv = () => {
  const rows = [
    ['Category', 'Period', 'Stock Value (ETB)'],
    ...valuation.value.map((b) => [b.label, periodMeta.value.label, b.value.toFixed(2)])
  ];
  const csv = rows.map((r) => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `stock-valuation-${valuationPeriod.value}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast.success('Valuation CSV exported');
};

const valuationFilterItems = computed<DropdownMenuItem[]>(() => [
  { key: 'sec-cat', sectionLabel: 'Category' },
  {
    key: 'cat-all',
    label: 'All Categories',
    selected: selectedCategoryFilter.value === 'all',
    onClick: () => {
      selectedCategoryFilter.value = 'all';
    }
  },
  ...liveValuationBars.value.map((c) => ({
    key: `cat-${c.key}`,
    label: c.label,
    selected: selectedCategoryFilter.value === c.key,
    onClick: () => {
      selectedCategoryFilter.value = c.key;
    }
  })),
  { key: 'div-sort', divider: true },
  { key: 'sec-sort', sectionLabel: 'Sort' },
  {
    key: 'sort-default',
    label: 'Default Order',
    selected: valuationSort.value === 'default',
    onClick: () => {
      valuationSort.value = 'default';
    }
  },
  {
    key: 'sort-desc',
    label: 'Highest Value',
    selected: valuationSort.value === 'desc',
    onClick: () => {
      valuationSort.value = 'desc';
    }
  },
  {
    key: 'sort-asc',
    label: 'Lowest Value',
    selected: valuationSort.value === 'asc',
    onClick: () => {
      valuationSort.value = 'asc';
    }
  }
]);

const valuationPeriodItems = computed<DropdownMenuItem[]>(() =>
  (['daily', 'weekly', 'monthly', 'quarterly'] as ValuationPeriod[]).map((p) => ({
    key: `p-${p}`,
    label: PERIOD_MULTIPLIERS[p].label,
    selected: valuationPeriod.value === p,
    onClick: () => {
      valuationPeriod.value = p;
    }
  }))
);

const valuationMoreItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'toggle-live',
    label: isLive.value ? 'Pause Live Updates' : 'Resume Live Updates',
    icon: isLive.value ? Pause : Play,
    onClick: toggleLiveStream
  },
  {
    key: 'export',
    label: 'Export Valuation CSV',
    icon: Download,
    onClick: exportValuationCsv
  },
  {
    key: 'reset',
    label: 'Reset Filters',
    icon: RotateCcw,
    onClick: () => {
      selectedCategoryFilter.value = 'all';
      valuationSort.value = 'default';
      valuationPeriod.value = 'monthly';
    }
  }
]);

const ledgerPeriodLabels: Record<LedgerPeriod, string> = {
  live: 'All Time',
  today: 'Today',
  week: 'Weekly',
  month: 'Monthly'
};

const ledgerFilterItems = computed<DropdownMenuItem[]>(() => [
  { key: 'sec-op', sectionLabel: 'Movement Type' },
  {
    key: 'op-all',
    label: 'All Movements',
    selected: ledgerTypeFilter.value === 'all',
    onClick: () => {
      ledgerTypeFilter.value = 'all';
    }
  },
  {
    key: 'op-in',
    label: 'Stock In (Receipt)',
    selected: ledgerTypeFilter.value === 'stock_in',
    onClick: () => {
      ledgerTypeFilter.value = 'stock_in';
    }
  },
  {
    key: 'op-out',
    label: 'Stock Out (Delivery)',
    selected: ledgerTypeFilter.value === 'stock_out',
    onClick: () => {
      ledgerTypeFilter.value = 'stock_out';
    }
  },
  {
    key: 'op-trf',
    label: 'Warehouse Transfer',
    selected: ledgerTypeFilter.value === 'transfer',
    onClick: () => {
      ledgerTypeFilter.value = 'transfer';
    }
  },
  {
    key: 'op-adj',
    label: 'Stock Adjustment',
    selected: ledgerTypeFilter.value === 'adjustment',
    onClick: () => {
      ledgerTypeFilter.value = 'adjustment';
    }
  }
]);

const ledgerPeriodItems = computed<DropdownMenuItem[]>(() =>
  (['live', 'today', 'week', 'month'] as LedgerPeriod[]).map((p) => ({
    key: `lp-${p}`,
    label: ledgerPeriodLabels[p],
    selected: ledgerPeriodFilter.value === p,
    onClick: () => {
      ledgerPeriodFilter.value = p;
    }
  }))
);

const ledgerMoreItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'go-ledger',
    label: 'Go to Stock Ledger Page',
    icon: ScrollText,
    onClick: () => {
      router.push('/stock-ledger');
    }
  },
  { key: 'div-ledger', divider: true },
  {
    key: 'ledger-live',
    label: isLive.value ? 'Pause Live Feed' : 'Resume Live Feed',
    icon: isLive.value ? Pause : Play,
    onClick: toggleLiveStream
  },
  {
    key: 'ledger-reset',
    label: 'Reset Ledger Filters',
    icon: RotateCcw,
    onClick: () => {
      ledgerTypeFilter.value = 'all';
      ledgerPeriodFilter.value = 'week';
    }
  }
]);
</script>

<template>
  <div class="stock-summary-page">
    <!-- Standard Breadcrumbs with Feature Badge Group (Exact Original UI) -->
    <AppBreadcrumb :items="[{ label: 'Stock Summary' }]">
      <template #extra>
        <BadgeGroup
          badgeLabel="Inventory v4.0"
          :message="isLive ? 'Live valuation active' : 'Live valuation paused'"
          :color="isLive ? 'brand' : 'gray'"
          size="md"
          :dot="isLive"
          :clickable="true"
          @click="toggleLiveStream"
        />
      </template>
    </AppBreadcrumb>

    <!-- KPI CARDS (Using Centralized MetricCard Component) -->
    <div class="kpi-grid">
      <MetricCard
        v-for="kpi in kpis"
        :key="kpi.id"
        :label="kpi.label"
        :value="kpi.value"
        :subtext="kpi.isTrend ? '' : kpi.sub"
        :show-change="Boolean(kpi.isTrend && kpi.trend)"
        :change="kpi.isTrend ? kpi.trend : undefined"
        :comparison="kpi.isTrend ? kpi.sub : undefined"
        direction="Up"
        sentiment="Positive"
        :show-menu="true"
        @menu-click="kpi.id === 'low_stock' ? (showAllAlertsModal = true) : toggleLiveStream()"
      />
    </div>

    <!-- ROW: STATUS DISTRIBUTION + ALERTS -->
    <div class="split-grid">
      <!-- Status Distribution (Live Morphing Donut) -->
      <div class="card status-card">
        <div class="status-card-header">
          <span class="status-card-title">Inventory Status Distribution</span>
          <span class="status-card-scope">Globally</span>
        </div>
        <div class="distribution-body">
          <div class="donut-wrap">
            <svg class="donut" viewBox="0 0 208 208">
              <circle class="donut-track" cx="104" cy="104" :r="RADIUS" />
              <circle
                v-for="seg in donutSegments"
                :key="seg.key"
                cx="104"
                cy="104"
                :r="RADIUS"
                :stroke="seg.color"
                :stroke-dasharray="seg.dashArray"
                :stroke-dashoffset="seg.dashOffset"
                class="donut-segment"
                :class="{
                  'is-dimmed': hoveredStatusKey !== null && hoveredStatusKey !== seg.key,
                  'is-hovered': hoveredStatusKey === seg.key
                }"
                @mouseenter="hoveredStatusKey = seg.key"
                @mouseleave="hoveredStatusKey = null"
              />
            </svg>
            <div class="donut-center">
              <span class="donut-pct">{{ Math.round(animatedHealthPct) }}%</span>
              <span class="donut-pct-label">{{ centerTarget.label }}</span>
            </div>
          </div>

          <ul class="legend">
            <li
              v-for="s in statusData"
              :key="s.key"
              class="legend-item"
              :class="{ 'is-hovered': hoveredStatusKey === s.key }"
              @mouseenter="hoveredStatusKey = s.key"
              @mouseleave="hoveredStatusKey = null"
            >
              <div class="legend-item-left">
                <span class="legend-dot" :style="{ backgroundColor: s.color }"></span>
                <span class="legend-label">{{ s.label }}</span>
              </div>
              <span class="legend-value">{{ s.count.toLocaleString() }} - {{ s.pct }}%</span>
            </li>
          </ul>
        </div>
      </div>

      <!-- Alerts (Original Clean Layout — Action Button Appears on Hover) -->
      <div class="card">
        <div class="card-header">
          <h3 class="card-title alert-title">
            <Bell :size="16" class="alert-bell" />
            INVENTORY ALERTS
          </h3>
          <a href="#" class="link-view-all" @click.prevent="alertsModalTab = 'active'; showAllAlertsModal = true">
            View All
          </a>
        </div>
        <ul class="alert-list">
          <li v-for="alert in activeAlerts.slice(0, 3)" :key="alert.id" class="alert-item">
            <div class="alert-text">
              <p class="alert-main">{{ alert.title }}</p>
              <p class="alert-sub">{{ alert.sub }}</p>
            </div>
            <div class="hover-action-slot">
              <AppButton
                variant="secondary-gray"
                size="xs"
                @click="handleAlertAction(alert)"
              >
                {{ alert.actionLabel || 'Review' }}
              </AppButton>
            </div>
          </li>
          <li v-if="activeAlerts.length === 0" class="alert-item">
            <div class="alert-text">
              <p class="alert-main">No active inventory alerts</p>
              <p class="alert-sub">All monitored warehouses are within threshold</p>
            </div>
          </li>
        </ul>
      </div>
    </div>

    <!-- INVENTORY VALUATION ANALYSIS (Live Morphing Bars — Tooltip Appears Only on Hover) -->
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">INVENTORY VALUATION ANALYSIS</h3>
          <p class="card-subtitle">Breakdown of {{ formatETB(animatedTotalValue) }} total Value</p>
        </div>
        <div class="header-controls">
          <BaseDropdownMenu :items="valuationFilterItems" align="right" min-width="196px">
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="btn-icon-square"
                :class="{ active: isOpen || selectedCategoryFilter !== 'all' || valuationSort !== 'default' }"
                title="Filter categories"
                @click="toggle"
              >
                <Filter :size="16" />
              </button>
            </template>
          </BaseDropdownMenu>

          <BaseDropdownMenu :items="valuationPeriodItems" align="right" min-width="150px">
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="btn-select"
                :class="{ active: isOpen }"
                @click="toggle"
              >
                <Calendar :size="14" />
                <span>{{ periodMeta.label }}</span>
                <ChevronDown :size="14" />
              </button>
            </template>
          </BaseDropdownMenu>

          <BaseDropdownMenu :items="valuationMoreItems" align="right" min-width="196px">
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="btn-more"
                :class="{ active: isOpen }"
                title="More options"
                @click="toggle"
              >
                <MoreVertical :size="16" />
              </button>
            </template>
          </BaseDropdownMenu>
        </div>
      </div>

      <div class="chart-body">
        <div class="chart-y-axis">
          <span v-for="tick in axisTicks" :key="tick">{{ tick / 1000 }}K</span>
        </div>
        <div class="chart-plot">
          <div class="chart-gridlines">
            <span v-for="tick in axisTicks" :key="tick"></span>
          </div>
          <div class="bars">
            <div
              v-for="(bar, i) in valuation"
              :key="bar.key"
              class="bar-col"
              @mouseenter="hoveredBar = i"
              @mouseleave="hoveredBar = null"
            >
              <div class="bar-area">
                <div
                  class="bar"
                  :class="{ 'bar-active': hoveredBar === i }"
                  :style="{ height: barHeightPct(bar.value) + '%' }"
                >
                  <div v-if="hoveredBar === i" class="bar-tooltip">
                    <span class="tip-cat">{{ bar.label }}</span>
                    <span class="tip-val">{{ formatETB(bar.value) }}</span>
                    <span class="tip-label">Stock Value</span>
                  </div>
                </div>
              </div>
              <span class="bar-label">{{ bar.label }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- STOCK LEDGER EXPLORER (Exact Original Clean Timeline — Zero Badges, Button Appears Only on Hover) -->
    <div class="ledger-section">
      <div class="ledger-header">
        <div>
          <h3 class="ledger-title">Stock Ledger Explorer</h3>
          <p class="card-subtitle">Immutable StockLedger — every movement traces to a StockOperation &amp; Document.</p>
        </div>
        <div class="header-controls">
          <BaseDropdownMenu :items="ledgerFilterItems" align="right" min-width="196px">
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="btn-icon-square"
                :class="{ active: isOpen || ledgerTypeFilter !== 'all' }"
                title="Filter movements"
                @click="toggle"
              >
                <Filter :size="16" />
              </button>
            </template>
          </BaseDropdownMenu>

          <BaseDropdownMenu :items="ledgerPeriodItems" align="right" min-width="145px">
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="btn-select"
                :class="{ active: isOpen }"
                @click="toggle"
              >
                <Calendar :size="14" />
                <span>{{ ledgerPeriodLabels[ledgerPeriodFilter] }}</span>
                <ChevronDown :size="14" />
              </button>
            </template>
          </BaseDropdownMenu>

          <BaseDropdownMenu :items="ledgerMoreItems" align="right" min-width="210px">
            <template #trigger="{ toggle, isOpen }">
              <button
                type="button"
                class="btn-more"
                :class="{ active: isOpen }"
                title="Ledger options"
                @click="toggle"
              >
                <MoreVertical :size="16" />
              </button>
            </template>
          </BaseDropdownMenu>
        </div>
      </div>

      <TransitionGroup name="ledger-feed" tag="ul" class="timeline">
        <li
          v-for="(entry, i) in filteredLedger.slice(0, 6)"
          :key="entry.id"
          class="timeline-item"
        >
          <span class="timeline-dot" :class="{ 'timeline-dot-latest': i === 0 }"></span>
          <div class="timeline-content">
            <span class="timeline-text">
              {{ entry.actor }} {{ entry.actionText }} ({{ entry.docNumber }}) - {{ formatRelativeTime(entry.timestampMs, entry.isoDate) }}
            </span>
            <div class="hover-action-slot">
              <AppButton variant="secondary-gray" size="xs" @click="inspectingOperation = entry">
                Open Stock Operation document
                <template #icon-right>
                  <ExternalLink :size="14" />
                </template>
              </AppButton>
            </div>
          </div>
        </li>
      </TransitionGroup>
    </div>

    <!-- STOCK OPERATION DOCUMENT MODAL (Opens on clicking hover button) -->
    <Teleport to="body">
      <div
        v-if="inspectingOperation"
        class="qmt-modal-backdrop"
        @click.self="inspectingOperation = null"
      >
        <div class="qmt-modal-card" role="dialog" aria-modal="true">
          <div class="qmt-modal-header">
            <h3 class="qmt-modal-title">{{ inspectingOperation.docNumber }}</h3>
            <button
              type="button"
              class="btn-modal-close"
              aria-label="Close"
              @click="inspectingOperation = null"
            >
              <X :size="16" />
            </button>
          </div>
          <div class="qmt-modal-body">
            <div class="doc-meta-grid">
              <div class="doc-meta-item">
                <span class="doc-meta-label">Warehouse</span>
                <span class="doc-meta-val">{{ inspectingOperation.warehouseName }}</span>
              </div>
              <div class="doc-meta-item">
                <span class="doc-meta-label">Posted By</span>
                <span class="doc-meta-val">{{ inspectingOperation.actor }}</span>
              </div>
              <div class="doc-meta-item">
                <span class="doc-meta-label">Date</span>
                <span class="doc-meta-val">{{ formatDisplayDate(inspectingOperation.isoDate) }}</span>
              </div>
              <div class="doc-meta-item">
                <span class="doc-meta-label">Reference</span>
                <span class="doc-meta-val">{{ inspectingOperation.referenceDoc }}</span>
              </div>
              <div class="doc-meta-item">
                <span class="doc-meta-label">Category</span>
                <span class="doc-meta-val">{{ inspectingOperation.categoryLabel }}</span>
              </div>
              <div class="doc-meta-item">
                <span class="doc-meta-label">Value Impact</span>
                <span class="doc-meta-val">
                  {{ inspectingOperation.valueDelta >= 0 ? '+' : '-' }}{{ formatETB(Math.abs(inspectingOperation.valueDelta)) }}
                </span>
              </div>
            </div>

            <div class="doc-lines-wrap">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Item</th>
                    <th>Qty Delta</th>
                    <th>Unit Cost</th>
                    <th>Line Impact</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="line in inspectingOperation.lines" :key="line.sku">
                    <td>{{ line.sku }}</td>
                    <td>{{ line.itemName }}</td>
                    <td>{{ line.qtyDelta >= 0 ? `+${line.qtyDelta}` : line.qtyDelta }} {{ line.uom }}</td>
                    <td>{{ formatETB(line.unitCost) }}</td>
                    <td>{{ line.lineValue >= 0 ? '+' : '-' }}{{ formatETB(Math.abs(line.lineValue)) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-if="inspectingOperation.notes" class="doc-notes">{{ inspectingOperation.notes }}</p>
          </div>
          <div class="qmt-modal-footer">
            <AppButton variant="secondary-gray" size="sm" @click="inspectingOperation = null">
              Close
            </AppButton>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ALL ALERTS MODAL (Opens on clicking View All) -->
    <Teleport to="body">
      <div
        v-if="showAllAlertsModal"
        class="qmt-modal-backdrop"
        @click.self="showAllAlertsModal = false"
      >
        <div class="qmt-modal-card" role="dialog" aria-modal="true">
          <div class="qmt-modal-header">
            <h3 class="qmt-modal-title">Inventory Alerts</h3>
            <button
              type="button"
              class="btn-modal-close"
              aria-label="Close"
              @click="showAllAlertsModal = false"
            >
              <X :size="16" />
            </button>
          </div>
          <div class="qmt-modal-body">
            <BaseTabs v-model="alertsModalTab" :tabs="alertsModalTabs" type="rounded" />
            <ul class="alert-list modal-alert-border">
              <li
                v-for="alert in alertsModalTab === 'active' ? activeAlerts : resolvedAlerts"
                :key="alert.id"
                class="alert-item"
              >
                <div class="alert-text">
                  <p class="alert-main">{{ alert.title }}</p>
                  <p class="alert-sub">{{ alert.sub }}</p>
                </div>
                <div v-if="!alert.resolved" class="hover-action-slot">
                  <AppButton variant="secondary-gray" size="xs" @click="handleAlertAction(alert)">
                    {{ alert.actionLabel || 'Review' }}
                  </AppButton>
                </div>
              </li>
              <li
                v-if="(alertsModalTab === 'active' ? activeAlerts : resolvedAlerts).length === 0"
                class="alert-item"
              >
                <div class="alert-text">
                  <p class="alert-sub">No alerts in this tab.</p>
                </div>
              </li>
            </ul>
          </div>
          <div class="qmt-modal-footer">
            <AppButton variant="secondary-gray" size="sm" @click="showAllAlertsModal = false">
              Close
            </AppButton>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.stock-summary-page {
  animation: fadeIn 0.4s ease-out;
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

/* Generic card */
.card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
}
.card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}
.card-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 700;
  letter-spacing: 0;
  color: var(--alias-color-text-tertiary, #737373);
  text-transform: uppercase;
  margin: 0;
}
.card-subtitle {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 4px 0 0 0;
}

.btn-more {
  background: none;
  border: none;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
}
.btn-more:hover,
.btn-more.active {
  color: var(--alias-color-icon-secondary, #404040);
  background: var(--alias-color-background-hover, #f5f5f5);
}

/* KPI grid */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
}
@media (max-width: 1100px) { .kpi-grid { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 600px) { .kpi-grid { grid-template-columns: 1fr; } }

/* Split row */
.split-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}
@media (max-width: 1024px) { .split-grid { grid-template-columns: 1fr; } }

/* Distribution Card (Live Smooth Morphing Donut) */
.status-card {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.status-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}
.status-card-title {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  text-transform: uppercase;
  color: var(--alias-color-text-secondary, #404040);
  letter-spacing: 0;
}
.status-card-scope {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  text-transform: uppercase;
  color: var(--alias-color-text-tertiary, #737373);
  letter-spacing: 0;
}
.distribution-body {
  display: flex;
  align-items: center;
  gap: 24px;
  width: 100%;
}
.donut-wrap {
  position: relative;
  width: 208px;
  height: 208px;
  flex-shrink: 0;
}
.donut {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}
.donut-track {
  fill: none;
  stroke: var(--alias-color-border-subtle, #e5e5e5);
  stroke-width: 34;
}
.donut-segment {
  fill: none;
  stroke-width: 34;
  stroke-linecap: butt;
  cursor: pointer;
  transition:
    stroke-dasharray 1.15s cubic-bezier(0.22, 1, 0.36, 1),
    stroke-dashoffset 1.15s cubic-bezier(0.22, 1, 0.36, 1),
    stroke-width 0.25s ease,
    opacity 0.25s ease;
}
.donut-segment.is-hovered {
  stroke-width: 38;
}
.donut-segment.is-dimmed {
  opacity: 0.3;
}
.donut-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}
.donut-pct {
  font-size: var(--qmt-font-size-3xl, 26px);
  font-weight: 700;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1;
  letter-spacing: 0;
  font-variant-numeric: tabular-nums;
}
.donut-pct-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  letter-spacing: 0;
  color: var(--alias-color-text-tertiary, #737373);
  text-transform: uppercase;
  margin-top: 4px;
}

.legend {
  list-style: none;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 0;
  margin: 0;
}
.legend-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  cursor: pointer;
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.legend-item.is-hovered {
  transform: translateX(2px);
}
.legend-item.is-hovered .legend-label,
.legend-item.is-hovered .legend-value {
  color: var(--alias-color-text-secondary, #404040);
}
.legend-item-left {
  display: flex;
  align-items: center;
  gap: 8px;
}
.legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.legend-label {
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  transition: color 0.15s ease;
}
.legend-value {
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  font-variant-numeric: tabular-nums;
  transition: color 0.15s ease;
}

/* Alerts (Action Button Hidden Until Row Hover) */
.alert-title { display: flex; align-items: center; gap: 8px; }
.alert-bell { color: var(--alias-color-icon-tertiary, #737373); }
.link-view-all {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 500;
  text-decoration: none;
}
.link-view-all:hover { text-decoration: underline; }
.alert-list { list-style: none; margin: 0; padding: 0; }
.alert-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  transition: background-color 0.15s ease;
}
.alert-item:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}
.alert-item:last-child { border-bottom: none; }
.alert-main {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}
.alert-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 3px 0 0 0;
}

/* Strict Hover-Reveal Slot (Used on Alerts & Stock Ledger Rows) */
.hover-action-slot {
  opacity: 0;
  transform: translateX(6px);
  pointer-events: none;
  transition: opacity 0.18s ease, transform 0.18s ease;
  flex-shrink: 0;
}
.alert-item:hover .hover-action-slot,
.alert-item:focus-within .hover-action-slot,
.timeline-item:hover .hover-action-slot,
.timeline-item:focus-within .hover-action-slot {
  opacity: 1;
  transform: translateX(0);
  pointer-events: auto;
}

/* Header controls */
.header-controls { display: flex; align-items: center; gap: 8px; }
.btn-icon-square {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-icon-square:hover,
.btn-icon-square.active {
  background: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
  color: var(--alias-color-icon-secondary, #404040);
}
.btn-select {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 12px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-select:hover,
.btn-select.active {
  background: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

/* Bar / Candle Chart (Live Smooth Morphing Bars) */
.chart-body {
  display: flex;
  gap: 12px;
  padding: 28px 24px 16px 24px;
  height: 360px;
}
.chart-y-axis {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-end;
  padding-bottom: 28px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  width: 36px;
  flex-shrink: 0;
}
.chart-plot {
  position: relative;
  flex: 1;
}
.chart-gridlines {
  position: absolute;
  inset: 0 0 28px 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.chart-gridlines span {
  display: block;
  border-top: 1px dashed var(--alias-color-border-subtle, #e5e5e5);
  height: 0;
}
.bars {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: stretch;
  gap: 28px;
  padding: 0 16px;
}
.bar-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  cursor: pointer;
}
.bar-area {
  position: relative;
  flex: 1;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.bar {
  position: relative;
  width: 100%;
  max-width: 110px;
  background: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  border-radius: 8px 8px 0 0;
  transition:
    height 1.15s cubic-bezier(0.22, 1, 0.36, 1),
    background-color 0.2s ease,
    border-color 0.2s ease;
}
.bar-active {
  z-index: 20;
  background: var(--alias-color-background-brand-blue-subtle, #e1eefd);
  border-color: var(--alias-color-border-brand, #83bff6);
}
.bar-label {
  text-align: center;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  height: 28px;
  line-height: 28px;
}
.bar-tooltip {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  box-shadow: 0 10px 20px -5px var(--qmt-color-shadow-medium, rgba(10, 13, 18, 0.14));
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  white-space: nowrap;
  z-index: 25;
  pointer-events: none;
  animation: tipFade 0.15s ease-out;
}
@keyframes tipFade {
  from { opacity: 0; transform: translate(-50%, 4px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}
.tip-cat { font-size: var(--qmt-font-size-xs, 11px); font-weight: 600; color: var(--alias-color-text-secondary, #404040); }
.tip-val { font-size: var(--qmt-font-size-sm, 13px); font-weight: 700; color: var(--alias-color-text-secondary, #404040); font-variant-numeric: tabular-nums; }
.tip-label { font-size: var(--qmt-font-size-xs, 11px); color: var(--alias-color-text-tertiary, #737373); }

/* Ledger (Exact Original No-Card / No-Background Timeline — Zero Badges) */
.ledger-section {
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 4px 4px 0 4px;
}
.ledger-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  border: none;
  padding: 0;
}
.ledger-title {
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 700;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}
.ledger-section .card-subtitle {
  color: var(--alias-color-text-tertiary, #737373);
}

.timeline {
  list-style: none;
  padding: 22px 4px 8px 4px;
  margin: 0;
}
.timeline-item {
  position: relative;
  padding: 4px 8px 26px 24px;
  margin-left: -4px;
  border-radius: 8px;
  transition: background-color 0.15s ease;
}
.timeline-item:last-child { padding-bottom: 4px; }
.timeline-item::before {
  content: '';
  position: absolute;
  left: 7px;
  top: 19px;
  bottom: -2px;
  width: 1.5px;
  background: var(--alias-color-border-subtle, #e5e5e5);
}
.timeline-item:last-child::before { display: none; }
.timeline-dot {
  position: absolute;
  left: 3.5px;
  top: 10px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--alias-color-icon-tertiary, #737373);
  transition: background-color 0.25s ease;
}
.timeline-dot-latest {
  background: var(--alias-color-icon-secondary, #404040);
}
.timeline-content {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  min-height: 28px;
}
.timeline-text {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}
.timeline-item:hover .timeline-text {
  color: var(--alias-color-text-secondary, #404040);
}

/* Smooth entry animation when new live movements arrive */
.ledger-feed-enter-active,
.ledger-feed-leave-active {
  transition: all 0.4s cubic-bezier(0.22, 1, 0.36, 1);
}
.ledger-feed-enter-from {
  opacity: 0;
  transform: translateY(-10px);
}
.ledger-feed-leave-to {
  opacity: 0;
  transform: translateY(10px);
}
.ledger-feed-move {
  transition: transform 0.4s cubic-bezier(0.22, 1, 0.36, 1);
}

/* Modals (Clean QMT Overlay — Common Top Anchor) */
.qmt-modal-backdrop {
  position: fixed;
  inset: 0;
  background: var(--alias-color-background-overlay, rgba(10, 13, 18, 0.45));
  backdrop-filter: blur(2px);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: var(--qmt-modal-top-offset, clamp(48px, 7vh, 72px)) 24px var(--qmt-modal-bottom-offset, 40px);
  z-index: 9999;
}
.qmt-modal-card {
  width: 100%;
  max-width: 660px;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  box-shadow: 0 20px 30px -10px var(--qmt-color-shadow-strong, rgba(10, 13, 18, 0.2));
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.qmt-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}
.qmt-modal-title {
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}
.btn-modal-close {
  width: 32px;
  height: 32px;
  border-radius: 9999px;
  background: transparent;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.btn-modal-close:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}
.qmt-modal-body {
  padding: 20px 24px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.qmt-modal-footer {
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  background: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  justify-content: flex-end;
}
.doc-meta-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  padding: 16px;
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
}
.doc-meta-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.doc-meta-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}
.doc-meta-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}
.doc-lines-wrap {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  overflow-x: auto;
}
.doc-notes {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 0;
}
.modal-alert-border {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  overflow: hidden;
}

@media (max-width: 768px) {
  .card-header {
    padding: 14px 16px;
    flex-wrap: wrap;
    gap: 10px;
  }

  .status-card {
    padding: 16px;
    gap: 14px;
  }

  .distribution-body {
    flex-direction: column;
    align-items: center;
    gap: 16px;
  }

  .donut-wrap {
    width: 172px;
    height: 172px;
  }

  .donut-pct {
    font-size: 22px;
  }

  .donut-pct-label {
    font-size: 10px;
  }

  .legend {
    width: 100%;
    gap: 10px;
  }

  .legend-item {
    font-size: 12.5px;
    gap: 8px;
  }

  .doc-meta-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }
}
</style>
