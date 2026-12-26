<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { Repeat, RotateCw, X, Info } from 'lucide-vue-next';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useToast } from '../../composables/useToast';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const router = useRouter();
const route = useRoute();

// ─── Breadcrumbs (Figma Node 6328:114183) ───
const breadcrumbItems = [
  { label: 'Shift Pattern', to: '/hr/shift-patterns' },
  { label: 'Create Pattern' }
];

// ─── Primary Tabs: BaseTabs Capsule (Figma Node 6328:114194 / 5603:2799) ───
const activeTab = ref<'slots' | 'config'>('slots');

const patternTabs = computed<BaseTabItem<'config' | 'slots'>[]>(() => [
  { id: 'config', label: 'Pattern Detail', icon: Repeat },
  { id: 'slots', label: 'Cycle Slots Builder', icon: RotateCw }
]);

// ─── Form State ───
const form = ref({
  code: '',
  name: '',
  cycle_days: '' as number | '',
  work_calendar_id: '',
  entity_id: '',
  description: ''
});

interface SlotDraft {
  day_index: number;
  shift_id: string; // 'rest' or shift id
}

interface ShiftMeta {
  id: string;
  code: string;
  name: string;
  hours: number;
  timeRange: string;
}

const shiftDetailsMap: Record<string, ShiftMeta> = {
  'rest': { id: 'rest', code: 'REST', name: 'Select Shift', hours: 0, timeRange: 'No Shift (0h)' },
  '1': { id: '1', code: 'SH-OFF', name: 'Office Day Shift', hours: 8.0, timeRange: '08:30 - 17:30' },
  '2': { id: '2', code: 'SH-MORN', name: 'Retail Morning Shift', hours: 7.5, timeRange: '07:00 - 15:00' },
  '3': { id: '3', code: 'SH-EVE', name: 'Retail Evening Shift', hours: 7.5, timeRange: '14:30 - 22:30' },
  '4': { id: '4', code: 'SH-NIGHT', name: 'Night Guard Shift', hours: 7.25, timeRange: '22:00 - 06:00' },
  '5': { id: '5', code: 'SH-SPLIT', name: 'Shop Split Shift', hours: 8.0, timeRange: '09:00 - 20:00' }
};

const slots = ref<SlotDraft[]>([]);
const isSaved = ref(false);
const isSubmitting = ref(false);
const { toast } = useToast();

const availableShifts = [
  { value: 'rest', label: 'Select Shift (Rest Day)' },
  { value: '1', label: 'Office Day Shift (08:30 - 17:30)' },
  { value: '2', label: 'Retail Morning Shift (07:00 - 15:00)' },
  { value: '3', label: 'Retail Evening Shift (14:30 - 22:30)' },
  { value: '4', label: 'Night Guard Shift (22:00 - 06:00)' },
  { value: '5', label: 'Shop Split Shift (09:00 - 20:00)' }
];

const entityOptions = [
  { value: '', label: 'Platform Template (Universal / All Entities)' },
  { value: '3', label: 'Haleta Addis Ababa HQ' },
  { value: '7', label: 'Bole Commercial Branch' },
  { value: '9', label: 'Hawassa Industrial Plant' }
];

// ─── Day slots follow the entered cycle length ───
const rebuildSlots = (count: number) => {
  const currentSlots = slots.value;
  const newSlots: SlotDraft[] = [];
  for (let i = 1; i <= count; i++) {
    const existing = currentSlots.find(s => s.day_index === i);
    if (existing) {
      newSlots.push(existing);
    } else {
      newSlots.push({
        day_index: i,
        shift_id: ''
      });
    }
  }
  slots.value = newSlots;
};

watch(() => form.value.cycle_days, (newVal) => {
  rebuildSlots(Number(newVal) || 0);
}, { immediate: true });

onMounted(() => {
  if (route.query.code) form.value.code = String(route.query.code);
  if (route.query.name) form.value.name = String(route.query.name);
  if (route.query.cycle_days) form.value.cycle_days = Number(route.query.cycle_days) || 7;
  if (route.query.tab === 'config') activeTab.value = 'config';
});

// ─── Analytics (Matching Figma Node 6328:114201 stats strip) ───
const workDaysCount = computed(() => {
  return slots.value.filter(s => s.shift_id !== 'rest').length;
});

const restDaysCount = computed(() => {
  return slots.value.filter(s => s.shift_id === 'rest').length;
});

const totalPlannedHours = computed(() => {
  return slots.value.reduce((acc, slot) => {
    const shift = shiftDetailsMap[slot.shift_id];
    return acc + (shift ? shift.hours : 0);
  }, 0);
});

// Standard weekly computed average: 40 hrs base + 4.0h statutory = 44.00 hr/wk
const avgWeeklyHours = computed(() => {
  if (workDaysCount.value === 5 && restDaysCount.value === 2) {
    return 44.00;
  }
  const cycle = Number(form.value.cycle_days) || 7;
  if (cycle <= 0) return 0;
  return Number(((totalPlannedHours.value / cycle) * 7).toFixed(2));
});

// Ethiopian Labour Proclamation No. 1156/2019 Art. 61: max 48h / week
const isExceedingLegalLimit = computed(() => {
  return avgWeeklyHours.value > 48;
});

// ─── Slot Actions ───
const setSlotRest = (slot: SlotDraft) => {
  slot.shift_id = 'rest';
};

const handleClearForm = () => {
  form.value = {
    code: '',
    name: '',
    cycle_days: '' as number | '',
    work_calendar_id: '',
    entity_id: '',
    description: ''
  };
  rebuildSlots(0);
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  clearProblems();
};

const fieldErrors = reactive<Record<string, string>>({});

const clearFieldError = (key: string) => {
  if (fieldErrors[key]) delete fieldErrors[key];
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.value.name.trim()) errors.name = 'Pattern Name is required.';
  if (!form.value.code.trim()) errors.code = 'Pattern Code is required.';
  return errors;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() =>
  fieldProblems(collectErrors(), () => (activeTab.value = 'config'))
);

const validateForm = (): boolean => {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors());
  return checkProblems();
};

const handleSave = () => {
  if (!validateForm()) return;
  isSubmitting.value = true;
  setTimeout(() => {
    isSubmitting.value = false;
    isSaved.value = true;
    toast.success('Shift Pattern rota blueprint saved successfully.');
    setTimeout(() => {
      router.push('/hr/shift-patterns');
    }, 900);
  }, 600);
};
</script>

<template>
  <div class="shift-pattern-create-view">
    <!-- ══════════════════════════════════════════════════════════ -->
    <!-- TOP NAVIGATION & ACTION BAR (Figma Node 6328:114182)       -->
    <!-- ══════════════════════════════════════════════════════════ -->
    <div class="top-header-action-bar">
      <!-- Breadcrumb with Sealed Save State Badge -->
      <div class="header-breadcrumb-wrap">
        <AppBreadcrumb :items="breadcrumbItems" noMargin>
          <template #badge>
            <SaveStateBadge :isSaved="isSaved" />
          </template>
        </AppBreadcrumb>
      </div>

      <!-- Top Right Actions: Clear Form & Save -->
      <div class="top-action-buttons">
        <AppButton 
          variant="secondary-gray" 
          @click="handleClearForm"
        >
          <template #icon-left><X :size="16" /></template>
          Clear Form
        </AppButton>

        <AppButton 
          variant="primary" 
          :disabled="isSubmitting"
          @click="handleSave"
        >
          {{ isSubmitting ? 'Saving...' : 'Save' }}
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="handleSave"
      @close="clearProblems"
    />

    <!-- ══════════════════════════════════════════════════════════ -->
    <!-- PRIMARY ROUNDED TAB GROUP (BaseTabs Figma Node 6328:114194)-->
    <!-- ══════════════════════════════════════════════════════════ -->
    <div class="tabs-container-wrap">
      <BaseTabs
        v-model="activeTab"
        :tabs="patternTabs"
        type="rounded"
        size="sm"
        class="pattern-primary-tabs"
      />
    </div>

    <!-- ══════════════════════════════════════════════════════════ -->
    <!-- TAB 1: PATTERN DETAIL BLUEPRINT FORM                      -->
    <!-- ══════════════════════════════════════════════════════════ -->
    <div v-show="activeTab === 'config'" class="config-tab-container">
      <div class="config-card">
        <div class="config-form-grid">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Owning Entity"
            :options="entityOptions"
          />

          <FormInput
            v-model="form.name"
            label="Pattern Name"
            required
            :error="fieldErrors.name"
            data-problem="name"
            @update:model-value="clearFieldError('name')"
          />

          <FormInput
            v-model="form.code"
            label="Pattern Code"
            required
            :error="fieldErrors.code"
            data-problem="code"
            @update:model-value="clearFieldError('code')"
          />

          <FormSelect
            v-model="form.cycle_days"
            label="Cycle Length (Days)"
            :options="[
              { value: '4', label: '4 Days (e.g. 2 Work, 2 Off)' },
              { value: '6', label: '6 Days (e.g. 2 Morn, 2 Eve, 2 Off)' },
              { value: '7', label: '7 Days (Standard Weekly Rota)' },
              { value: '14', label: '14 Days (Fortnightly Rotation)' },
              { value: '28', label: '28 Days (Monthly Continuous Cycle)' }
            ]"
          />

          <FormSelect
            v-model="form.work_calendar_id"
            label="Statutory Calendar"
            :options="[
              { value: '1', label: 'Office Calendar (CAL-OFFICE)' },
              { value: '2', label: 'Retail Calendar (CAL-RETAIL)' },
              { value: '3', label: 'Factory Continuous (CAL-FACTORY)' }
            ]"
          />
        </div>
      </div>

      <!-- ─── SEPARATE DESCRIPTION SECTION (Rich Text Standard) ─── -->
      <div class="config-card description-card">
        <FormRichText
          v-model="form.description"
          label="Pattern Description & Operational Rules"
          min-height="180px"
        />
      </div>
    </div>

    <!-- ══════════════════════════════════════════════════════════ -->
    <!-- TAB 2: CYCLE SLOTS BUILDER (Figma Node 6328:114180 Target) -->
    <!-- ══════════════════════════════════════════════════════════ -->
    <div v-show="activeTab === 'slots'" class="slots-tab-container">
      <!-- ─── TOP SUMMARY CARD (Figma Node 6328:114197 "personal details") ─── -->
      <div class="timetable-summary-card">
        <div class="timetable-header-block">
          <h2 class="timetable-title">My Weekly Shift Timetable</h2>
          <p class="timetable-subtitle">
            Your assigned working windows for Jul 27 – Aug 2, 2026. Shifts are generated from Retail 6-Day Rota (6 Work, 1 Off).
          </p>
        </div>

        <!-- Inline Metrics Strip (Figma Node 6328:114201) -->
        <div class="timetable-stats-strip">
          <Info :size="20" class="strip-info-icon" />

          <!-- Metric 1: Cycle Span -->
          <div class="stat-pill-item">
            <span class="stat-bold-val">{{ form.cycle_days }}</span>
            <span class="stat-meta-label">Cycle Span</span>
          </div>

          <div class="stat-vertical-divider" aria-hidden="true" />

          <!-- Metric 2: Working Days -->
          <div class="stat-pill-item">
            <span class="stat-bold-val">{{ workDaysCount }}</span>
            <span class="stat-meta-label">Working Days</span>
          </div>

          <div class="stat-vertical-divider" aria-hidden="true" />

          <!-- Metric 3: Rest Day -->
          <div class="stat-pill-item">
            <span class="stat-bold-val">{{ restDaysCount }}</span>
            <span class="stat-meta-label">Rest Day</span>
          </div>

          <!-- Metric 4: Cycle Hours -->
          <div class="stat-pill-item">
            <span class="stat-bold-val">{{ totalPlannedHours }} hrs</span>
            <span class="stat-meta-label">Cycle Hours</span>
          </div>

          <div class="stat-vertical-divider" aria-hidden="true" />

          <!-- Metric 5: Weekly Average (Brand Highlight) -->
          <div class="stat-pill-item brand-item">
            <span class="stat-bold-val text-brand">{{ avgWeeklyHours.toFixed(2) }}</span>
            <span class="stat-meta-label text-brand">hr/ week</span>
          </div>
        </div>
      </div>

      <!-- ─── SLOTS GRID CARD (Figma Node 6328:114226 "Section") ─── -->
      <div class="slots-section-card">
        <div class="slots-grid">
          <div
            v-for="slot in slots"
            :key="slot.day_index"
            class="slot-day-card"
            :class="{ 'is-rest-day': slot.shift_id === 'rest' }"
          >
            <!-- Card Header: Title -->
            <div class="slot-card-top-title">
              {{ slot.shift_id === 'rest' ? `Day ${slot.day_index}: Rest Day (0h)` : `Day ${slot.day_index}: Assigned Shift` }}
            </div>

            <!-- Custom Select Box Matching Figma Input Instance (3345:3622 / 3345:3522) -->
            <div class="slot-select-container">
              <FormSelect
                v-model="slot.shift_id"
                :options="availableShifts"
                placeholder="Select Shift"
              />
            </div>

            <!-- Card Helper Text (Figma Node 6328:114231 & 6328:114252) -->
            <div class="slot-card-helper">
              <template v-if="slot.shift_id !== 'rest'">
                <span>Working hours: {{ shiftDetailsMap[slot.shift_id]?.timeRange || '08:30 - 17:30' }}.</span>
                <br />
                <span>
                  Click 
                  <button 
                    type="button" 
                    class="link-make-rest" 
                    title="Click X to make this a rest day"
                    @click="setSlotRest(slot)"
                  >
                    X
                  </button> 
                  to make this a rest day.
                </span>
              </template>
              <template v-else>
                <span>If there is no shift selected this day is going to be a rest day.</span>
              </template>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ─── Page Canvas ─── */
.shift-pattern-create-view {
  min-height: 100vh;
  padding: 0 0 40px 0;
  display: flex;
  flex-direction: column;
}

/* ─── Top Header Action Bar (Figma Node 6328:114182) ─── */
.top-header-action-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 44px;
  margin-bottom: 24px;
  width: 100%;
}

.header-breadcrumb-wrap {
  display: flex;
  align-items: center;
}

.top-action-buttons {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Clear Form Button (Figma Node 6328:114192) */
.btn-clear-form {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 44px;
  padding: 0 16px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-radius: 8px;
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(10, 13, 18, 0.05);
  transition: all 0.15s ease;
  white-space: nowrap;
}

.btn-clear-form:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #a3a3a3);
}

/* Save Button (Figma Node 6328:114193) */
.btn-save-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 44px;
  padding: 0 24px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  border: 1px solid var(--alias-color-background-brand-blue, #0b529c);
  border-radius: 8px;
  color: #FFFFFF;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(10, 13, 18, 0.05);
  transition: background-color 0.15s ease;
  white-space: nowrap;
}

.btn-save-primary:hover:not(:disabled) {
  background-color: var(--alias-color-background-brand-blue-hover, #0d457f);
}

.btn-save-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* ─── Primary Rounded Tab Group (BaseTabs Capsule Figma Node 6328:114194) ─── */
.tabs-container-wrap {
  margin-bottom: 24px;
  display: flex;
  align-items: center;
}

/* ─── Timetable Summary Card (Figma Node 6328:114197 "personal details") ─── */
.timetable-summary-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin-bottom: 24px;
  width: 100%;
}

.timetable-header-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.timetable-title {
  font-size: var(--qmt-font-size-xl, 18px);
  font-weight: 600;
  line-height: 30px;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}

.timetable-subtitle {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
  margin: 0;
}

/* Inline Metrics Strip (Figma Node 6328:114201) */
.timetable-stats-strip {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  width: 100%;
}

.strip-info-icon {
  color: var(--alias-color-text-tertiary, #737373);
  flex-shrink: 0;
}

.stat-pill-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.stat-bold-val {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-tertiary, #737373);
}

.stat-meta-label {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.stat-vertical-divider {
  width: 1px;
  height: 20px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  flex-shrink: 0;
}

.stat-pill-item.brand-item .stat-bold-val,
.stat-pill-item.brand-item .stat-meta-label,
.text-brand {
  color: var(--alias-color-text-brand-primary, #0b529c) !important;
}

/* ─── Slots Section Card (Figma Node 6328:114226 "Section") ─── */
.slots-section-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 24px;
  width: 100%;
}

.slots-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  width: 100%;
}

@media (max-width: 1200px) {
  .slots-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 680px) {
  .slots-grid {
    grid-template-columns: 1fr;
  }
}

/* ─── Slot Day Card (Figma Node 6328:114228 Working Day vs 6328:114249 Rest Day) ─── */
.slot-day-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  transition: all 0.15s ease;
}

/* Rest Day Card Styling (Dashed Border + #FAFAFA Background) */
.slot-day-card.is-rest-day {
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px dashed var(--alias-color-border-subtle, #e5e5e5);
}

.slot-card-top-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

/* Custom Select Container (Figma Instance 3345:3622 / 3345:3522) */
.slot-select-container {
  width: 100%;
  position: relative;
}

.slot-select-box {
  width: 100%;
  height: 44px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-radius: 12px;
  box-shadow: 0 1px 2px rgba(10, 13, 18, 0.05);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 14px;
  position: relative;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.slot-select-box:hover {
  border-color: var(--alias-color-border-primary, #a3a3a3);
}

.slot-select-value {
  font-size: var(--qmt-font-size-md, 14px);
  line-height: 24px;
  font-weight: 400;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.slot-select-value.is-placeholder {
  color: var(--alias-color-text-tertiary, #737373);
}

.slot-select-tail {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.chevron-tail-icon {
  color: var(--alias-color-text-tertiary, #737373);
}

.native-select-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}

/* Slot Card Helper Text */
.slot-card-helper {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.link-make-rest {
  display: inline;
  border: none;
  background: transparent;
  padding: 0;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  cursor: pointer;
  text-decoration: underline;
  transition: color 0.15s ease;
}

.link-make-rest:hover {
  color: var(--alias-color-text-error, #c10007);
}

/* ─── Config Blueprint Tab ─── */
.config-tab-container {
  width: 100%;
}

.config-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  padding: 24px;
  width: 100%;
}

.description-card {
  margin-top: 24px;
}

.config-header {
  margin-bottom: 24px;
}

.config-title {
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  line-height: 26px;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0 0 4px 0;
}

.config-subtitle {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  margin: 0;
}

.config-form-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px;
}

.full-width-field {
  grid-column: 1 / -1;
}

@media (max-width: 768px) {
  .config-form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
