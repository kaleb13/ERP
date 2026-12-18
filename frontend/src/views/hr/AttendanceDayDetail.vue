<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import {
  Lock, Unlock, MoreVertical, CheckCircle2,
  XCircle, ArrowDownLeft, ArrowUpRight, AlertTriangle, X, Eye
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import BaseAlert from '../../components/BaseAlert.vue';
import BaseBadge from '../../components/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/BaseDropdownMenu.vue';
import FormInput from '../../components/FormInput.vue';
import FormSelect from '../../components/FormSelect.vue';
import FormTextarea from '../../components/FormTextarea.vue';
import QuickCreateModal from '../../components/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import {
  ATTENDANCE_EXCEPTION_TYPE_OPTIONS,
  getAttendanceDayById,
  getPunchesForDay,
  getExceptionsForDay,
  createAttendanceException,
  resolveAttendanceException,
  formatStatusLabel,
  getDayStatusBadgeColor,
  formatExceptionType,
  getExceptionTypeColor,
  formatExceptionState,
  getExceptionStateColor,
  type AttendanceExceptionType,
  type AttendanceExceptionRecord
} from './attendanceData';

const route = useRoute();
const { toast } = useToast();

const dayId = computed(() => Number(route.params.id));
const day = computed(() => getAttendanceDayById(dayId.value));
const dayPunches = computed(() => (day.value ? getPunchesForDay(day.value) : []));
const linkedExceptions = computed(() => (day.value ? getExceptionsForDay(day.value.id) : []));

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Daily Attendance', to: '/hr/attendance' },
  {
    label: day.value
      ? `${day.value.employee_name} — ${formatDisplayDate(day.value.date)}`
      : 'Daily Attendance Breakdown'
  }
]);

const formatHoursFromMinutes = (mins: number) => {
  if (!mins || mins <= 0) return '0.00 hrs';
  return `${(mins / 60).toFixed(2)} hrs`;
};

const getInitials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

// ─── Create Attendance Exception Modal (Triggered for Late Status) ───────────
const showCreateExceptionModal = ref(false);
const exceptionForm = ref<{
  exception_type: AttendanceExceptionType;
  requested_in: string;
  requested_out: string;
  employee_note: string;
}>({
  exception_type: 'late_arrival',
  requested_in: '',
  requested_out: '',
  employee_note: ''
});
const exceptionErrors = ref<{ exception_type?: string; employee_note?: string }>({});

const recordedComparisonLabel = computed(() => {
  if (!day.value) return '—';
  const actual = day.value.first_in_at || 'No punch';
  const lateTag = day.value.late_minutes > 0 ? ` (+${day.value.late_minutes}m late)` : '';
  return `${day.value.scheduled_start} → ${actual}${lateTag}`;
});

const openCreateExceptionModal = () => {
  if (!day.value) return;
  exceptionForm.value = {
    exception_type: 'late_arrival',
    requested_in: day.value.scheduled_start || day.value.first_in_at || '',
    requested_out: day.value.last_out_at || day.value.scheduled_end || '',
    employee_note: ''
  };
  exceptionErrors.value = {};
  showCreateExceptionModal.value = true;
};

const handleSaveException = () => {
  if (!day.value) return;

  const errors: typeof exceptionErrors.value = {};
  if (!exceptionForm.value.exception_type) {
    errors.exception_type = 'Exception type is required.';
  }
  if (!exceptionForm.value.employee_note.trim()) {
    errors.employee_note = 'Justification note is required.';
  }
  exceptionErrors.value = errors;
  if (Object.keys(errors).length > 0) {
    toast.error('Validation Error', 'Please complete the required exception fields.');
    return;
  }

  const created = createAttendanceException({
    day: day.value,
    exception_type: exceptionForm.value.exception_type,
    requested_in: exceptionForm.value.requested_in,
    requested_out: exceptionForm.value.requested_out,
    employee_note: exceptionForm.value.employee_note
  });

  showCreateExceptionModal.value = false;
  toast.success(
    'Attendance Exception Created',
    `Logged ${formatExceptionType(created.exception_type)} exception for ${day.value.employee_name}.`
  );
};

// ─── Review / Regularize Exception Modal ─────────────────────────────────────
const reviewingException = ref<AttendanceExceptionRecord | null>(null);
const reviewForm = ref({
  requested_in: '',
  requested_out: '',
  reviewer_note: ''
});

const openReviewModal = (ex: AttendanceExceptionRecord) => {
  reviewingException.value = ex;
  reviewForm.value = {
    requested_in: ex.requested_in || day.value?.scheduled_start || '08:30',
    requested_out: ex.requested_out || day.value?.scheduled_end || '17:30',
    reviewer_note: ''
  };
};

const submitReview = (state: 'justified' | 'regularized' | 'rejected') => {
  if (!reviewingException.value) return;
  const ex = reviewingException.value;
  resolveAttendanceException(ex.id, state, {
    requested_in: reviewForm.value.requested_in,
    requested_out: reviewForm.value.requested_out,
    reviewer_note: reviewForm.value.reviewer_note
  });
  toast.success('Exception Updated', `Exception for ${ex.employee_name} marked as ${formatExceptionState(state)}.`);
  reviewingException.value = null;
};

const getExceptionRowMenuItems = (ex: AttendanceExceptionRecord): DropdownMenuItem[] => [
  {
    key: 'review',
    label: ex.exception_state === 'open' ? 'Regularize' : 'View',
    icon: ex.exception_state === 'open' ? CheckCircle2 : Eye,
    onClick: () => openReviewModal(ex)
  }
];

onMounted(() => {
  if (route.query.createException === '1' && day.value?.day_status === 'late') {
    openCreateExceptionModal();
  }
});
</script>

<template>
  <div class="attendance-detail-page">
    <!-- Transparent Canvas Breadcrumb (Zero Card, Zero Back Button) -->
    <div class="breadcrumb-strip">
      <AppBreadcrumb :items="breadcrumbItems" noMargin>
        <template #badge>
          <BaseBadge
            v-if="day"
            type="pill-color"
            :color="getDayStatusBadgeColor(day.day_status)"
            :dot="day.day_status === 'on_duty'"
            size="sm"
          >
            {{ formatStatusLabel(day.day_status) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>
    </div>

    <div v-if="!day" class="detail-card empty-card">
      <h2 class="empty-title">Attendance Record Not Found</h2>
      <p class="empty-desc">
        The requested daily attendance breakdown record does not exist or could not be loaded.
      </p>
    </div>

    <div v-else class="detail-stack">
      <!-- 1. Hero Identity Card -->
      <section class="detail-card hero-card">
        <div class="hero-left">
          <div class="hero-avatar">
            <img v-if="day.avatar" :src="day.avatar" :alt="day.employee_name" class="hero-avatar-img" />
            <span v-else class="hero-avatar-initials">{{ getInitials(day.employee_name) }}</span>
          </div>

          <div class="hero-identity">
            <div class="hero-name-row">
              <h1 class="hero-name">{{ day.employee_name }}</h1>
              <BaseBadge
                type="pill-color"
                :color="day.has_system_account ? 'blue' : 'purple'"
                size="sm"
              >
                {{ day.has_system_account ? 'System Account' : 'No System Account (HR Managed)' }}
              </BaseBadge>
            </div>
            <p class="hero-meta">
              <span>{{ day.employee_code }}</span>
              <span>&bull;</span>
              <span>{{ day.employee_role }}</span>
              <span>&bull;</span>
              <span>{{ day.org_unit_name }}</span>
            </p>
            <p class="hero-location">Works at {{ day.entity_name }}</p>
          </div>
        </div>

        <div class="hero-right">
          <div class="hero-meta-pair">
            <span class="meta-label">Attendance Date</span>
            <span class="meta-value">{{ formatDisplayDate(day.date) }}</span>
          </div>
          <div class="hero-meta-pair">
            <span class="meta-label">Rostered Shift</span>
            <span class="meta-value">{{ day.shift_name }} ({{ day.scheduled_start }} – {{ day.scheduled_end }})</span>
          </div>
          <div class="hero-meta-pair">
            <span class="meta-label">Payroll Lock</span>
            <BaseBadge
              type="pill-color"
              :color="day.is_locked ? 'gray' : 'success'"
              size="sm"
            >
              <template #icon-left>
                <Lock v-if="day.is_locked" :size="12" />
                <Unlock v-else :size="12" />
              </template>
              {{ day.is_locked ? 'Locked for Payroll' : 'Unlocked & Editable' }}
            </BaseBadge>
          </div>
        </div>
      </section>

      <!-- 2. Late Status Callout + Create Attendance Exception Trigger -->
      <BaseAlert
        v-if="day.day_status === 'late'"
        type="subtle"
        :status="linkedExceptions.length === 0 ? 'warning' : 'info'"
        :title="linkedExceptions.length === 0 ? 'Late Arrival Recorded' : 'Late Arrival Exception Logged'"
      >
        <template #title-badge>
          <BaseBadge type="pill-color" color="warning" size="sm">
            +{{ day.late_minutes }}m Late
          </BaseBadge>
        </template>
        <template #default>
          <span v-if="!day.has_system_account">
            This employee does not have a system login account to submit a self-service justification.
            Create an Attendance Exception on their behalf to document or regularize the late arrival.
          </span>
          <span v-else>
            First clock-in ({{ day.first_in_at || '—' }}) exceeded the rostered shift start ({{ day.scheduled_start }}).
            Create an Attendance Exception to document or regularize this late arrival.
          </span>
        </template>
        <template #button>
          <AppButton variant="primary" size="sm" @click="openCreateExceptionModal">
            <template #icon-left><AlertTriangle :size="15" /></template>
            Create Attendance Exception
          </AppButton>
        </template>
      </BaseAlert>

      <!-- 3. Daily Attendance Breakdown Card -->
      <section class="detail-card">
        <div class="card-heading">
          <h2 class="card-title">Daily Attendance Breakdown</h2>
          <p class="card-subtitle">
            Synthesized attendance calculation from rostered shift schedules, biometric punch logs, and approved leave or overtime.
          </p>
        </div>

        <div class="detail-grid-3">
          <div class="detail-field">
            <span class="detail-label">First In</span>
            <span class="detail-value">{{ day.first_in_at || 'No punch' }}</span>
            <span v-if="day.first_in_device" class="detail-sub">Device: {{ day.first_in_device }}</span>
          </div>

          <div class="detail-field">
            <span class="detail-label">Last Out</span>
            <span class="detail-value">
              {{ day.last_out_at || (day.day_status === 'on_duty' ? 'On Duty Right Now' : 'No punch') }}
            </span>
            <span v-if="day.last_out_device" class="detail-sub">Device: {{ day.last_out_device }}</span>
          </div>

          <div class="detail-field">
            <span class="detail-label">Shift Variance &amp; Punctuality</span>
            <span class="detail-value">{{ day.variance_text }}</span>
          </div>

          <div class="detail-field">
            <span class="detail-label">Scheduled Hours</span>
            <span class="detail-value">{{ formatHoursFromMinutes(day.scheduled_minutes) }}</span>
            <span class="detail-sub">{{ day.scheduled_minutes }} minutes rostered</span>
          </div>

          <div class="detail-field">
            <span class="detail-label">Worked Hours</span>
            <span class="detail-value">{{ formatHoursFromMinutes(day.worked_minutes) }}</span>
            <span class="detail-sub">{{ day.worked_minutes }} minutes net worked</span>
          </div>

          <div class="detail-field">
            <span class="detail-label">Approved Overtime</span>
            <span class="detail-value">{{ (day.overtime_minutes / 60).toFixed(1) }} hrs</span>
            <span class="detail-sub">Approved via OvertimeRequest</span>
          </div>

          <div class="detail-field">
            <span class="detail-label">Late Arrival Duration</span>
            <span class="detail-value">{{ day.late_minutes }} min</span>
          </div>

          <div class="detail-field">
            <span class="detail-label">Early Leave Duration</span>
            <span class="detail-value">{{ day.early_leave_minutes }} min</span>
          </div>

          <div class="detail-field">
            <span class="detail-label">Last Recalculated</span>
            <span class="detail-value">{{ formatDisplayDate(day.recalculated_at || day.date) }}</span>
          </div>
        </div>
      </section>

      <!-- 4. Attendance Exceptions Card -->
      <section class="detail-card table-card">
        <div class="card-header-bar">
          <div>
            <h2 class="card-title">Attendance Exceptions</h2>
            <p class="card-subtitle">Exceptions logged against this attendance day for justification and payroll regularization.</p>
          </div>
        </div>

        <table class="erp-table">
          <thead>
            <tr>
              <th>Exception Type</th>
              <th>Scheduled vs Actual</th>
              <th>Requested Times</th>
              <th>Justification Note</th>
              <th>State</th>
              <th class="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="linkedExceptions.length === 0">
              <td colspan="6" class="empty-table-cell">
                No attendance exceptions created for this day.
              </td>
            </tr>
            <tr v-for="ex in linkedExceptions" :key="ex.id">
              <td>
                <BaseBadge type="pill-color" :color="getExceptionTypeColor(ex.exception_type)" size="sm">
                  {{ formatExceptionType(ex.exception_type) }}
                </BaseBadge>
              </td>
              <td class="cell-secondary">{{ ex.scheduled_time }} – {{ ex.actual_time }}</td>
              <td class="cell-tertiary">
                {{ ex.requested_in || ex.requested_out ? `${ex.requested_in || '—'} – ${ex.requested_out || '—'}` : '—' }}
              </td>
              <td class="cell-tertiary">{{ ex.employee_note || 'No note provided' }}</td>
              <td>
                <BaseBadge type="pill-color" :color="getExceptionStateColor(ex.exception_state)" size="sm">
                  {{ formatExceptionState(ex.exception_state) }}
                </BaseBadge>
              </td>
              <td class="td-actions">
                <BaseDropdownMenu :items="getExceptionRowMenuItems(ex)">
                  <template #trigger="{ toggle }">
                    <button type="button" class="btn-action-dots" aria-label="Exception actions" @click="toggle">
                      <MoreVertical :size="16" />
                    </button>
                  </template>
                </BaseDropdownMenu>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- 5. Recorded Punches Card (AttendanceLog) -->
      <section class="detail-card table-card">
        <div class="card-header-bar">
          <div>
            <h2 class="card-title">Recorded Punch Stream</h2>
            <p class="card-subtitle">Raw biometric, web, or manual punches recorded on {{ formatDisplayDate(day.date) }}.</p>
          </div>
        </div>

        <table class="erp-table">
          <thead>
            <tr>
              <th>Punched At</th>
              <th>Direction</th>
              <th>Source</th>
              <th>Attendance Device</th>
              <th>Verification Method</th>
              <th>Work Location</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="dayPunches.length === 0">
              <td colspan="6" class="empty-table-cell">
                No punch logs recorded for this attendance date.
              </td>
            </tr>
            <tr v-for="punch in dayPunches" :key="punch.id">
              <td class="cell-secondary">{{ punch.time_display }}</td>
              <td>
                <BaseBadge
                  type="pill-color"
                  :color="punch.direction === 'out' ? 'primary' : 'success'"
                  size="sm"
                >
                  <template #icon-left>
                    <ArrowUpRight v-if="punch.direction === 'out'" :size="12" />
                    <ArrowDownLeft v-else :size="12" />
                  </template>
                  {{ punch.direction === 'out' ? 'Out' : 'In' }}
                </BaseBadge>
              </td>
              <td class="cell-tertiary">{{ punch.source.charAt(0).toUpperCase() + punch.source.slice(1) }}</td>
              <td class="cell-secondary">{{ punch.device_name }}</td>
              <td class="cell-tertiary">{{ punch.verification_method }}</td>
              <td class="cell-tertiary">{{ punch.entity_name }}</td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>

    <!-- Attendance Exception Creation Modal (QMT QuickCreateModal) -->
    <QuickCreateModal
      v-model:show="showCreateExceptionModal"
      title="Create Attendance Exception"
      :show-expand-button="false"
      save-label="Save"
      width="md"
      @save="handleSaveException"
    >
      <div v-if="day" class="exception-modal-body">
        <BaseAlert
          v-if="!day.has_system_account"
          type="subtle"
          status="info"
          title="HR-Assisted Exception Submission"
          description="This employee has no system account. This exception will be recorded by HR on their behalf in Open state."
        />

        <div class="modal-grid-2">
          <FormInput
            :model-value="`${day.employee_name} (${day.employee_code})`"
            label="Employee"
            disabled
          />
          <FormInput
            :model-value="`${formatDisplayDate(day.date)} · ${day.shift_name}`"
            label="Attendance Date & Shift"
            disabled
          />
        </div>

        <div class="modal-grid-2">
          <FormSelect
            v-model="exceptionForm.exception_type"
            label="Exception Type"
            placeholder="Select Type"
            :options="ATTENDANCE_EXCEPTION_TYPE_OPTIONS"
            :error="exceptionErrors.exception_type"
            required
          />
          <FormInput
            :model-value="recordedComparisonLabel"
            label="Scheduled vs Actual"
            disabled
          />
        </div>

        <div class="modal-grid-2">
          <FormInput
            v-model="exceptionForm.requested_in"
            label="Requested First In"
            type="time"
          />
          <FormInput
            v-model="exceptionForm.requested_out"
            label="Requested Last Out"
            type="time"
          />
        </div>

        <FormTextarea
          v-model="exceptionForm.employee_note"
          label="Justification Note"
          :rows="3"
          :error="exceptionErrors.employee_note"
          hint="Enter the reason for the attendance exception for supervisor review."
          required
        />
      </div>
    </QuickCreateModal>

    <!-- Review / Regularize Exception Modal -->
    <div v-if="reviewingException" class="modal-backdrop" @click="reviewingException = null">
      <div class="details-modal-box" @click.stop>
        <div class="modal-header">
          <span class="modal-title">Attendance Exception Review</span>
          <button type="button" class="btn-close-modal" aria-label="Close" @click="reviewingException = null">
            <X :size="16" />
          </button>
        </div>

        <div class="modal-content-grid">
          <div class="info-group">
            <span class="info-label">Employee</span>
            <span class="info-val-bold">{{ reviewingException.employee_name }}</span>
            <span class="info-sub">{{ reviewingException.employee_code }} · {{ reviewingException.entity_name }}</span>
          </div>
          <div class="info-group">
            <span class="info-label">Exception Type</span>
            <div class="mt-1">
              <BaseBadge type="pill-color" :color="getExceptionTypeColor(reviewingException.exception_type)" size="sm">
                {{ formatExceptionType(reviewingException.exception_type) }}
              </BaseBadge>
            </div>
          </div>

          <div class="info-group">
            <span class="info-label">Scheduled Window</span>
            <span class="info-val">{{ reviewingException.scheduled_time }}</span>
          </div>
          <div class="info-group">
            <span class="info-label">Actual Punch</span>
            <span class="info-val">{{ reviewingException.actual_time }}</span>
          </div>

          <div class="info-group full-width">
            <span class="info-label">Justification Note</span>
            <p class="info-justification">{{ reviewingException.employee_note || 'No explanation provided.' }}</p>
          </div>

          <div v-if="reviewingException.exception_state === 'open'" class="review-box full-width">
            <div class="modal-grid-2">
              <FormInput v-model="reviewForm.requested_in" label="Approved Clock-In Time" type="time" />
              <FormInput v-model="reviewForm.requested_out" label="Approved Clock-Out Time" type="time" />
            </div>
            <div class="mt-3">
              <FormTextarea v-model="reviewForm.reviewer_note" label="Supervisor Resolution Note" :rows="2" />
            </div>
          </div>
        </div>

        <div v-if="reviewingException.exception_state === 'open'" class="modal-footer-row">
          <AppButton variant="destructive" size="sm" @click="submitReview('rejected')">
            <template #icon-left><XCircle :size="14" /></template>
            Reject
          </AppButton>
          <AppButton variant="outline" size="sm" @click="submitReview('justified')">
            Mark Justified
          </AppButton>
          <AppButton variant="primary" size="sm" @click="submitReview('regularized')">
            <template #icon-left><CheckCircle2 :size="14" /></template>
            Regularize &amp; Apply
          </AppButton>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.attendance-detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 0 0 40px;
  background-color: var(--alias-color-background-primary, #fafafa);
  min-height: 100vh;
}

.breadcrumb-strip {
  display: flex;
  align-items: center;
  background: transparent;
  border: none;
  padding: 0;
}

.detail-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 1px 2px rgba(10, 13, 18, 0.04);
}

.detail-card.table-card {
  padding: 0;
  overflow: hidden;
}

.card-header-bar {
  padding: 20px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.card-heading {
  margin-bottom: 20px;
}

.card-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.card-subtitle {
  margin: 4px 0 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}

.hero-left {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.hero-avatar {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  overflow: hidden;
  background: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 3px solid var(--alias-color-background-surface-elevated, #ffffff);
  box-shadow: 0 0 0 1px #E5E5E5;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.hero-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.hero-avatar-initials {
  font-size: var(--qmt-font-size-xl, 18px);
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.hero-identity {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hero-name-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.hero-name {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  flex-wrap: wrap;
}

.hero-location {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-right {
  display: flex;
  align-items: flex-start;
  gap: 24px;
  flex-wrap: wrap;
}

.hero-meta-pair {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.meta-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.detail-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 900px) {
  .detail-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .detail-grid-3 {
    grid-template-columns: 1fr;
  }
}

.detail-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px;
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
}

.detail-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.detail-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--qmt-font-size-sm, 13px);
  text-align: left;
}

.erp-table thead tr {
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-table th {
  padding: 12px 24px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  background: var(--alias-color-background-primary, #fafafa);
  white-space: nowrap;
}

.erp-table tbody tr {
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-table tbody tr:last-child {
  border-bottom: none;
}

.erp-table td {
  padding: 14px 24px;
  vertical-align: middle;
}

.cell-secondary {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

.cell-tertiary {
  color: var(--alias-color-text-secondary, #404040);
}

.th-actions,
.td-actions {
  width: 80px;
  text-align: right;
}

.btn-action-dots {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  background: transparent;
  border: none;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  outline: none !important;
  box-shadow: none !important;
}

.btn-action-dots:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.empty-table-cell {
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
  padding: 28px 24px !important;
}

.empty-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.empty-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-desc {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.exception-modal-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  z-index: 2000;
  padding: var(--qmt-modal-top-offset, clamp(48px, 7vh, 72px)) 24px var(--qmt-modal-bottom-offset, 40px);
}

.details-modal-box {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border-radius: 16px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
  width: 100%;
  max-width: 600px;
  overflow: hidden;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  max-height: var(--qmt-modal-max-height, calc(100vh - 112px));
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.modal-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.btn-close-modal {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  background: transparent;
  border: none;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
}

.btn-close-modal:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.modal-content-grid {
  padding: 24px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.info-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.info-group.full-width {
  grid-column: span 2;
}

.info-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.info-val {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.info-val-bold {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.info-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.info-justification {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 10px 12px;
  margin: 0;
}

.review-box {
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 16px;
}

.modal-footer-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-primary, #fafafa);
}
</style>
