<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { MoreVertical, Save } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import { formatDisplayDate } from '../../utils/dateFormat';
import { useEditUndo } from '../../composables/useEditUndo';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { useToast } from '../../composables/useToast';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import {
  performancePeriodsStore,
  pmsEntitiesCatalog,
  periodTypeOptions,
  getPeriodFramework,
  selectablePeriodFrameworks,
  periodStrategicPlans,
  lockFramework,
  getPeriodStrategicPlan,
  addDaysIso,
  generatePerformancePeriodCode,
  type PerformancePeriodType
} from './performancePeriodData';

const todayIso = () => new Date().toISOString().slice(0, 10);

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmAction } = useConfirmDelete();

const editId = computed(() => {
  if (route.params.id) return Number(route.params.id);
  if (route.query.editId) return Number(route.query.editId);
  return null;
});
const isEditMode = computed(() => editId.value !== null);

const existingPeriod = computed(() =>
  editId.value !== null
    ? performancePeriodsStore.value.find((p) => p.id === editId.value) || null
    : null
);

/** Once a period leaves Draft its rulebook, hierarchy and window are fixed. */
const isStructureLocked = computed(
  () => isEditMode.value && existingPeriod.value?.period_state !== 'draft'
);
const isClosedPeriod = computed(
  () => isEditMode.value && existingPeriod.value?.period_state === 'closed'
);

const canSaveAsDraft = computed(
  () => !isEditMode.value || existingPeriod.value?.period_state === 'draft'
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Performance Periods', to: '/pms/periods' },
  {
    label: isEditMode.value
      ? `Edit ${existingPeriod.value?.code || 'Period'}`
      : 'Create Period'
  }
]);

const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);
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

const form = reactive({
  name: '',
  entity_id: '',
  period_type: '' as PerformancePeriodType | '',
  parent_id: '',
  performance_framework_id: '',
  strategic_plan_id: '',
  period_start: '',
  period_end: '',
  planning_due_date: '',
  plan_lock_date: '',
  agreement_due_date: '',
  evaluation_start_date: '',
  evaluation_due_date: ''
});

const entitySelectOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const frameworkSelectOptions = computed(() =>
  selectablePeriodFrameworks(
    form.entity_id,
    existingPeriod.value?.performance_framework_id
  ).map((f) => ({
    value: String(f.id),
    label: `${f.name} (${f.code} v${f.version})`
  }))
);

/** Only half years, quarters and months sit under a year. */
const isSubPeriod = computed(() => ['half_year', 'quarter', 'month'].includes(form.period_type));

const parentPeriodOptions = computed(() =>
  performancePeriodsStore.value
    .filter(
      (p) =>
        p.id !== editId.value &&
        p.period_type === 'annual' &&
        (!form.entity_id || String(p.entity_id) === form.entity_id)
    )
    .map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` }))
);

const strategicPlanOptions = computed(() =>
  periodStrategicPlans()
    .filter((s) => !form.entity_id || String(s.entity_id) === form.entity_id)
    .map((s) => ({ value: String(s.id), label: `${s.name} (${s.code})` }))
);

const selectedParentPeriod = computed(() =>
  form.parent_id
    ? performancePeriodsStore.value.find((p) => String(p.id) === form.parent_id) || null
    : null
);

const selectedFramework = computed(() =>
  form.performance_framework_id
    ? getPeriodFramework(Number(form.performance_framework_id))
    : null
);

const selectedStrategicPlan = computed(() =>
  form.strategic_plan_id ? getPeriodStrategicPlan(Number(form.strategic_plan_id)) : null
);

const hasInheritedStrategicDates = computed(
  () => form.period_type === 'strategic' && selectedStrategicPlan.value !== null
);

const inheritedFrameworkDisplay = computed(() => {
  const fw = selectedFramework.value;
  return fw ? `${fw.name} (${fw.code} v${fw.version})` : '';
});

const willLockFrameworkOnSave = computed(() => {
  if (!selectedFramework.value) return false;
  if (isEditMode.value && existingPeriod.value?.period_state !== 'draft') return false;
  return !selectedFramework.value.locked_at;
});

/** Last filled-in defaults, so they follow a date or framework change but never replace a typed date. */
const autoDue = { agreement: '', evaluation: '' };

function applyDefaultDeadlines() {
  const fw = selectedFramework.value;
  if (!fw) return;
  const agreement =
    form.period_start && fw.agreement_due_days !== null
      ? addDaysIso(form.period_start, fw.agreement_due_days)
      : '';
  const evaluation =
    form.period_end && fw.evaluation_due_days !== null
      ? addDaysIso(form.period_end, fw.evaluation_due_days)
      : '';
  if (!form.agreement_due_date || form.agreement_due_date === autoDue.agreement) {
    form.agreement_due_date = autoDue.agreement = agreement;
  }
  if (!form.evaluation_due_date || form.evaluation_due_date === autoDue.evaluation) {
    form.evaluation_due_date = autoDue.evaluation = evaluation;
  }
}

function onEntityChanged() {
  clearFieldError('entity_id');
  if (
    selectedParentPeriod.value &&
    String(selectedParentPeriod.value.entity_id) !== form.entity_id
  ) {
    form.parent_id = '';
  }
  if (
    selectedStrategicPlan.value &&
    String(selectedStrategicPlan.value.entity_id) !== form.entity_id
  ) {
    form.strategic_plan_id = '';
  }
  if (
    form.performance_framework_id &&
    !frameworkSelectOptions.value.some((o) => o.value === form.performance_framework_id)
  ) {
    form.performance_framework_id = '';
  }
}

function onParentChanged(val: string | number | null) {
  const parent = performancePeriodsStore.value.find((p) => String(p.id) === String(val || ''));
  if (parent) {
    // Auto-fill Entity & Framework from Parent Period to save work
    form.entity_id = String(parent.entity_id);
    form.performance_framework_id = String(parent.performance_framework_id);
    clearFieldError('entity_id');
    clearFieldError('performance_framework_id');
    applyDefaultDeadlines();
  }
}

function onPeriodTypeChanged() {
  clearFieldError('period_type');
  if (!isSubPeriod.value) form.parent_id = '';
  clearFieldError('strategic_plan_id');
  if (form.period_type === 'strategic' && selectedStrategicPlan.value) {
    form.period_start = selectedStrategicPlan.value.period_start;
    form.period_end = selectedStrategicPlan.value.period_end;
  }
}

function onStrategicPlanChanged(val: string | number | null) {
  clearFieldError('strategic_plan_id');
  const sp = getPeriodStrategicPlan(val ? Number(val) : null);
  if (sp && form.period_type === 'strategic') {
    // SQL rule (line 1951): a strategic period has the dates of its strategic plan
    form.period_start = sp.period_start;
    form.period_end = sp.period_end;
    clearFieldError('period_start');
    clearFieldError('period_end');
  }
}

function onPeriodDatesChanged() {
  clearFieldError('period_start');
  clearFieldError('period_end');
  applyDefaultDeadlines();
}

const topMoreMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    disabled: isClosedPeriod.value,
    onClick: () => submitForm(true)
  }
]);

function hydrateForm() {
  isHydrating.value = true;
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);

  if (existingPeriod.value) {
    const r = existingPeriod.value;
    form.name = r.name;
    form.entity_id = String(r.entity_id);
    form.period_type = r.period_type;
    form.parent_id = r.parent_id ? String(r.parent_id) : '';
    form.performance_framework_id = String(r.performance_framework_id);
    form.strategic_plan_id = r.strategic_plan_id ? String(r.strategic_plan_id) : '';
    form.period_start = r.period_start;
    form.period_end = r.period_end;
    form.planning_due_date = r.planning_due_date || '';
    form.plan_lock_date = r.plan_lock_date || '';
    form.agreement_due_date = r.agreement_due_date || '';
    form.evaluation_start_date = r.evaluation_start_date || '';
    form.evaluation_due_date = r.evaluation_due_date || '';
    isDraft.value = r.period_state === 'draft';
    isSaved.value = true;
    captureBaseline();
  } else {
    form.name = '';
    form.entity_id = '';
    form.period_type = '';
    form.parent_id = '';
    form.performance_framework_id = '';
    form.strategic_plan_id = '';
    form.period_start = '';
    form.period_end = '';
    form.planning_due_date = '';
    form.plan_lock_date = '';
    form.agreement_due_date = '';
    form.evaluation_start_date = '';
    form.evaluation_due_date = '';
    isDraft.value = false;
    isSaved.value = false;
  }

  nextTick(() => {
    isHydrating.value = false;
  });
}

watch(editId, hydrateForm, { immediate: true });

watch(
  form,
  () => {
    if (!isHydrating.value) {
      isSaved.value = false;
    }
  },
  { deep: true }
);

function clearForm() {
  isHydrating.value = true;
  form.name = '';
  form.entity_id = '';
  form.period_type = '';
  form.parent_id = '';
  form.performance_framework_id = '';
  form.strategic_plan_id = '';
  form.period_start = '';
  form.period_end = '';
  form.planning_due_date = '';
  form.plan_lock_date = '';
  form.agreement_due_date = '';
  form.evaluation_start_date = '';
  form.evaluation_due_date = '';
  clearProblems();
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isSaved.value = false;
  isDraft.value = false;
  nextTick(() => {
    isHydrating.value = false;
  });
  toast.info('Form cleared.');
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!form.name.trim()) errors.name = 'Period name is required.';
  if (!form.entity_id) errors.entity_id = 'Operating entity is required.';
  if (!form.period_type) errors.period_type = 'Period type is required.';
  if (!form.performance_framework_id) {
    errors.performance_framework_id = 'Performance framework is required.';
  }
  if (form.period_type === 'strategic' && !form.strategic_plan_id) {
    errors.strategic_plan_id = 'Strategic plan is required for a strategic period.';
  }
  if (!form.period_start) errors.period_start = 'Period Start is required.';
  if (!form.period_end) {
    errors.period_end = 'Period End is required.';
  } else if (form.period_start && form.period_end < form.period_start) {
    errors.period_end = 'Period End must be on or after Period Start.';
  }
  if (
    form.planning_due_date &&
    form.plan_lock_date &&
    form.plan_lock_date < form.planning_due_date
  ) {
    errors.plan_lock_date = 'Plan Lock Date must be on or after Planning Due Date.';
  }
  if (
    form.evaluation_start_date &&
    form.evaluation_due_date &&
    form.evaluation_due_date < form.evaluation_start_date
  ) {
    errors.evaluation_due_date = 'Evaluation Due Date must be on or after Evaluation Start Date.';
  }

  // Dates are only checked while they can still change.
  if (!isStructureLocked.value && form.period_start && form.period_end) {
    const parent = selectedParentPeriod.value;
    if (parent && form.period_start < parent.period_start) {
      errors.period_start = `${parent.code} starts on ${formatDisplayDate(parent.period_start)}.`;
    }
    if (parent && form.period_end > parent.period_end) {
      errors.period_end = `${parent.code} ends on ${formatDisplayDate(parent.period_end)}.`;
    }
    const children = performancePeriodsStore.value.filter((p) => p.parent_id === editId.value);
    const early = children.find((c) => c.period_start < form.period_start);
    const late = children.find((c) => c.period_end > form.period_end);
    if (early) errors.period_start = `${early.code} would start before this period.`;
    if (late) errors.period_end = `${late.code} would end after this period.`;
  }

  return errors;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => fieldProblems(collectErrors()));

function validateForm(asDraft: boolean): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors());
  return checkProblems(asDraft);
}

async function submitForm(asDraft = false) {
  if (isClosedPeriod.value) {
    toast.error('Closed performance periods cannot be modified.');
    return;
  }
  if (!validateForm(asDraft)) return;

  const fwId = Number(form.performance_framework_id);
  const fw = getPeriodFramework(fwId);

  if (!asDraft && canSaveAsDraft.value) {
    const ok = await confirmAction({
      tone: 'warning',
      title: 'Open Planning?',
      entityType: 'Performance Period',
      entityName: form.name.trim(),
      message: fw.locked_at
        ? 'The period leaves Draft. Its framework, type and dates can no longer change.'
        : `The period leaves Draft. Its framework, type and dates can no longer change, and ${fw.name} v${fw.version} locks permanently.`,
      confirmLabel: 'Submit'
    });
    if (!ok) return;
  }

  const resolvedType = (form.period_type || 'annual') as PerformancePeriodType;

  if (existingPeriod.value) {
    const r = existingPeriod.value;
    const wasDraft = r.period_state === 'draft';
    r.name = form.name.trim();
    if (wasDraft) r.entity_id = Number(form.entity_id);
    if (wasDraft) r.period_type = resolvedType;
    if (wasDraft) r.parent_id = form.parent_id ? Number(form.parent_id) : null;
    if (wasDraft) r.performance_framework_id = fwId;
    if (wasDraft) r.strategic_plan_id = form.strategic_plan_id ? Number(form.strategic_plan_id) : null;
    if (wasDraft) r.period_start = form.period_start;
    if (wasDraft) r.period_end = form.period_end;
    r.planning_due_date = form.planning_due_date || null;
    r.plan_lock_date = form.plan_lock_date || null;
    r.agreement_due_date = form.agreement_due_date || null;
    r.evaluation_start_date = form.evaluation_start_date || null;
    r.evaluation_due_date = form.evaluation_due_date || null;

    if (wasDraft && !asDraft) {
      r.period_state = 'planning';
      lockFramework(fw.id, todayIso());
      r.logs.unshift({
        id: Date.now(),
        from_state: 'draft',
        to_state: 'planning',
        actor: 'Marta Tadesse',
        note: 'Saved period and opened Planning window',
        changed_at: todayIso()
      });
    }

    isHydrating.value = true;
    isDraft.value = r.period_state === 'draft';
    isSaved.value = true;
    nextTick(() => {
      isHydrating.value = false;
    });

    toast.success(
      asDraft ? `Saved draft changes for ${r.code}.` : `Updated performance period ${r.code}.`
    );
    router.push('/pms/periods');
    return;
  }

  const entityId = Number(form.entity_id);
  const nextId = Math.max(0, ...performancePeriodsStore.value.map((p) => p.id)) + 1;
  const code = generatePerformancePeriodCode(entityId, resolvedType, form.period_start);
  const initialState = asDraft ? 'draft' : 'planning';

  if (!asDraft) lockFramework(fwId, todayIso());

  performancePeriodsStore.value.unshift({
    id: nextId,
    code,
    name: form.name.trim(),
    entity_id: entityId,
    performance_framework_id: fwId,
    parent_id: form.parent_id ? Number(form.parent_id) : null,
    strategic_plan_id: form.strategic_plan_id ? Number(form.strategic_plan_id) : null,
    period_type: resolvedType,
    period_state: initialState,
    results_announced_at: null,
    period_start: form.period_start,
    period_end: form.period_end,
    planning_due_date: form.planning_due_date || null,
    plan_lock_date: form.plan_lock_date || null,
    agreement_due_date: form.agreement_due_date || null,
    evaluation_start_date: form.evaluation_start_date || null,
    evaluation_due_date: form.evaluation_due_date || null,
    state: 'active',
    logs: [
      {
        id: Date.now(),
        from_state: null,
        to_state: initialState,
        actor: 'Marta Tadesse',
        note: asDraft
          ? `Created ${code} in Draft`
          : `Created ${code} and opened Planning window under ${fw.code} v${fw.version}`,
        changed_at: todayIso()
      }
    ]
  });

  isHydrating.value = true;
  isDraft.value = asDraft;
  isSaved.value = true;
  nextTick(() => {
    isHydrating.value = false;
  });

  toast.success(
    asDraft ? `Saved ${code} as Draft.` : `Created ${code} and opened Planning.`
  );
  router.push('/pms/periods');
}
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Top Bar -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraft" />
        </template>
      </AppBreadcrumb>

      <div class="header-actions">
        <BaseDropdownMenu
          v-if="canSaveAsDraft"
          :items="topMoreMenuItems"
          align="right"
          minWidth="184px"
        >
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="More save options"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          :disabled="isClosedPeriod || (isStructureLocked && !canUndo)"
          @clear="clearForm"
          @undo="undoChanges"
        />

        <AppButton
          variant="primary"
          size="md"
          :disabled="isClosedPeriod"
          @click="submitForm(false)"
        >
          {{ canSaveAsDraft ? 'Submit' : 'Save' }}
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : canSaveAsDraft ? 'Submit' : 'Save'"
      @select="goToProblem"
      @action="submitForm(problemsAsDraft)"
      @close="clearProblems"
    />

    <!-- Card 1: Core Identity, Entity, Hierarchy & Pinned Framework (Zero Section Titles) -->
    <section class="form-card">
      <BaseAlert
        v-if="isClosedPeriod"
        type="subtle"
        status="error"
        title="Closed Period"
        description="This performance period is closed and its evaluation snapshots are permanently frozen."
      >
        <template #title-badge>
          <BaseBadge color="error" size="sm">Locked</BaseBadge>
        </template>
      </BaseAlert>

      <BaseAlert
        v-if="isStructureLocked && !isClosedPeriod"
        type="subtle"
        status="info"
        title="Structure Is Fixed"
        description="This period has left Draft, so its entity, framework, type and dates cannot change. The name and due dates still can."
      />

      <BaseAlert
        v-if="willLockFrameworkOnSave && selectedFramework"
        type="subtle"
        status="warning"
        :title="`Locks ${selectedFramework.code} v${selectedFramework.version}`"
        description="Submitting opens Planning and locks this framework version permanently. Use Save as Draft from the 3-dot menu if rulebook edits are still pending."
      >
        <template #title-badge>
          <BaseBadge color="blue" size="sm">Rulebook Lock</BaseBadge>
        </template>
      </BaseAlert>

      <div class="form-grid-3">
        <!-- Row 1: Entity-First Cascading Order (Entity -> Name -> Period Type) -->
        <FormEntitySelect
          v-model="form.entity_id"
          label="Entity"
          placeholder="Select Entity"
          :options="entitySelectOptions"
          :disabled="isStructureLocked"
          :error="fieldErrors.entity_id"
          data-problem="entity_id"
          :teleport="true"
          required
          @update:model-value="onEntityChanged"
        />

        <FormInput
          v-model="form.name"
          label="Name"
          :disabled="isClosedPeriod"
          :error="fieldErrors.name"
          data-problem="name"
          required
          @update:model-value="clearFieldError('name')"
        />

        <FormSelect
          v-model="form.period_type"
          label="Type"
          placeholder="Select Type"
          :options="periodTypeOptions"
          :disabled="isStructureLocked"
          :error="fieldErrors.period_type"
          data-problem="period_type"
          :teleport="true"
          required
          @update:model-value="onPeriodTypeChanged"
        />

        <!-- Row 2: Hierarchy, Pinned Framework & Strategic Plan -->
        <FormSelect
          v-model="form.parent_id"
          label="Parent Period"
          placeholder="Select Period"
          :options="parentPeriodOptions"
          :disabled="isStructureLocked || !isSubPeriod"
          :hint="form.period_type && !isSubPeriod ? 'Only half years, quarters and months sit under a year.' : ''"
          :clearable="true"
          :teleport="true"
          @update:model-value="onParentChanged"
        />

        <FormInput
          v-if="selectedParentPeriod"
          :model-value="inheritedFrameworkDisplay"
          label="Framework"
          :hint="`Inherited from ${selectedParentPeriod.code}.`"
          disabled
        />
        <FormSelect
          v-else
          v-model="form.performance_framework_id"
          label="Framework"
          placeholder="Select Framework"
          :options="frameworkSelectOptions"
          :disabled="isStructureLocked"
          :error="fieldErrors.performance_framework_id"
          data-problem="performance_framework_id"
          :teleport="true"
          required
          @update:model-value="clearFieldError('performance_framework_id'); applyDefaultDeadlines()"
        />

        <FormSelect
          v-model="form.strategic_plan_id"
          label="Plan"
          placeholder="Select Plan"
          :options="strategicPlanOptions"
          :disabled="isStructureLocked"
          :error="fieldErrors.strategic_plan_id"
          data-problem="strategic_plan_id"
          :required="form.period_type === 'strategic'"
          :clearable="true"
          :teleport="true"
          @update:model-value="onStrategicPlanChanged"
        />
      </div>
    </section>

    <!-- Card 2: Window Dates & Cycle Gate Deadlines (Zero Section Titles, 3-Column Grid) -->
    <section class="form-card">
      <div class="form-grid-3">
        <FormInput
          v-model="form.period_start"
          label="Start Date"
          type="date"
          :disabled="isStructureLocked || hasInheritedStrategicDates"
          :hint="hasInheritedStrategicDates && selectedStrategicPlan ? `Inherited from ${selectedStrategicPlan.code}.` : ''"
          :error="fieldErrors.period_start"
          data-problem="period_start"
          required
          @update:model-value="onPeriodDatesChanged; applyDefaultDeadlines()"
        />

        <FormInput
          v-model="form.period_end"
          label="End Date"
          type="date"
          :disabled="isStructureLocked || hasInheritedStrategicDates"
          :hint="hasInheritedStrategicDates && selectedStrategicPlan ? `Inherited from ${selectedStrategicPlan.code}.` : ''"
          :error="fieldErrors.period_end"
          data-problem="period_end"
          required
          @update:model-value="onPeriodDatesChanged; applyDefaultDeadlines()"
        />

        <FormInput
          v-model="form.planning_due_date"
          label="Planning Due"
          type="date"
          :disabled="isClosedPeriod"
          @update:model-value="clearFieldError('plan_lock_date')"
        />

        <FormInput
          v-model="form.plan_lock_date"
          label="Plan Lock"
          type="date"
          :disabled="isClosedPeriod"
          :error="fieldErrors.plan_lock_date"
          data-problem="plan_lock_date"
          @update:model-value="clearFieldError('plan_lock_date')"
        />

        <FormInput
          v-model="form.agreement_due_date"
          label="Agreement Due"
          type="date"
          :disabled="isClosedPeriod"
        />

        <FormInput
          v-model="form.evaluation_start_date"
          label="Evaluation Start"
          type="date"
          :disabled="isClosedPeriod"
          @update:model-value="clearFieldError('evaluation_due_date')"
        />

        <FormInput
          v-model="form.evaluation_due_date"
          label="Evaluation Due"
          type="date"
          :disabled="isClosedPeriod"
          :error="fieldErrors.evaluation_due_date"
          data-problem="evaluation_due_date"
          @update:model-value="clearFieldError('evaluation_due_date')"
        />
      </div>
    </section>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.form-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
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

@media (max-width: 900px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
