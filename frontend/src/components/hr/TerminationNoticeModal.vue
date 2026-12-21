<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { AlertTriangle, X, ArrowRight } from 'lucide-vue-next';
import AppButton from '../common/ui/AppButton.vue';
import BaseAlert from '../common/ui/BaseAlert.vue';
import { formatDisplayDate } from '../../utils/dateFormat';

export interface TerminationNoticePayload {
  caseId?: number | string;
  caseNumber: string;
  employeeName?: string;
  noticeStartDate: string; // YYYY-MM-DD
  noticeEndDate: string;   // YYYY-MM-DD
  terminationGround: string;
}

const props = defineProps<{
  modelValue: boolean;
  notice: TerminationNoticePayload | null;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  'view-case': [notice: TerminationNoticePayload];
}>();

const nowTick = ref(Date.now());
let timerId: ReturnType<typeof setInterval> | null = null;

onMounted(() => {
  timerId = setInterval(() => {
    nowTick.value = Date.now();
  }, 30000);
});

onUnmounted(() => {
  if (timerId) clearInterval(timerId);
});

const remaining = computed(() => {
  if (!props.notice?.noticeEndDate) return { days: 0, hours: 0, minutes: 0, expired: true };
  const endMs = new Date(`${props.notice.noticeEndDate}T23:59:59`).getTime();
  const diffMs = Math.max(0, endMs - nowTick.value);
  if (diffMs <= 0) return { days: 0, hours: 0, minutes: 0, expired: true };
  const totalMins = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const minutes = totalMins % 60;
  return { days, hours, minutes, expired: false };
});

const pad2 = (n: number) => String(n).padStart(2, '0');
</script>

<template>
  <Teleport to="body">
    <div
      v-if="modelValue && notice"
      class="tn-backdrop"
      @click.self="emit('update:modelValue', false)"
    >
      <div class="tn-dialog" role="dialog" aria-modal="true" aria-labelledby="tn-modal-title">
        <!-- Header (Figma 7303:177102) -->
        <div class="tn-header">
          <div class="tn-title-row">
            <AlertTriangle :size="20" class="tn-warn-icon" />
            <h2 id="tn-modal-title" class="tn-title">Termination Notice Information</h2>
          </div>
          <button
            type="button"
            class="tn-close-btn"
            aria-label="Close"
            @click="emit('update:modelValue', false)"
          >
            <X :size="18" />
          </button>
        </div>

        <!-- Body -->
        <div class="tn-body">
          <!-- Live Countdown Block -->
          <div class="tn-countdown-wrap">
            <span class="tn-countdown-label">
              {{ remaining.expired ? 'Notice Period Completed' : 'Notice Period Remaining' }}
            </span>
            <div class="tn-countdown-pill">
              <div class="tn-unit">
                <span class="tn-num">{{ pad2(remaining.days) }}</span>
                <span class="tn-unit-lbl">Days</span>
              </div>
              <span class="tn-colon">:</span>
              <div class="tn-unit">
                <span class="tn-num">{{ pad2(remaining.hours) }}</span>
                <span class="tn-unit-lbl">Hours</span>
              </div>
              <span class="tn-colon">:</span>
              <div class="tn-unit">
                <span class="tn-num">{{ pad2(remaining.minutes) }}</span>
                <span class="tn-unit-lbl">Minutes</span>
              </div>
            </div>
          </div>

          <!-- Notice Start / End Dates Box -->
          <div class="tn-info-box tn-dates-grid">
            <div class="tn-field">
              <span class="tn-field-lbl">Notice Start Date</span>
              <span class="tn-field-val">{{ formatDisplayDate(notice.noticeStartDate) }}</span>
            </div>
            <div class="tn-field tn-field--right">
              <span class="tn-field-lbl">Notice End Date</span>
              <span class="tn-field-val">{{ formatDisplayDate(notice.noticeEndDate) }}</span>
            </div>
          </div>

          <!-- Termination Case Reference & Ground Box -->
          <div class="tn-info-box tn-ref-stack">
            <span class="tn-field-lbl">Termination Case Reference · {{ notice.caseNumber }}</span>
            <div class="tn-ground-row">
              <span class="tn-ground-prefix">Termination Ground:</span>
              <span class="tn-ground-val">{{ notice.terminationGround }}</span>
            </div>
          </div>

          <!-- Important Notice (Authoritative QMT BaseAlert) -->
          <BaseAlert
            type="subtle"
            status="warning"
            title="Important Notice"
            description="Please note that after the notice period ends, the approval process for the termination will begin. If you believe this termination is not appropriate, you may submit a complaint."
          />
        </div>

        <!-- Footer -->
        <div class="tn-footer">
          <AppButton variant="secondary-gray" size="sm" @click="emit('update:modelValue', false)">
            Close
          </AppButton>
          <AppButton variant="primary" size="sm" @click="emit('view-case', notice)">
            View Case
            <template #icon-right><ArrowRight :size="14" /></template>
          </AppButton>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.tn-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1250;
  background-color: rgba(0, 0, 0, 0.35);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: var(--qmt-modal-top-offset, clamp(48px, 7vh, 72px)) 24px var(--qmt-modal-bottom-offset, 40px);
}

.tn-dialog {
  width: 100%;
  max-width: 600px;
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  display: flex;
  flex-direction: column;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 20px 44px rgba(0, 0, 0, 0.14);
}

.tn-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px 12px;
}

.tn-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tn-warn-icon {
  color: var(--alias-color-text-warning, #e17100);
  flex-shrink: 0;
}

.tn-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--alias-color-text-warning, #e17100);
}

.tn-close-btn {
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  display: inline-flex;
}

.tn-close-btn:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
}

.tn-body {
  padding: 8px 24px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tn-countdown-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
}

.tn-countdown-label {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.tn-countdown-pill {
  display: inline-flex;
  align-items: center;
  gap: 18px;
  padding: 16px 28px;
  border-radius: 14px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.tn-unit {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 52px;
}

.tn-num {
  font-size: var(--qmt-font-size-3xl, 32px);
  font-weight: 700;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
  color: var(--alias-color-text-secondary, #404040);
}

.tn-unit-lbl {
  font-size: 12px;
  color: var(--alias-color-text-tertiary, #737373);
  margin-top: 2px;
}

.tn-colon {
  font-size: 20px;
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  margin-bottom: 14px;
}

.tn-info-box {
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 14px 18px;
  background-color: var(--alias-color-background-primary, #fafafa);
}

.tn-dates-grid {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.tn-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.tn-field--right {
  text-align: right;
}

.tn-field-lbl {
  font-size: 12px;
  color: var(--alias-color-text-tertiary, #737373);
}

.tn-field-val {
  font-size: var(--qmt-font-size-md, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.tn-ref-stack {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tn-ground-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.tn-ground-prefix {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.tn-ground-val {
  font-size: 16px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.tn-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}
</style>
