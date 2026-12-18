<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { MoreVertical, Save } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/AppBreadcrumb.vue';
import SaveStateBadge from '../../components/SaveStateBadge.vue';
import AppButton from '../../components/AppButton.vue';
import BaseAlert from '../../components/BaseAlert.vue';
import BaseBadge from '../../components/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/BaseDropdownMenu.vue';
import FormClearUndoButton from '../../components/FormClearUndoButton.vue';
import FormInput from '../../components/FormInput.vue';
import FormSelect from '../../components/FormSelect.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  performancePeriodsStore,
  pmsEntitiesCatalog,
  pmsFrameworksCatalog,
  pmsStrategicPlansCatalog,
  periodTypeOptions,
  getFrameworkById,
  getStrategicPlanById,
  addDaysIso,
  generatePerformancePeriodCode,
  type PerformancePeriodType
} from './performancePeriodData';

const todayIso = () => new Date().toISOString().slice(0, 10);

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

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
  pmsFrameworksCatalog.value.map((f) => ({
    value: String(f.id),
    label: `${f.name} (${f.code} v${f.version})`
  }))
);

const parentPeriodOptions = computed(() =>
  performancePeriodsStore.value
    .filter(
      (p) =>
        p.id !== editId.value &&
        (!form.entity_id || String(p.entity_id) === form.entity_id) &&
        (p.period_type === 'strategic' ||
          p.period_type === 'annual' ||
          p.period_type === 'half_year')
    )
    .map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` }))
);

const strategicPlanOptions = computed(() =>
  pmsStrategicPlansCatalog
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
    ? getFrameworkById(Number(form.performance_framework_id))
    : null
);

const selectedStrategicPlan = computed(() =>
  form.strategic_plan_id ? getStrategicPlanById(Number(form.strategic_plan_id)) : null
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

function applyDefaultDeadlines() {
  const fw = selectedFramework.value;
  if (!fw) return;
  if (form.period_start && fw.agreement_due_days !== null && !form.agreement_due_date) {
    form.agreement_due_date = addDaysIso(form.period_start, fw.agreement_due_days);
  }
  if (form.period_end && fw.evaluation_due_days !== null && !form.evaluation_due_date) {
    form.evaluation_due_date = addDaysIso(form.period_end, fw.evaluation_due_days);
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
  clearFieldError('strategic_plan_id');
  if (form.period_type === 'strategic' && selectedStrategicPlan.value) {
    form.period_start = selectedStrategicPlan.value.period_start;
    form.period_end = selectedStrategicPlan.value.period_end;
  }
}

function onStrategicPlanChanged(val: string | number | null) {
  clearFieldError('strategic_plan_id');
  const sp = getStrategicPlanById(val ? Number(val) : null);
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
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isSaved.value = false;
  isDraft.value = false;
  nextTick(() => {
    isHydrating.value = false;
  });
  toast.info('Form cleared.');
}

function validateForm(): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);

  if (!form.name.trim()) fieldErrors.name = 'Period name is required.';
  if (!form.entity_id) fieldErrors.entity_id = 'Operating entity is required.';
  if (!form.period_type) fieldErrors.period_type = 'Period type is required.';
  if (!form.performance_framework_id) {
    fieldErrors.performance_framework_id = 'Performance framework is required.';
  }
  if (form.period_type === 'strategic' && !form.strategic_plan_id) {
    fieldErrors.strategic_plan_id = 'Strategic plan is required for a strategic period.';
  }
  if (!form.period_start) fieldErrors.period_start = 'Period Start is required.';
  if (!form.period_end) {
    fieldErrors.period_end = 'Period End is required.';
  } else if (form.period_start && form.period_end < form.period_start) {
    fieldErrors.period_end = 'Period End must be on or after Period Start.';
  }
  if (
    form.planning_due_date &&
    form.plan_lock_date &&
    form.plan_lock_date < form.planning_due_date
  ) {
    fieldErrors.plan_lock_date = 'Plan Lock Date must be on or after Planning Due Date.';
  }
  if (
    form.evaluation_start_date &&
    form.evaluation_due_date &&
    form.evaluation_due_date < form.evaluation_start_date
  ) {
    fieldErrors.evaluation_due_date = 'Evaluation Due Date must be on or after Evaluation Start Date.';
  }

  return Object.keys(fieldErrors).length === 0;
}

function submitForm(asDraft = false) {
  if (isClosedPeriod.value) {
    toast.error('Closed performance periods cannot be modified.');
    return;
  }
  if (!validateForm()) {
    toast.error('Please review the highlighted required fields.');
    return;
  }

  const fwId = Number(form.performance_framework_id);
  const fw = getFrameworkById(fwId);
  const resolvedType = (form.period_type || 'annual') as PerformancePeriodType;

  if (existingPeriod.value) {
    const r = existingPeriod.value;
    const wasDraft = r.period_state === 'draft';
    r.name = form.name.trim();
    r.entity_id = Number(form.entity_id);
    r.period_type = resolvedType;
    r.parent_id = form.parent_id ? Number(form.parent_id) : null;
    r.performance_framework_id = fwId;
    r.strategic_plan_id = form.strategic_plan_id ? Number(form.strategic_plan_id) : null;
    r.period_start = form.period_start;
    r.period_end = form.period_end;
    r.planning_due_date = form.planning_due_date || null;
    r.plan_lock_date = form.plan_lock_date || null;
    r.agreement_due_date = form.agreement_due_date || null;
    r.evaluation_start_date = form.evaluation_start_date || null;
    r.evaluation_due_date = form.evaluation_due_date || null;

    if (wasDraft && !asDraft) {
      r.period_state = 'planning';
      if (!fw.locked_at) fw.locked_at = todayIso();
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

  if (!asDraft && !fw.locked_at) {
    fw.locked_at = todayIso();
  }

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
              size="sm"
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
          size="sm"
          :disabled="isClosedPeriod"
          @clear="clearForm"
          @undo="undoChanges"
        />

        <AppButton
          variant="primary"
          size="sm"
          :disabled="isClosedPeriod"
          @click="submitForm(false)"
        >
          Save
        </AppButton>
      </div>
    </div>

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
        v-if="selectedParentPeriod"
        type="subtle"
        status="info"
        :title="`Inherits Framework from ${selectedParentPeriod.code}`"
        :description="`Child periods automatically carry their parent period's framework version (${inheritedFrameworkDisplay}).`"
      >
        <template #title-badge>
          <BaseBadge color="blue" size="sm">Inherited</BaseBadge>
        </template>
      </BaseAlert>

      <BaseAlert
        v-if="hasInheritedStrategicDates && selectedStrategicPlan"
        type="subtle"
        status="info"
        :title="`Dates Inherited from ${selectedStrategicPlan.code}`"
        description="A strategic performance period automatically adopts the start and end horizon of its linked Strategic Plan."
      >
        <template #title-badge>
          <BaseBadge color="blue" size="sm">Strategic Horizon</BaseBadge>
        </template>
      </BaseAlert>

      <BaseAlert
        v-if="willLockFrameworkOnSave && selectedFramework"
        type="subtle"
        status="warning"
        :title="`Locks ${selectedFramework.code} v${selectedFramework.version}`"
        description="When the first period on a framework version leaves Draft, that version locks permanently. Use Save as Draft from the 3-dot menu if rulebook edits are still pending."
      >
        <template #title-badge>
          <BaseBadge color="warning" size="sm">Rulebook Lock</BaseBadge>
        </template>
      </BaseAlert>

      <div class="form-grid-3">
        <!-- Row 1: Entity-First Cascading Order (Name -> Entity -> Period Type) -->
        <FormInput
          v-model="form.name"
          label="Name"
          :disabled="isClosedPeriod"
          :error="fieldErrors.name"
          required
          @update:model-value="clearFieldError('name')"
        />

        <FormSelect
          v-model="form.entity_id"
          label="Entity"
          placeholder="Select Entity"
          :options="entitySelectOptions"
          :disabled="isClosedPeriod"
          :error="fieldErrors.entity_id"
          :teleport="true"
          required
          @update:model-value="onEntityChanged"
        />

        <FormSelect
          v-model="form.period_type"
          label="Type"
          placeholder="Select Type"
          :options="periodTypeOptions"
          :disabled="isClosedPeriod"
          :error="fieldErrors.period_type"
          :teleport="true"
          required
          @update:model-value="onPeriodTypeChanged"
        />

        <!-- Row 2: Hierarchy, Pinned Framework & Strategic Plan -->
        <FormSelect
          v-model="form.parent_id"
          label="Parent"
          placeholder="Select Period"
          :options="parentPeriodOptions"
          :disabled="isClosedPeriod"
          :clearable="true"
          :teleport="true"
          @update:model-value="onParentChanged"
        />

        <FormInput
          v-if="selectedParentPeriod"
          :model-value="inheritedFrameworkDisplay"
          label="Framework"
          disabled
        />
        <FormSelect
          v-else
          v-model="form.performance_framework_id"
          label="Framework"
          placeholder="Select Framework"
          :options="frameworkSelectOptions"
          :disabled="isClosedPeriod"
          :error="fieldErrors.performance_framework_id"
          :teleport="true"
          required
          @update:model-value="clearFieldError('performance_framework_id'); applyDefaultDeadlines()"
        />

        <FormSelect
          v-model="form.strategic_plan_id"
          label="Plan"
          placeholder="Select Plan"
          :options="strategicPlanOptions"
          :disabled="isClosedPeriod"
          :error="fieldErrors.strategic_plan_id"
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
          :disabled="isClosedPeriod || hasInheritedStrategicDates"
          :error="fieldErrors.period_start"
          required
          @update:model-value="onPeriodDatesChanged"
        />

        <FormInput
          v-model="form.period_end"
          label="End Date"
          type="date"
          :disabled="isClosedPeriod || hasInheritedStrategicDates"
          :error="fieldErrors.period_end"
          required
          @update:model-value="onPeriodDatesChanged"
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
