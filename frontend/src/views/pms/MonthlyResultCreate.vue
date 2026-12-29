<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import { pmsEntitiesCatalog, performancePeriodsStore } from './performancePeriodData';
import {
  employeeOption,
  scorecardsStore,
  pmsOrgUnitsCatalog,
  pmsTeamsCatalog,
  pmsEmployeesCatalog,
  getPeriodRefById
} from './scorecardData';
import { performanceReviewsStore } from './performanceReviewData';
import {
  performanceMonthlyResultsStore,
  isMonthlyResultConfirmed,
  getContributingRatedReviews,
  computeDerivedMonthlyScore,
  type PerformanceMonthlyResultRecord
} from './monthlyResultData';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null && Number.isFinite(editId.value));
const existingResult = computed(() =>
  isEditMode.value
    ? performanceMonthlyResultsStore.value.find((r) => r.id === editId.value) || null
    : null
);

const isLockedConfirmed = computed(() =>
  Boolean(existingResult.value && isMonthlyResultConfirmed(existingResult.value))
);

// ─── SaveStateBadge Contract ─────────────────────────────────────────────────
const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);

const form = reactive({
  entity_id: '',
  performance_period_id: '',
  employee_id: '',
  organization_unit_id: '',
  performance_team_id: '',
  scorecard_id: '',
  month_start: '',
  score: '',
  performance_review_id: '',
  supervisor_comment: ''
});

const fieldErrors = reactive<Record<string, string>>({});
function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft,
  isHydrating,
  captureState: () => ({ form: { ...form } }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

// ─── Select Options (Strict 2-Word `Select [Noun]` Placeholders) ─────────────

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const periodOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? performancePeriodsStore.value.filter((p) => p.state === 'active' && p.entity_id === entId)
    : performancePeriodsStore.value.filter((p) => p.state === 'active');
  return list.map((p) => ({ value: String(p.id), label: `${p.code} — ${p.name}` }));
});

const employeeOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? pmsEmployeesCatalog.filter((e) => e.entity_id === entId)
    : pmsEmployeesCatalog;
  return list.map(employeeOption);
});

const unitOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? pmsOrgUnitsCatalog.filter((u) => u.entity_id === entId)
    : pmsOrgUnitsCatalog;
  return list.map((u) => ({ value: String(u.id), label: u.name }));
});

const teamOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? pmsTeamsCatalog.filter((t) => t.entity_id === entId)
    : pmsTeamsCatalog;
  return list.map((t) => ({ value: String(t.id), label: t.name }));
});

const scorecardOptions = computed(() => {
  const empId = Number(form.employee_id);
  const entId = Number(form.entity_id);
  const list = scorecardsStore.value.filter((s) => {
    if (s.state !== 'active') return false;
    if (empId && s.employee_id === empId) return true;
    if (empId) return false;
    return !entId || s.entity_id === entId;
  });
  return list.map((s) => ({ value: String(s.id), label: `${s.code} — ${s.name}` }));
});

const sittingOptions = computed(() => {
  const entId = Number(form.entity_id);
  return performanceReviewsStore.value
    .filter(
      (r) =>
        r.state === 'active' &&
        r.review_state !== 'cancelled' &&
        (!entId || r.entity_id === entId)
    )
    .map((r) => ({ value: String(r.id), label: r.code }));
});

// ─── Contributing Weekly Rated Reviews Preview ───────────────────────────────

const previewRatedReviews = computed(() => {
  if (!form.employee_id || !form.month_start) return [];
  return getContributingRatedReviews(Number(form.employee_id), form.month_start);
});

// ─── Reactive Cascades ───────────────────────────────────────────────────────

function onEntityChanged() {
  clearFieldError('entity_id');
  form.performance_period_id = '';
  form.employee_id = '';
  form.organization_unit_id = '';
  form.performance_team_id = '';
  form.scorecard_id = '';
  form.performance_review_id = '';
}

function onPeriodChanged() {
  clearFieldError('performance_period_id');
  const p = getPeriodRefById(Number(form.performance_period_id));
  if (p) {
    form.entity_id = String(p.entity_id);
    clearFieldError('entity_id');
  }
}

function maybeAutoComputeScore() {
  if (!form.employee_id || !form.month_start) return;
  const derived = computeDerivedMonthlyScore(Number(form.employee_id), form.month_start);
  if (derived !== null) {
    form.score = String(derived);
  }
}

function onEmployeeChanged() {
  clearFieldError('employee_id');
  const emp = pmsEmployeesCatalog.find((e) => String(e.id) === form.employee_id);
  if (!emp) return;
  form.entity_id = String(emp.entity_id);
  form.organization_unit_id = String(emp.organization_unit_id);
  clearFieldError('entity_id');
  clearFieldError('organization_unit_id');

  const team = pmsTeamsCatalog.find((t) => t.organization_unit_id === emp.organization_unit_id);
  if (team && !form.performance_team_id) {
    form.performance_team_id = String(team.id);
  }
  const sc = scorecardsStore.value.find((s) => s.state === 'active' && s.employee_id === emp.id);
  if (sc) {
    form.scorecard_id = String(sc.id);
  }
  maybeAutoComputeScore();
}

function onMonthChanged() {
  clearFieldError('month_start');
  maybeAutoComputeScore();
}

// ─── Hydration (Edit + QuickCreateModal Expand Query) ────────────────────────

watch(
  existingResult,
  (rec) => {
    isHydrating.value = true;
    if (rec) {
      form.entity_id = String(rec.entity_id);
      form.performance_period_id = String(rec.performance_period_id);
      form.employee_id = String(rec.employee_id);
      form.organization_unit_id = String(rec.organization_unit_id);
      form.performance_team_id = rec.performance_team_id ? String(rec.performance_team_id) : '';
      form.scorecard_id = rec.scorecard_id ? String(rec.scorecard_id) : '';
      form.month_start = rec.month_start;
      form.score = rec.score !== null ? String(rec.score) : '';
      form.performance_review_id = rec.performance_review_id
        ? String(rec.performance_review_id)
        : '';
      form.supervisor_comment = rec.supervisor_comment || '';
      isDraft.value = !isMonthlyResultConfirmed(rec);
      isSaved.value = true;
      captureBaseline();
    } else {
      const q = route.query;
      if (q.entity_id) form.entity_id = String(q.entity_id);
      if (q.performance_period_id) form.performance_period_id = String(q.performance_period_id);
      if (q.employee_id) {
        form.employee_id = String(q.employee_id);
        onEmployeeChanged();
      }
      if (q.organization_unit_id) form.organization_unit_id = String(q.organization_unit_id);
      if (q.month_start) {
        form.month_start = String(q.month_start);
        maybeAutoComputeScore();
      }
      isDraft.value = false;
      isSaved.value = false;
    }
    setTimeout(() => {
      isHydrating.value = false;
    }, 0);
  },
  { immediate: true }
);

watch(
  form,
  () => {
    if (!isHydrating.value) {
      isSaved.value = false;
    }
  },
  { deep: true }
);

// ─── Breadcrumb & Save / Clear ───────────────────────────────────────────────

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Monthly Results', to: '/pms/monthly-results' },
  {
    label: existingResult.value
      ? `Edit ${formatDisplayDate(existingResult.value.month_start)}`
      : 'Create Result'
  }
]);

function stripRichHtml(raw: string): string {
  return (raw || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function clearForm() {
  if (isLockedConfirmed.value) return;
  clearProblems();
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isHydrating.value = true;
  form.entity_id = '';
  form.performance_period_id = '';
  form.employee_id = '';
  form.organization_unit_id = '';
  form.performance_team_id = '';
  form.scorecard_id = '';
  form.month_start = '';
  form.score = '';
  form.performance_review_id = '';
  form.supervisor_comment = '';
  isDraft.value = false;
  isSaved.value = false;
  setTimeout(() => {
    isHydrating.value = false;
  }, 0);
  toast.info('Form cleared.');
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.entity_id) errors.entity_id = 'Select an entity.';
  if (!form.performance_period_id) errors.performance_period_id = 'Select a period.';
  if (!form.employee_id) errors.employee_id = 'Select an employee.';
  if (!form.organization_unit_id) errors.organization_unit_id = 'Select a unit.';
  if (!form.month_start) errors.month_start = 'Select a month.';

  if (form.score !== '') {
    const num = Number(form.score);
    if (Number.isNaN(num) || num < 0 || num > 100) {
      errors.score = 'Score must be between 0 and 100.';
    }
  }

  if (form.performance_period_id && form.employee_id && form.month_start) {
    const dup = performanceMonthlyResultsStore.value.find(
      (r) =>
        r.state === 'active' &&
        r.id !== (existingResult.value?.id || -1) &&
        r.performance_period_id === Number(form.performance_period_id) &&
        r.employee_id === Number(form.employee_id) &&
        r.month_start === form.month_start
    );
    if (dup) {
      errors.month_start = 'A monthly result already exists for this employee and month.';
    }
  }

  return errors;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => fieldProblems(collectErrors()));

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  form,
  () => {
    const left: Record<string, string> = collectErrors();
    Object.keys(fieldErrors).forEach((key) => {
      if (!left[key]) delete fieldErrors[key];
    });
  },
  { deep: true }
);

function validateForm(): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors());
  return checkProblems();
}

function handleSave() {
  if (isLockedConfirmed.value) return;
  if (!validateForm()) return;

  const cleanComment = stripRichHtml(form.supervisor_comment) || null;
  const parsedScore = form.score !== '' ? Number(Number(form.score).toFixed(2)) : null;

  if (existingResult.value) {
    existingResult.value.entity_id = Number(form.entity_id);
    existingResult.value.performance_period_id = Number(form.performance_period_id);
    existingResult.value.employee_id = Number(form.employee_id);
    existingResult.value.organization_unit_id = Number(form.organization_unit_id);
    existingResult.value.performance_team_id = form.performance_team_id
      ? Number(form.performance_team_id)
      : null;
    existingResult.value.scorecard_id = form.scorecard_id ? Number(form.scorecard_id) : null;
    existingResult.value.month_start = form.month_start;
    existingResult.value.score = parsedScore;
    existingResult.value.performance_review_id = form.performance_review_id
      ? Number(form.performance_review_id)
      : null;
    existingResult.value.supervisor_comment = cleanComment;
    isDraft.value = !isMonthlyResultConfirmed(existingResult.value);
  } else {
    const newId =
      performanceMonthlyResultsStore.value.reduce((max, r) => (r.id > max ? r.id : max), 8) + 1;
    const created: PerformanceMonthlyResultRecord = {
      id: newId,
      entity_id: Number(form.entity_id),
      performance_period_id: Number(form.performance_period_id),
      employee_id: Number(form.employee_id),
      scorecard_id: form.scorecard_id ? Number(form.scorecard_id) : null,
      organization_unit_id: Number(form.organization_unit_id),
      performance_team_id: form.performance_team_id ? Number(form.performance_team_id) : null,
      month_start: form.month_start,
      score: parsedScore,
      supervisor_comment: cleanComment,
      performance_review_id: form.performance_review_id
        ? Number(form.performance_review_id)
        : null,
      approved_by_employee_id: null,
      approved_at: null,
      state: 'active'
    };
    performanceMonthlyResultsStore.value.unshift(created);
    isDraft.value = true;
  }

  isSaved.value = true;
  toast.success(isEditMode.value ? 'Monthly result updated.' : 'Monthly result created.');
  router.push('/pms/monthly-results');
}
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Top Bar -->
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :is-saved="isSaved" :is-draft="isDraft" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          :disabled="isLockedConfirmed"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="md" :disabled="isLockedConfirmed" @click="handleSave">
          Save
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

    <!-- Main Form Card (Zero section title or description) -->
    <section class="form-card">
      <BaseAlert
        v-if="isLockedConfirmed"
        type="subtle"
        status="info"
        title="Confirmed Monthly Result Is Read-Only"
        description="Confirmed monthly results and their contributing weekly ratings are locked for evaluation consistency."
      >
        <template #title-badge>
          <BaseBadge color="blue" size="sm">Confirmed</BaseBadge>
        </template>
      </BaseAlert>

      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.entity_id"
          label="Entity"
          placeholder="Select Entity"
          :options="entityOptions"
          required
          :disabled="isLockedConfirmed"
          :error="fieldErrors.entity_id"
          data-problem="entity_id"
          :teleport="true"
          @update:model-value="onEntityChanged"
        />

        <FormSelect
          v-model="form.performance_period_id"
          label="Period"
          placeholder="Select Period"
          :options="periodOptions"
          required
          :disabled="isLockedConfirmed"
          :error="fieldErrors.performance_period_id"
          data-problem="performance_period_id"
          :teleport="true"
          @update:model-value="onPeriodChanged"
        />

        <FormSelect
          v-model="form.employee_id"
          label="Employee"
          placeholder="Select Employee"
          :options="employeeOptions"
          required
          :disabled="isLockedConfirmed"
          :error="fieldErrors.employee_id"
          data-problem="employee_id"
          :teleport="true"
          @update:model-value="onEmployeeChanged"
        />

        <FormSelect
          v-model="form.organization_unit_id"
          label="Unit"
          placeholder="Select Unit"
          :options="unitOptions"
          required
          :disabled="isLockedConfirmed"
          :error="fieldErrors.organization_unit_id"
          data-problem="organization_unit_id"
          :teleport="true"
          @update:model-value="clearFieldError('organization_unit_id')"
        />

        <FormSelect
          v-model="form.performance_team_id"
          label="Team"
          placeholder="Select Team"
          :options="teamOptions"
          :clearable="true"
          :disabled="isLockedConfirmed"
          :teleport="true"
        />

        <FormSelect
          v-model="form.scorecard_id"
          label="Scorecard"
          placeholder="Select Scorecard"
          :options="scorecardOptions"
          :clearable="true"
          :disabled="isLockedConfirmed"
          :teleport="true"
        />

        <FormInput
          v-model="form.month_start"
          type="date"
          label="Month"
          required
          :disabled="isLockedConfirmed"
          :error="fieldErrors.month_start"
          data-problem="month_start"
          @update:model-value="onMonthChanged"
        />

        <FormInput
          v-model="form.score"
          type="number"
          label="Score"
          :min="0"
          :max="100"
          :disabled="isLockedConfirmed"
          :error="fieldErrors.score"
          data-problem="score"
          @update:model-value="clearFieldError('score')"
        />

        <FormSelect
          v-model="form.performance_review_id"
          label="Sitting"
          placeholder="Select Review"
          :options="sittingOptions"
          :clearable="true"
          :disabled="isLockedConfirmed"
          :teleport="true"
        />
      </div>
    </section>

    <!-- Optional Comment (Collapsed by Default, Zero #header-right text) -->
    <BaseCollapsible title="Comment" :default-open="false" radius="lg">
      <FormRichText
        v-model="form.supervisor_comment"
        placeholder=""
        :max-length="5000"
        :disabled="isLockedConfirmed"
      />
    </BaseCollapsible>

    <!-- Optional Live Contributing Reviews Preview (Count shown only when > 0) -->
    <BaseCollapsible
      v-if="form.employee_id && form.month_start"
      title="Contributing Reviews"
      :default-open="false"
      radius="lg"
      flush
    >
      <template v-if="previewRatedReviews.length > 0" #header-right>
        <span class="collapsible-count tabular-nums">{{ previewRatedReviews.length }} rated</span>
      </template>

      <div class="table-scroll-x">
        <table class="erp-table">
          <thead>
            <tr>
              <th class="th-lead">Review</th>
              <th>Window</th>
              <th>Tasks</th>
              <th>Score</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in previewRatedReviews" :key="item.entry.id">
              <td class="td-lead">
                <div class="lead-text-stack">
                  <span class="cell-primary tabular-nums">{{ item.review.code }}</span>
                  <span class="cell-subtext">{{ item.entry.supervisor_comment || 'Rated weekly sitting' }}</span>
                </div>
              </td>
              <td class="tabular-nums">
                {{ formatDisplayDateRange(item.review.covers_from, item.review.covers_to) }}
              </td>
              <td class="tabular-nums">
                {{
                  item.entry.planned_task_count !== null
                    ? `${item.entry.completed_task_count ?? 0} / ${item.entry.planned_task_count}`
                    : '—'
                }}
              </td>
              <td class="tabular-nums">{{ item.entry.period_score?.toFixed(1) }}%</td>
            </tr>
            <tr v-if="previewRatedReviews.length === 0">
              <td colspan="4" class="empty-table-cell">
                No rated weekly team reviews fall inside this month yet.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </BaseCollapsible>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.create-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.form-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.collapsible-count {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  height: 36px;
  padding: 8px 16px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  text-align: left;
  white-space: nowrap;
}

.erp-table th.th-lead {
  padding-left: 24px;
}

.erp-table tbody td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  text-align: left;
  vertical-align: middle;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
}

.lead-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.empty-table-cell {
  text-align: center !important;
  padding: 28px 24px !important;
  color: var(--alias-color-text-tertiary, #737373) !important;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 1024px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
