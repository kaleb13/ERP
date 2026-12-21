<!--
  Authoritative QMT CalendarPopover Component (Figma 3559:10554)
  ================================================================
  WHEN TO USE:
  - Single date, date range, two-month range, datetime slot picker, datetime h/m/s stepper,
    and quick-action preset range picker across Haleta ERP.
  - Wired into `FormInput` (`type="date"`) for all date fields, and usable standalone inside
    report/table filter popovers (Attendance, Leave Requests, Procurement, Inventory).
  - Supports both Gregorian (`GC`) and Ethiopian (`EC`, 13-month) calendars via `dateFormat.ts`
    while emitting canonical Gregorian ISO strings (`YYYY-MM-DD` / `YYYY-MM-DDTHH:mm:ss`).
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-vue-next';
import BaseButton from '../ui/BaseButton.vue';
import {
  ETHIOPIAN_MONTH_NAMES,
  GREGORIAN_MONTH_NAMES,
  ethiopianToJdn,
  gregorianToJdn,
  jdnToEthiopian,
  jdnToGregorian,
  maxDaysInEthiopianMonth,
  maxDaysInGregorianMonth,
  type CalendarSystem
} from '../../../utils/dateFormat';

export type CalendarPopoverVariant =
  | 'basic'
  | 'basic-range'
  | 'two-month-range'
  | 'month-time'
  | 'month-time-stepper'
  | 'month-quick-action';

export type QuickPresetId =
  | 'today'
  | 'yesterday'
  | 'last-week'
  | 'last-7-days'
  | 'this-month'
  | 'last-30-days'
  | 'custom';

interface DayCell {
  iso: string;
  label: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isDisabled: boolean;
  isSelected: boolean;
  isRangeStart: boolean;
  isRangeEnd: boolean;
  isInRange: boolean;
}

interface Props {
  variant?: CalendarPopoverVariant;
  modelValue?: string;
  rangeValue?: [string, string] | null;
  calendarSystem?: CalendarSystem;
  min?: string;
  max?: string;
  /** Optional custom 30-min time slots for `month-time` variant */
  timeSlots?: string[];
  /** Emit immediately on click in addition to Save */
  autoCommit?: boolean;
  /** Footer button labels */
  saveLabel?: string;
  clearLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'basic',
  modelValue: '',
  rangeValue: null,
  calendarSystem: 'GC',
  min: undefined,
  max: undefined,
  timeSlots: undefined,
  autoCommit: false,
  saveLabel: 'Save',
  clearLabel: 'Clear'
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'update:rangeValue', value: [string, string] | null): void;
  (e: 'save', value: string | [string, string] | null): void;
  (e: 'clear'): void;
  (e: 'cancel'): void;
}>();

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const PRESETS: Array<{ id: QuickPresetId; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last-week', label: 'Last week' },
  { id: 'last-7-days', label: 'Last 7 days' },
  { id: 'this-month', label: 'This month' },
  { id: 'last-30-days', label: 'Last 30 days' },
  { id: 'custom', label: 'Custom range' }
];

const isRangeVariant = computed(() =>
  ['basic-range', 'two-month-range', 'month-quick-action'].includes(props.variant)
);

const pad2 = (n: number) => String(n).padStart(2, '0');
const pad4 = (n: number) => String(n).padStart(4, '0');

const toIsoFromGc = (y: number, m: number, d: number) => `${pad4(y)}-${pad2(m)}-${pad2(d)}`;

const parseIsoDate = (raw?: string | null): { y: number; m: number; d: number } | null => {
  if (!raw) return null;
  const match = String(raw).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
};

const todayGc = (() => {
  const n = new Date();
  return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() };
})();
const todayIsoStr = toIsoFromGc(todayGc.y, todayGc.m, todayGc.d);

const isoToSystemParts = (iso: string, sys: CalendarSystem) => {
  const p = parseIsoDate(iso) || todayGc;
  if (sys === 'GC') return { y: p.y, m: p.m, d: p.d };
  const ec = jdnToEthiopian(gregorianToJdn(p.y, p.m, p.d));
  return { y: ec.year, m: ec.month, d: ec.day };
};

const systemPartsToIso = (y: number, m: number, d: number, sys: CalendarSystem): string => {
  if (sys === 'GC') return toIsoFromGc(y, m, d);
  const gc = jdnToGregorian(ethiopianToJdn(y, m, d));
  return toIsoFromGc(gc.year, gc.month, gc.day);
};

const maxMonthsInSystem = (sys: CalendarSystem) => (sys === 'EC' ? 13 : 12);

const maxDaysInSystemMonth = (y: number, m: number, sys: CalendarSystem) =>
  sys === 'EC' ? maxDaysInEthiopianMonth(y, m) : maxDaysInGregorianMonth(y, m);

const monthNames = computed(() =>
  props.calendarSystem === 'EC' ? ETHIOPIAN_MONTH_NAMES : GREGORIAN_MONTH_NAMES
);

const shiftMonth = (y: number, m: number, delta: number, sys: CalendarSystem) => {
  const total = maxMonthsInSystem(sys);
  let ny = y;
  let nm = m + delta;
  while (nm < 1) {
    nm += total;
    ny -= 1;
  }
  while (nm > total) {
    nm -= total;
    ny += 1;
  }
  return { y: ny, m: nm };
};

const initialAnchorIso = () => {
  if (isRangeVariant.value && props.rangeValue?.[0]) return props.rangeValue[0];
  if (props.modelValue && parseIsoDate(props.modelValue)) return props.modelValue;
  return todayIsoStr;
};

const initialParts = isoToSystemParts(initialAnchorIso(), props.calendarSystem);
const viewYear = ref(initialParts.y);
const viewMonth = ref(initialParts.m);

const nextInitial = shiftMonth(initialParts.y, initialParts.m, 1, props.calendarSystem);
const secondYear = ref(nextInitial.y);
const secondMonth = ref(nextInitial.m);

const draftDate = ref<string>(parseIsoDate(props.modelValue) ? String(props.modelValue).slice(0, 10) : '');
const draftRangeStart = ref<string>(props.rangeValue?.[0] ? String(props.rangeValue[0]).slice(0, 10) : '');
const draftRangeEnd = ref<string>(props.rangeValue?.[1] ? String(props.rangeValue[1]).slice(0, 10) : '');
const activePreset = ref<QuickPresetId>('custom');

// Time picker state (`month-time` and `month-time-stepper`)
const defaultTimeSlots = computed(() => {
  if (props.timeSlots && props.timeSlots.length > 0) return props.timeSlots;
  const slots: string[] = [];
  for (let h = 0; h < 24; h++) {
    for (const min of [0, 30]) {
      const period = h < 12 ? 'AM' : 'PM';
      const displayH = h % 12 === 0 ? 12 : h % 12;
      slots.push(`${displayH}:${pad2(min)} ${period}`);
    }
  }
  return slots;
});

const parseInitialTime = (raw?: string) => {
  const m = String(raw || '').match(/[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return { h24: 9, min: 30, sec: 0 };
  return { h24: Number(m[1]), min: Number(m[2]), sec: Number(m[3] || 0) };
};

const initTime = parseInitialTime(props.modelValue);
const hour12 = ref<number>(initTime.h24 % 12 === 0 ? 12 : initTime.h24 % 12);
const minute = ref<number>(initTime.min);
const second = ref<number>(initTime.sec);
const period = ref<'AM' | 'PM'>(initTime.h24 < 12 ? 'AM' : 'PM');

const selectedSlot = computed(() => `${hour12.value}:${pad2(minute.value)} ${period.value}`);
const formattedTimeReadout = computed(
  () => `${hour12.value}:${pad2(minute.value)}:${pad2(second.value)}${period.value}`
);

const selectTimeSlot = (slot: string) => {
  const m = slot.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return;
  hour12.value = Number(m[1]);
  minute.value = Number(m[2]);
  second.value = 0;
  period.value = m[3].toUpperCase() === 'PM' ? 'PM' : 'AM';
  if (props.autoCommit && draftDate.value) emitSave();
};

const stepHour = (delta: number) => {
  let next = hour12.value + delta;
  if (next > 12) next = 1;
  if (next < 1) next = 12;
  hour12.value = next;
};
const stepMinute = (delta: number) => {
  minute.value = (minute.value + delta + 60) % 60;
};
const stepSecond = (delta: number) => {
  second.value = (second.value + delta + 60) % 60;
};

const h24Value = computed(() => {
  if (period.value === 'AM') return hour12.value === 12 ? 0 : hour12.value;
  return hour12.value === 12 ? 12 : hour12.value + 12;
});

// Dropdowns for `basic` variant Month / Year
const isMonthMenuOpen = ref(false);
const isYearMenuOpen = ref(false);
const yearOptions = computed(() => {
  const base = props.calendarSystem === 'EC' ? viewYear.value : todayGc.y;
  const start = Math.min(base - 10, viewYear.value - 5);
  const end = Math.max(base + 10, viewYear.value + 5);
  const arr: number[] = [];
  for (let y = start; y <= end; y++) arr.push(y);
  return arr;
});

watch(
  () => props.calendarSystem,
  (sys) => {
    const anchor = isoToSystemParts(draftDate.value || draftRangeStart.value || todayIsoStr, sys);
    viewYear.value = anchor.y;
    viewMonth.value = anchor.m;
    const nxt = shiftMonth(anchor.y, anchor.m, 1, sys);
    secondYear.value = nxt.y;
    secondMonth.value = nxt.m;
  }
);

watch(
  () => props.modelValue,
  (val) => {
    if (isRangeVariant.value) return;
    const p = parseIsoDate(val);
    draftDate.value = p ? toIsoFromGc(p.y, p.m, p.d) : '';
    if (p) {
      const sp = isoToSystemParts(draftDate.value, props.calendarSystem);
      viewYear.value = sp.y;
      viewMonth.value = sp.m;
    }
  }
);

watch(
  () => props.rangeValue,
  (val) => {
    if (!isRangeVariant.value) return;
    draftRangeStart.value = val?.[0] ? String(val[0]).slice(0, 10) : '';
    draftRangeEnd.value = val?.[1] ? String(val[1]).slice(0, 10) : '';
  }
);

const buildMonthGrid = (y: number, m: number): DayCell[] => {
  const sys = props.calendarSystem;
  const firstIso = systemPartsToIso(y, m, 1, sys);
  const firstGc = parseIsoDate(firstIso) || todayGc;
  const startDow = new Date(firstGc.y, firstGc.m - 1, firstGc.d).getDay();
  const daysInMonth = maxDaysInSystemMonth(y, m, sys);

  const prev = shiftMonth(y, m, -1, sys);
  const prevDays = maxDaysInSystemMonth(prev.y, prev.m, sys);

  const next = shiftMonth(y, m, 1, sys);

  const cells: DayCell[] = [];
  const totalSlots = 42;

  const rStart = draftRangeStart.value && draftRangeEnd.value
    ? (draftRangeStart.value <= draftRangeEnd.value ? draftRangeStart.value : draftRangeEnd.value)
    : draftRangeStart.value;
  const rEnd = draftRangeStart.value && draftRangeEnd.value
    ? (draftRangeStart.value <= draftRangeEnd.value ? draftRangeEnd.value : draftRangeStart.value)
    : '';

  for (let i = 0; i < totalSlots; i++) {
    let cellY = y;
    let cellM = m;
    let cellD = 1;
    let inCurrentMonth = true;

    if (i < startDow) {
      cellY = prev.y;
      cellM = prev.m;
      cellD = prevDays - (startDow - 1 - i);
      inCurrentMonth = false;
    } else if (i >= startDow + daysInMonth) {
      cellY = next.y;
      cellM = next.m;
      cellD = i - (startDow + daysInMonth) + 1;
      inCurrentMonth = false;
    } else {
      cellD = i - startDow + 1;
    }

    const iso = systemPartsToIso(cellY, cellM, cellD, sys);
    const isDisabled = Boolean(
      (props.min && iso < props.min) || (props.max && iso > props.max)
    );

    const isRangeStart = isRangeVariant.value && Boolean(rStart && iso === rStart);
    const isRangeEnd = isRangeVariant.value && Boolean(rEnd && iso === rEnd);
    const isInRange =
      isRangeVariant.value &&
      Boolean(rStart && rEnd && iso > rStart && iso < rEnd);
    const isSelected = !isRangeVariant.value && Boolean(draftDate.value && iso === draftDate.value);

    cells.push({
      iso,
      label: cellD,
      inCurrentMonth,
      isToday: iso === todayIsoStr,
      isDisabled,
      isSelected,
      isRangeStart,
      isRangeEnd,
      isInRange
    });
  }

  // Trim trailing all-next-month row when 5 rows suffice (matches Figma crisp layout)
  if (cells.slice(35).every((c) => !c.inCurrentMonth)) {
    return cells.slice(0, 35);
  }
  return cells;
};

const primaryGrid = computed(() => buildMonthGrid(viewYear.value, viewMonth.value));
const secondaryGrid = computed(() => buildMonthGrid(secondYear.value, secondMonth.value));

const navigatePrimary = (delta: number) => {
  const next = shiftMonth(viewYear.value, viewMonth.value, delta, props.calendarSystem);
  viewYear.value = next.y;
  viewMonth.value = next.m;
};

const navigateSecondary = (delta: number) => {
  const next = shiftMonth(secondYear.value, secondMonth.value, delta, props.calendarSystem);
  secondYear.value = next.y;
  secondMonth.value = next.m;
};

const handleDayClick = (cell: DayCell) => {
  if (cell.isDisabled) return;
  if (!isRangeVariant.value) {
    draftDate.value = cell.iso;
    if (!cell.inCurrentMonth) {
      const sp = isoToSystemParts(cell.iso, props.calendarSystem);
      viewYear.value = sp.y;
      viewMonth.value = sp.m;
    }
    if (props.autoCommit) emitSave();
    return;
  }

  activePreset.value = 'custom';
  if (!draftRangeStart.value || (draftRangeStart.value && draftRangeEnd.value)) {
    draftRangeStart.value = cell.iso;
    draftRangeEnd.value = '';
  } else if (cell.iso < draftRangeStart.value) {
    draftRangeEnd.value = draftRangeStart.value;
    draftRangeStart.value = cell.iso;
  } else {
    draftRangeEnd.value = cell.iso;
  }
  if (props.autoCommit && draftRangeStart.value && draftRangeEnd.value) emitSave();
};

const shiftGcDays = (baseIso: string, deltaDays: number): string => {
  const p = parseIsoDate(baseIso) || todayGc;
  const d = new Date(p.y, p.m - 1, p.d + deltaDays);
  return toIsoFromGc(d.getFullYear(), d.getMonth() + 1, d.getDate());
};

const applyPreset = (id: QuickPresetId) => {
  activePreset.value = id;
  if (id === 'custom') return;
  if (id === 'today') {
    draftRangeStart.value = todayIsoStr;
    draftRangeEnd.value = todayIsoStr;
  } else if (id === 'yesterday') {
    const y = shiftGcDays(todayIsoStr, -1);
    draftRangeStart.value = y;
    draftRangeEnd.value = y;
  } else if (id === 'last-week') {
    const dow = new Date(todayGc.y, todayGc.m - 1, todayGc.d).getDay();
    draftRangeStart.value = shiftGcDays(todayIsoStr, -dow - 7);
    draftRangeEnd.value = shiftGcDays(todayIsoStr, -dow - 1);
  } else if (id === 'last-7-days') {
    draftRangeStart.value = shiftGcDays(todayIsoStr, -6);
    draftRangeEnd.value = todayIsoStr;
  } else if (id === 'this-month') {
    draftRangeStart.value = toIsoFromGc(todayGc.y, todayGc.m, 1);
    draftRangeEnd.value = toIsoFromGc(todayGc.y, todayGc.m, maxDaysInGregorianMonth(todayGc.y, todayGc.m));
  } else if (id === 'last-30-days') {
    draftRangeStart.value = shiftGcDays(todayIsoStr, -29);
    draftRangeEnd.value = todayIsoStr;
  }
  const sp = isoToSystemParts(draftRangeStart.value, props.calendarSystem);
  viewYear.value = sp.y;
  viewMonth.value = sp.m;
};

const jumpToday = () => {
  const sp = isoToSystemParts(todayIsoStr, props.calendarSystem);
  viewYear.value = sp.y;
  viewMonth.value = sp.m;
  if (isRangeVariant.value) {
    draftRangeStart.value = todayIsoStr;
    draftRangeEnd.value = todayIsoStr;
  } else {
    draftDate.value = todayIsoStr;
  }
};

const jumpNow = () => {
  jumpToday();
  const n = new Date();
  hour12.value = n.getHours() % 12 === 0 ? 12 : n.getHours() % 12;
  minute.value = n.getMinutes();
  second.value = n.getSeconds();
  period.value = n.getHours() < 12 ? 'AM' : 'PM';
};

const formatFooterRange = (iso: string) => {
  if (!iso) return '—';
  const sp = isoToSystemParts(iso, props.calendarSystem);
  const shortMonth = (monthNames.value[sp.m - 1] || '').slice(0, 3);
  return `${shortMonth} ${sp.d}, ${sp.y}`;
};

const rangeSummaryText = computed(() => {
  if (!draftRangeStart.value && !draftRangeEnd.value) return 'Select range';
  const s = formatFooterRange(draftRangeStart.value);
  const e = draftRangeEnd.value ? formatFooterRange(draftRangeEnd.value) : '...';
  return `${s} - ${e}`;
});

const emitSave = () => {
  if (isRangeVariant.value) {
    const val: [string, string] | null =
      draftRangeStart.value && draftRangeEnd.value
        ? [draftRangeStart.value, draftRangeEnd.value]
        : draftRangeStart.value
          ? [draftRangeStart.value, draftRangeStart.value]
          : null;
    emit('update:rangeValue', val);
    emit('save', val);
    return;
  }

  let output = draftDate.value;
  if (output && (props.variant === 'month-time' || props.variant === 'month-time-stepper')) {
    output = `${output}T${pad2(h24Value.value)}:${pad2(minute.value)}:${pad2(second.value)}`;
  }
  emit('update:modelValue', output);
  emit('save', output);
};

const handleClear = () => {
  draftDate.value = '';
  draftRangeStart.value = '';
  draftRangeEnd.value = '';
  activePreset.value = 'custom';
  if (isRangeVariant.value) {
    emit('update:rangeValue', null);
  } else {
    emit('update:modelValue', '');
  }
  emit('clear');
};

const selectMonth = (m: number) => {
  viewMonth.value = m;
  isMonthMenuOpen.value = false;
};
const selectYear = (y: number) => {
  viewYear.value = y;
  isYearMenuOpen.value = false;
};
</script>

<template>
  <div
    :class="['qmt-cal', `qmt-cal--${variant}`]"
    role="dialog"
    aria-label="Calendar date picker"
    @click.stop
  >
    <div class="qmt-cal__body">
      <!-- Quick Actions Rail (`month-quick-action`) -->
      <template v-if="variant === 'month-quick-action'">
        <div class="qmt-cal__presets">
          <button
            v-for="preset in PRESETS"
            :key="preset.id"
            type="button"
            class="qmt-cal__preset-btn"
            :class="{ 'is-active': activePreset === preset.id }"
            @click="applyPreset(preset.id)"
          >
            {{ preset.label }}
          </button>
        </div>
        <div class="qmt-cal__v-divider" />
      </template>

      <!-- Primary Month Column -->
      <div class="qmt-cal__month">
        <!-- `basic` Header: Month & Year dropdowns -->
        <div v-if="variant === 'basic'" class="qmt-cal__header-selects">
          <div class="qmt-cal__dropdown-wrap qmt-cal__dropdown-wrap--month">
            <button
              type="button"
              class="qmt-cal__select-btn"
              @click="isMonthMenuOpen = !isMonthMenuOpen; isYearMenuOpen = false"
            >
              <span>{{ monthNames[viewMonth - 1] }}</span>
              <ChevronDown :size="16" class="qmt-cal__select-icon" />
            </button>
            <div v-if="isMonthMenuOpen" class="qmt-cal__select-menu" role="listbox">
              <button
                v-for="(mName, idx) in monthNames"
                :key="mName"
                type="button"
                role="option"
                :aria-selected="viewMonth === idx + 1"
                class="qmt-cal__select-option"
                :class="{ 'is-selected': viewMonth === idx + 1 }"
                @click="selectMonth(idx + 1)"
              >
                {{ mName }}
              </button>
            </div>
          </div>

          <div class="qmt-cal__dropdown-wrap qmt-cal__dropdown-wrap--year">
            <button
              type="button"
              class="qmt-cal__select-btn"
              @click="isYearMenuOpen = !isYearMenuOpen; isMonthMenuOpen = false"
            >
              <span class="tabular-nums">{{ viewYear }}</span>
              <ChevronDown :size="16" class="qmt-cal__select-icon" />
            </button>
            <div v-if="isYearMenuOpen" class="qmt-cal__select-menu" role="listbox">
              <button
                v-for="yr in yearOptions"
                :key="yr"
                type="button"
                role="option"
                :aria-selected="viewYear === yr"
                class="qmt-cal__select-option tabular-nums"
                :class="{ 'is-selected': viewYear === yr }"
                @click="selectYear(yr)"
              >
                {{ yr }}
              </button>
            </div>
          </div>
        </div>

        <!-- `month-quick-action` Header: title left, chevrons right -->
        <div v-else-if="variant === 'month-quick-action'" class="qmt-cal__header-nav qmt-cal__header-nav--right-arrows">
          <span class="qmt-cal__month-title">{{ monthNames[viewMonth - 1] }} {{ viewYear }}</span>
          <div class="qmt-cal__nav-pair">
            <button type="button" class="qmt-cal__nav-btn" aria-label="Previous month" @click="navigatePrimary(-1)">
              <ChevronLeft :size="16" />
            </button>
            <button type="button" class="qmt-cal__nav-btn" aria-label="Next month" @click="navigatePrimary(1)">
              <ChevronRight :size="16" />
            </button>
          </div>
        </div>

        <!-- Standard `< Month Year >` Header -->
        <div v-else class="qmt-cal__header-nav">
          <button type="button" class="qmt-cal__nav-btn" aria-label="Previous month" @click="navigatePrimary(-1)">
            <ChevronLeft :size="16" />
          </button>
          <span class="qmt-cal__month-title">{{ monthNames[viewMonth - 1] }} {{ viewYear }}</span>
          <button type="button" class="qmt-cal__nav-btn" aria-label="Next month" @click="navigatePrimary(1)">
            <ChevronRight :size="16" />
          </button>
        </div>

        <!-- Weekday Labels -->
        <div class="qmt-cal__weekdays">
          <span v-for="wd in WEEKDAYS" :key="wd">{{ wd }}</span>
        </div>

        <!-- Days Grid -->
        <div class="qmt-cal__days">
          <button
            v-for="cell in primaryGrid"
            :key="cell.iso"
            type="button"
            class="qmt-cal__day"
            :class="{
              'is-outside': !cell.inCurrentMonth,
              'is-today': cell.isToday,
              'is-selected': cell.isSelected,
              'is-range-start': cell.isRangeStart,
              'is-range-end': cell.isRangeEnd,
              'is-in-range': cell.isInRange,
              'is-single-range-day': cell.isRangeStart && cell.isRangeEnd
            }"
            :disabled="cell.isDisabled"
            :aria-label="cell.iso"
            :aria-pressed="cell.isSelected || cell.isRangeStart || cell.isRangeEnd"
            @click="handleDayClick(cell)"
          >
            {{ cell.label }}
          </button>
        </div>
      </div>

      <!-- Second Month (`two-month-range`) -->
      <template v-if="variant === 'two-month-range'">
        <div class="qmt-cal__v-divider" />
        <div class="qmt-cal__month">
          <div class="qmt-cal__header-nav">
            <button type="button" class="qmt-cal__nav-btn" aria-label="Previous month" @click="navigateSecondary(-1)">
              <ChevronLeft :size="16" />
            </button>
            <span class="qmt-cal__month-title">{{ monthNames[secondMonth - 1] }} {{ secondYear }}</span>
            <button type="button" class="qmt-cal__nav-btn" aria-label="Next month" @click="navigateSecondary(1)">
              <ChevronRight :size="16" />
            </button>
          </div>
          <div class="qmt-cal__weekdays">
            <span v-for="wd in WEEKDAYS" :key="`s-${wd}`">{{ wd }}</span>
          </div>
          <div class="qmt-cal__days">
            <button
              v-for="cell in secondaryGrid"
              :key="`s-${cell.iso}`"
              type="button"
              class="qmt-cal__day"
              :class="{
                'is-outside': !cell.inCurrentMonth,
                'is-today': cell.isToday,
                'is-selected': cell.isSelected,
                'is-range-start': cell.isRangeStart,
                'is-range-end': cell.isRangeEnd,
                'is-in-range': cell.isInRange,
                'is-single-range-day': cell.isRangeStart && cell.isRangeEnd
              }"
              :disabled="cell.isDisabled"
              :aria-label="cell.iso"
              :aria-pressed="cell.isSelected || cell.isRangeStart || cell.isRangeEnd"
              @click="handleDayClick(cell)"
            >
              {{ cell.label }}
            </button>
          </div>
        </div>
      </template>

      <!-- Time Slot List (`month-time`) -->
      <template v-if="variant === 'month-time'">
        <div class="qmt-cal__v-divider" />
        <div class="qmt-cal__time-slots">
          <button
            v-for="slot in defaultTimeSlots"
            :key="slot"
            type="button"
            class="qmt-cal__preset-btn qmt-cal__slot-btn"
            :class="{ 'is-active': selectedSlot === slot }"
            @click="selectTimeSlot(slot)"
          >
            {{ slot }}
          </button>
        </div>
      </template>

      <!-- Time Stepper + AM/PM (`month-time-stepper`) -->
      <template v-if="variant === 'month-time-stepper'">
        <div class="qmt-cal__v-divider" />
        <div class="qmt-cal__time-stepper">
          <div class="qmt-cal__spinner-cols">
            <div class="qmt-cal__spinner-col">
              <button type="button" class="qmt-cal__step-btn" aria-label="Increase hour" @click="stepHour(1)">
                <ChevronUp :size="16" />
              </button>
              <span class="qmt-cal__step-val tabular-nums">{{ hour12 }}</span>
              <span class="qmt-cal__step-unit">hour</span>
              <button type="button" class="qmt-cal__step-btn" aria-label="Decrease hour" @click="stepHour(-1)">
                <ChevronDown :size="16" />
              </button>
            </div>
            <div class="qmt-cal__spinner-col">
              <button type="button" class="qmt-cal__step-btn" aria-label="Increase minute" @click="stepMinute(1)">
                <ChevronUp :size="16" />
              </button>
              <span class="qmt-cal__step-val tabular-nums">{{ pad2(minute) }}</span>
              <span class="qmt-cal__step-unit">min</span>
              <button type="button" class="qmt-cal__step-btn" aria-label="Decrease minute" @click="stepMinute(-1)">
                <ChevronDown :size="16" />
              </button>
            </div>
            <div class="qmt-cal__spinner-col">
              <button type="button" class="qmt-cal__step-btn" aria-label="Increase second" @click="stepSecond(1)">
                <ChevronUp :size="16" />
              </button>
              <span class="qmt-cal__step-val tabular-nums">{{ pad2(second) }}</span>
              <span class="qmt-cal__step-unit">sec</span>
              <button type="button" class="qmt-cal__step-btn" aria-label="Decrease second" @click="stepSecond(-1)">
                <ChevronDown :size="16" />
              </button>
            </div>
          </div>

          <div class="qmt-cal__ampm-switch" role="group" aria-label="AM or PM">
            <button
              type="button"
              class="qmt-cal__ampm-btn"
              :class="{ 'is-active': period === 'AM' }"
              @click="period = 'AM'"
            >
              AM
            </button>
            <button
              type="button"
              class="qmt-cal__ampm-btn"
              :class="{ 'is-active': period === 'PM' }"
              @click="period = 'PM'"
            >
              PM
            </button>
          </div>

          <span class="qmt-cal__time-readout tabular-nums">{{ formattedTimeReadout }}</span>

          <div class="qmt-cal__h-divider" />

          <div class="qmt-cal__quick-links">
            <button type="button" class="qmt-cal__text-link" @click="jumpToday">Today</button>
            <button type="button" class="qmt-cal__text-link" @click="jumpNow">Now</button>
          </div>
        </div>
      </template>
    </div>

    <!-- Footer -->
    <div class="qmt-cal__footer">
      <div class="qmt-cal__footer-left">
        <BaseButton
          v-if="variant === 'basic'"
          variant="secondary-gray"
          size="xs"
          class="qmt-cal__footer-btn"
          @click="jumpToday"
        >
          Today
        </BaseButton>
        <button
          v-else-if="variant === 'basic-range'"
          type="button"
          class="qmt-cal__footer-today-link"
          @click="jumpToday"
        >
          Today
        </button>
        <span
          v-else-if="variant === 'month-quick-action'"
          class="qmt-cal__range-summary tabular-nums"
        >
          {{ rangeSummaryText }}
        </span>
      </div>

      <div class="qmt-cal__footer-actions">
        <BaseButton
          variant="secondary-gray"
          size="xs"
          class="qmt-cal__footer-btn"
          @click="handleClear"
        >
          {{ clearLabel }}
        </BaseButton>
        <BaseButton
          variant="primary"
          size="xs"
          class="qmt-cal__footer-btn"
          @click="emitSave"
        >
          {{ saveLabel }}
        </BaseButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.qmt-cal {
  display: inline-flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  background-color: var(--qmt-calendar-bg, #ffffff);
  border: 1px solid var(--qmt-calendar-border, #e5e5e5);
  border-radius: var(--qmt-calendar-radius, 8px);
  box-shadow: var(
    --qmt-calendar-shadow,
    0px 12px 16px -4px rgba(10, 13, 18, 0.08),
    0px 4px 6px -2px rgba(10, 13, 18, 0.03)
  );
  font-family: var(--qmt-font-family-sans);
  letter-spacing: 0;
  color: var(--qmt-calendar-fg, #404040);
  box-sizing: border-box;
}

.qmt-cal__body {
  display: flex;
  align-items: stretch;
  gap: 16px;
}

.qmt-cal__v-divider {
  width: 1px;
  background-color: var(--qmt-calendar-divider, #e5e5e5);
  flex-shrink: 0;
}

.qmt-cal__h-divider {
  height: 1px;
  width: 100%;
  background-color: var(--qmt-calendar-divider, #e5e5e5);
}

.qmt-cal__month {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 252px;
  flex-shrink: 0;
}

/* Header Controls */
.qmt-cal__header-selects {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
}

.qmt-cal__dropdown-wrap {
  position: relative;
}

.qmt-cal__dropdown-wrap--month {
  flex: 1;
  min-width: 0;
}

.qmt-cal__dropdown-wrap--year {
  width: 85px;
  flex-shrink: 0;
}

.qmt-cal__select-btn {
  width: 100%;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 4px 8px;
  background-color: var(--qmt-calendar-bg, #ffffff);
  border: 1px solid var(--qmt-calendar-border, #e5e5e5);
  border-radius: 6px;
  color: var(--qmt-calendar-fg, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  font-family: inherit;
}

.qmt-cal__select-btn:hover {
  background-color: var(--qmt-calendar-day-hover-bg, #f5f5f5);
}

.qmt-cal__select-icon {
  color: var(--qmt-calendar-muted-fg, #737373);
  flex-shrink: 0;
}

.qmt-cal__select-menu {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  max-height: 200px;
  overflow-y: auto;
  z-index: 20;
  background-color: var(--qmt-calendar-bg, #ffffff);
  border: 1px solid var(--qmt-calendar-border, #e5e5e5);
  border-radius: 8px;
  padding: 4px;
  box-shadow: var(--qmt-calendar-shadow);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.qmt-cal__select-option {
  width: 100%;
  border: none;
  background: transparent;
  color: var(--qmt-calendar-fg, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  text-align: left;
  padding: 6px 8px;
  border-radius: 6px;
  cursor: pointer;
  font-family: inherit;
}

.qmt-cal__select-option:hover {
  background-color: var(--qmt-calendar-day-hover-bg, #f5f5f5);
}

.qmt-cal__select-option.is-selected {
  background-color: var(--qmt-calendar-preset-active-bg, #e1eefd);
  color: var(--qmt-calendar-preset-active-fg, #0b529c);
  font-weight: 600;
}

.qmt-cal__header-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  height: 32px;
}

.qmt-cal__header-nav--right-arrows .qmt-cal__month-title {
  text-align: left;
}

.qmt-cal__nav-pair {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.qmt-cal__month-title {
  flex: 1;
  text-align: center;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--qmt-calendar-fg, #404040);
  background: transparent;
}

.qmt-cal__nav-btn {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background-color: var(--qmt-calendar-bg, #ffffff);
  border: 1px solid var(--qmt-calendar-border, #e5e5e5);
  border-radius: 8px;
  color: var(--qmt-calendar-fg, #404040);
  cursor: pointer;
  padding: 0;
}

.qmt-cal__nav-btn:hover {
  background-color: var(--qmt-calendar-day-hover-bg, #f5f5f5);
}

/* Weekday Header & Day Grid */
.qmt-cal__weekdays {
  display: grid;
  grid-template-columns: repeat(7, 36px);
  height: 32px;
  align-items: center;
  text-align: center;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  color: var(--qmt-calendar-muted-fg, #737373);
  background: transparent;
}

.qmt-cal__days {
  display: grid;
  grid-template-columns: repeat(7, 36px);
  row-gap: 4px;
}

.qmt-cal__day {
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 2px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--qmt-calendar-fg, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  padding: 0;
  font-family: inherit;
  transition: background-color 0.12s ease, color 0.12s ease;
}

.qmt-cal__day:hover:not(:disabled):not(.is-selected):not(.is-range-start):not(.is-range-end) {
  background-color: var(--qmt-calendar-day-hover-bg, #f5f5f5);
}

.qmt-cal__day.is-outside {
  color: var(--qmt-calendar-muted-fg, #737373);
  font-weight: 400;
}

.qmt-cal__day.is-today:not(.is-selected):not(.is-range-start):not(.is-range-end) {
  border-color: var(--qmt-calendar-today-border, #e17100);
}

.qmt-cal__day.is-in-range {
  background-color: var(--qmt-calendar-inrange-bg, #e1eefd);
  color: var(--qmt-calendar-inrange-fg, #404040);
  border-radius: 0;
}

.qmt-cal__day.is-selected,
.qmt-cal__day.is-range-start,
.qmt-cal__day.is-range-end {
  background-color: var(--qmt-calendar-selected-bg, #0b529c);
  color: var(--qmt-calendar-selected-fg, #ffffff);
}

.qmt-cal__day.is-range-start:not(.is-single-range-day) {
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}

.qmt-cal__day.is-range-end:not(.is-single-range-day) {
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}

.qmt-cal__day:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* Quick Presets & Time Slots */
.qmt-cal__presets {
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 131px;
  flex-shrink: 0;
}

.qmt-cal__time-slots {
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 131px;
  max-height: 282px;
  overflow-y: auto;
  padding-right: 4px;
  flex-shrink: 0;
}

.qmt-cal__preset-btn {
  width: 100%;
  height: 32px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  padding: 0 12px;
  background-color: var(--qmt-calendar-preset-bg, #f5f5f5);
  border: 1px solid var(--qmt-calendar-preset-border, #e5e5e5);
  border-radius: 8px;
  color: var(--qmt-calendar-fg, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  cursor: pointer;
  white-space: nowrap;
  font-family: inherit;
}

.qmt-cal__slot-btn {
  justify-content: center;
  font-variant-numeric: tabular-nums;
}

.qmt-cal__preset-btn:hover {
  background-color: var(--qmt-calendar-day-hover-bg, #f5f5f5);
}

.qmt-cal__preset-btn.is-active {
  background-color: var(--qmt-calendar-preset-active-bg, #e1eefd);
  border-color: var(--qmt-calendar-preset-active-border, #0b529c);
  color: var(--qmt-calendar-preset-active-fg, #0b529c);
  font-weight: 500;
}

/* Time Stepper (`month-time-stepper`) */
.qmt-cal__time-stepper {
  width: 168px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
}

.qmt-cal__spinner-cols {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.qmt-cal__spinner-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 36px;
}

.qmt-cal__step-btn {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background-color: var(--qmt-calendar-bg, #ffffff);
  border: none;
  border-radius: 8px;
  color: var(--qmt-calendar-fg, #404040);
  cursor: pointer;
}

.qmt-cal__step-btn:hover {
  background-color: var(--qmt-calendar-day-hover-bg, #f5f5f5);
}

.qmt-cal__step-val {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--qmt-calendar-fg, #404040);
}

.qmt-cal__step-unit {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--qmt-calendar-muted-fg, #737373);
}

.qmt-cal__ampm-switch {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  background-color: var(--qmt-calendar-preset-bg, #f5f5f5);
  border: 1px solid var(--qmt-calendar-border, #e5e5e5);
  border-radius: 8px;
}

.qmt-cal__ampm-btn {
  border: none;
  background: transparent;
  color: var(--qmt-calendar-muted-fg, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 6px;
  cursor: pointer;
  font-family: inherit;
}

.qmt-cal__ampm-btn.is-active {
  background-color: var(--qmt-calendar-bg, #ffffff);
  color: var(--qmt-calendar-fg, #404040);
  box-shadow: 0 1px 2px rgba(10, 13, 18, 0.08);
}

.qmt-cal__time-readout {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--qmt-calendar-muted-fg, #737373);
}

.qmt-cal__quick-links {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
}

.qmt-cal__text-link {
  border: none;
  background: transparent;
  color: var(--qmt-calendar-muted-fg, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  cursor: pointer;
  padding: 2px 4px;
  font-family: inherit;
}

.qmt-cal__text-link:hover {
  color: var(--qmt-calendar-fg, #404040);
}

/* Footer */
.qmt-cal__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--qmt-calendar-divider, #e5e5e5);
}

.qmt-cal__footer-left {
  display: flex;
  align-items: center;
  min-width: 0;
}

.qmt-cal__footer-today-link {
  border: none;
  background: transparent;
  color: var(--qmt-calendar-fg, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  padding: 4px 0;
  font-family: inherit;
}

.qmt-cal__footer-today-link:hover {
  color: var(--qmt-calendar-selected-bg, #0b529c);
}

.qmt-cal__range-summary {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--qmt-calendar-fg, #404040);
  white-space: nowrap;
}

.qmt-cal__footer-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.qmt-cal__footer-btn {
  height: 32px;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}
</style>
