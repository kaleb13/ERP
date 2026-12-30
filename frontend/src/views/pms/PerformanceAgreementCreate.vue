<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { MoreVertical, Save } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormEntitySelect from '../../components/common/forms/FormEntitySelect.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate, todayIso } from '../../utils/dateFormat';
import { isRichTextEmpty } from '../../utils/richText';
import { pmsEntitiesCatalog } from './performancePeriodData';
import {
  employeeOption,
  scorecardsStore,
  pmsEmployeesCatalog,
  pmsCommitteesCatalog,
  getUsableFormTemplates,
  getPeriodRefById
} from './scorecardData';
import {
  performanceAgreementsStore,
  agreementBlocker,
  agreementCounterparty,
  agreementPeriods,
  agreementSubjectId,
  agreementSupervisorId,
  freeAgreementPeriods,
  getScorecardRefById,
  partiesProblem,
  replaceBlocker,
  replacementScorecard,
  saveAgreement,
  type PerformanceAgreementRecord
} from './performanceAgreementData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const findAgreement = (id: unknown): PerformanceAgreementRecord | null =>
  performanceAgreementsStore.value.find((a) => a.id === Number(id)) || null;

const isEditMode = computed(() => Boolean(route.params.id));
const editing = computed(() => (isEditMode.value ? findAgreement(route.params.id) : null));
/** The agreement a new version is made from: picked by Amend or Create Offer, or kept by a draft of it. */
const replaced = computed(() => findAgreement(editing.value ? editing.value.amended_from_id : route.query.amendId));
/** A new version keeps its plan and window; only the terms change. */
const isPlanFixed = computed(() => Boolean(replaced.value));

// ─── Form ────────────────────────────────────────────────────────────────────
const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);

const blankForm = () => ({
  entity_id: '',
  scorecard_id: '',
  performance_period_id: '',
  subject_employee_id: '',
  supervisor_employee_id: '',
  committee_id: '',
  due_date: '',
  performance_form_template_id: '',
  implementation_approach: '',
  support_commitments: ''
});
const form = reactive(blankForm());
/** Both texts are optional, so they start closed, and open when they already hold something. */
const approachOpen = ref(false);
const supportOpen = ref(false);
const errors = reactive<Record<string, string>>({});

const text = (value: number | null | undefined): string => (value ? String(value) : '');
const card = computed(() => getScorecardRefById(Number(form.scorecard_id)));

// ─── Options ─────────────────────────────────────────────────────────────────
const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: `${e.name} (${e.code})` }))
);

/** Only plans that can be signed now, plus the one this form already holds. */
const scorecardOptions = computed(() =>
  scorecardsStore.value
    .filter(
      (s) =>
        String(s.id) === form.scorecard_id ||
        ((!form.entity_id || String(s.entity_id) === form.entity_id) && freeAgreementPeriods(s, editing.value?.id).length > 0)
    )
    .map((s) => ({ value: String(s.id), label: `${s.name} (${s.code})` }))
);

const periodOptions = computed(() =>
  (card.value ? agreementPeriods(card.value) : [])
    .filter((p) => isPlanFixed.value || !agreementBlocker(card.value!, p.id, editing.value?.id))
    .map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` }))
);

const employeeOptions = computed(() =>
  pmsEmployeesCatalog.filter((e) => e.entity_id === card.value?.entity_id).map(employeeOption)
);
const supervisorOptions = computed(() => employeeOptions.value.filter((o) => o.value !== form.subject_employee_id));

const committeeOptions = computed(() =>
  pmsCommitteesCatalog
    .filter((c) => String(c.entity_id) === form.entity_id)
    .map((c) => ({ value: String(c.id), label: `${c.name} (${c.code})` }))
);

const formTemplateOptions = computed(() =>
  // Some forms, such as Form 10, are the plan and its agreement on one sheet
  getUsableFormTemplates(
    ['agreement', 'plan'],
    getPeriodRefById(Number(form.performance_period_id))?.performance_framework_id,
    Number(form.performance_form_template_id) || null
  ).map((t) => ({ value: String(t.id), label: `${t.name} (${t.code})` }))
);

/** Why an input cannot be changed, shown on hover. Only what comes from the scorecard waits for it. */
const locked = computed(() => {
  const plan = card.value;
  const first = plan ? '' : 'Select the scorecard first.';
  const kept = isPlanFixed.value ? 'A new version keeps the scorecard, period and employee of the last one.' : '';
  return {
    plan: kept,
    period:
      first || kept || (periodOptions.value.length === 1 && form.performance_period_id ? 'This scorecard is signed for this period only.' : ''),
    employee: first || kept || (plan?.employee_id ? 'This scorecard belongs to this employee.' : ''),
    filled: first,
    committee: form.entity_id ? '' : 'Select the entity first.'
  };
});

/** A date already gone would make a new agreement late the moment it is sent. */
const upcoming = (date: string | null | undefined): string => (date && date >= todayIso() ? date : '');

/** The period sets the due date. When that day has gone the input is empty, so say why. */
const dueHint = computed(() => {
  const date = getPeriodRefById(Number(form.performance_period_id))?.agreement_due_date;
  return card.value && date && !upcoming(date) ? `The period's date, ${formatDisplayDate(date)}, has passed. Select a new one.` : '';
});
const supervisorHint = computed(() => {
  if (form.committee_id) return 'Select the chair, who signs for the committee.';
  return card.value ? agreementCounterparty(card.value).why : '';
});

/** The scorecard knows who signs, for which window, by when and on which form. */
function fillFromScorecard(previous: string = '') {
  const plan = card.value;
  const periods = plan ? freeAgreementPeriods(plan, editing.value?.id) : [];
  if (plan) form.entity_id = String(plan.entity_id);
  form.performance_period_id = periods.length === 1 ? String(periods[0].id) : '';
  form.subject_employee_id = text(plan && agreementSubjectId(plan));
  form.supervisor_employee_id = text(plan && agreementSupervisorId(plan));
  const committee = plan && agreementCounterparty(plan).committeeId;
  if (committee) form.committee_id = String(committee);
  // A template the user chose stays while it fits the scorecard; one filled by the last scorecard is replaced
  const chosen = form.performance_form_template_id;
  const byUser = chosen !== text(getScorecardRefById(Number(previous))?.performance_form_template_id);
  const fits =
    !plan ||
    getUsableFormTemplates(
      ['agreement', 'plan'],
      getPeriodRefById(plan.performance_period_id)?.performance_framework_id
    ).some((t) => String(t.id) === chosen);
  if (!chosen || !byUser || !fits) form.performance_form_template_id = text(plan?.performance_form_template_id);
  form.due_date = upcoming(getPeriodRefById(Number(form.performance_period_id))?.agreement_due_date);
}

watch(
  () => form.scorecard_id,
  (_id, previous) => {
    if (!isHydrating.value) fillFromScorecard(previous);
  }
);

watch(
  () => form.entity_id,
  (entity) => {
    if (isHydrating.value) return;
    if (card.value && String(card.value.entity_id) !== entity) form.scorecard_id = '';
    if (!committeeOptions.value.some((o) => o.value === form.committee_id)) form.committee_id = '';
  }
);

watch(
  () => form.performance_period_id,
  (id) => {
    if (!isHydrating.value && !form.due_date) form.due_date = upcoming(getPeriodRefById(Number(id))?.agreement_due_date);
  }
);

watch(
  () => form.subject_employee_id,
  (id) => {
    if (!isHydrating.value && id && id === form.supervisor_employee_id) form.supervisor_employee_id = '';
  }
);

function hydrateForm() {
  // A sent agreement is changed by a new version, never in place
  if (isEditMode.value && editing.value?.agreement_state !== 'draft') {
    router.replace(editing.value ? `/pms/agreements/${editing.value.id}` : '/pms/agreements');
    return;
  }
  if (!isEditMode.value && replaced.value && replaceBlocker(replaced.value)) {
    toast.warning(replaceBlocker(replaced.value));
    router.replace(`/pms/agreements/${replaced.value.id}`);
    return;
  }
  isHydrating.value = true;
  Object.keys(errors).forEach((k) => delete errors[k]);
  Object.assign(form, blankForm());

  const source = editing.value ?? replaced.value;
  if (source) {
    Object.assign(form, {
      entity_id: String(source.entity_id),
      scorecard_id: String(editing.value ? source.scorecard_id : (replacementScorecard(source)?.id ?? source.scorecard_id)),
      performance_period_id: String(source.performance_period_id),
      subject_employee_id: String(source.subject_employee_id),
      supervisor_employee_id: text(source.supervisor_employee_id),
      committee_id: text(source.committee_id),
      due_date: editing.value ? source.due_date : upcoming(source.due_date),
      performance_form_template_id: text(source.performance_form_template_id),
      implementation_approach: source.implementation_approach || '',
      support_commitments: source.support_commitments || ''
    });
  } else if (route.query.scorecardId) {
    form.scorecard_id = String(route.query.scorecardId);
    fillFromScorecard();
    // What was already typed in the small form on the scorecard page
    (['subject_employee_id', 'supervisor_employee_id', 'committee_id', 'due_date', 'implementation_approach', 'support_commitments'] as const).forEach((key) => {
      if (route.query[key]) form[key] = String(route.query[key]);
    });
  }
  approachOpen.value = !isRichTextEmpty(form.implementation_approach);
  supportOpen.value = !isRichTextEmpty(form.support_commitments);
  isDraft.value = isEditMode.value;
  isSaved.value = isEditMode.value;
  if (isEditMode.value) captureBaseline();
  nextTick(() => {
    isHydrating.value = false;
  });
}

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft,
  isHydrating,
  captureState: () => ({ form: { ...form } }),
  restoreState: (snap) => {
    isHydrating.value = true;
    Object.assign(form, snap.form);
    nextTick(() => {
      isHydrating.value = false;
    });
  },
  onAfterUndo: () => {
    Object.keys(errors).forEach((k) => delete errors[k]);
  }
});

onMounted(hydrateForm);
watch(() => [route.params.id, route.query.amendId], hydrateForm);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  const list = { label: 'Performance Agreements', to: '/pms/agreements' };
  if (editing.value) return [list, { label: editing.value.code, to: `/pms/agreements/${editing.value.id}` }, { label: 'Edit' }];
  if (replaced.value) {
    return [
      list,
      { label: replaced.value.code, to: `/pms/agreements/${replaced.value.id}` },
      { label: `Create Offer (v${replaced.value.version + 1})` }
    ];
  }
  return [list, { label: 'Create Agreement' }];
});

function clearForm() {
  clearProblems();
  Object.keys(errors).forEach((k) => delete errors[k]);
  // A new version keeps the plan it is made on
  const keep = isPlanFixed.value
    ? {
        entity_id: form.entity_id,
        scorecard_id: form.scorecard_id,
        performance_period_id: form.performance_period_id,
        subject_employee_id: form.subject_employee_id
      }
    : {};
  isHydrating.value = true;
  Object.assign(form, blankForm(), keep);
  isDraft.value = false;
  isSaved.value = false;
  nextTick(() => {
    isHydrating.value = false;
  });
  toast.info('Form cleared.');
}

// ─── Checking and saving ─────────────────────────────────────────────────────
/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(asDraft: boolean): Record<string, string> {
  const found: Record<string, string> = {};
  if (!form.entity_id) found.entity_id = 'Select the entity.';
  if (!form.scorecard_id) found.scorecard_id = 'Select the scorecard.';
  // The rest is locked until a scorecard is picked
  if (!card.value) return found;
  if (!form.performance_period_id) found.performance_period_id = 'Select the period.';
  else {
    const blocker = agreementBlocker(card.value, Number(form.performance_period_id), editing.value?.id, replaced.value?.id);
    if (blocker) found.scorecard_id = blocker;
  }
  if (!form.subject_employee_id) found.subject_employee_id = 'Select the employee.';
  const parties = partiesProblem(Number(form.subject_employee_id) || null, Number(form.supervisor_employee_id) || null);
  if (parties) found.supervisor_employee_id = parties;
  if (!form.due_date) found.due_date = 'Select the due date.';
  else if (!asDraft && !upcoming(form.due_date)) found.due_date = 'The due date must be today or later.';
  return found;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist((asDraft) => fieldProblems(collectErrors(asDraft)));

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  form,
  () => {
    if (!isHydrating.value) isSaved.value = false;
    const left = collectErrors(problemsAsDraft.value);
    Object.keys(errors).forEach((key) => {
      if (!left[key]) delete errors[key];
    });
  },
  { deep: true }
);

function persistAgreement(asDraft: boolean) {
  Object.keys(errors).forEach((k) => delete errors[k]);
  Object.assign(errors, collectErrors(asDraft));
  if (!checkProblems(asDraft)) return;

  const saved = saveAgreement(
    {
      scorecard_id: Number(form.scorecard_id),
      performance_period_id: Number(form.performance_period_id),
      subject_employee_id: Number(form.subject_employee_id),
      supervisor_employee_id: Number(form.supervisor_employee_id),
      committee_id: Number(form.committee_id) || null,
      due_date: form.due_date,
      performance_form_template_id: Number(form.performance_form_template_id) || null,
      implementation_approach: form.implementation_approach,
      support_commitments: form.support_commitments
    },
    { asDraft, edit: editing.value, replaces: replaced.value }
  );
  isDraft.value = asDraft;
  isSaved.value = true;
  toast.success(asDraft ? `${saved.code} saved as draft.` : `${saved.code} sent to the employee to sign.`);
  router.push('/pms/agreements');
}

const moreActionItems = computed<DropdownMenuItem[]>(() => [
  { key: 'save-draft', label: 'Save as Draft', icon: Save, onClick: () => persistAgreement(true) }
]);
</script>

<template>
  <div class="create-page">
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraft" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <BaseDropdownMenu :items="moreActionItems" align="right" minWidth="184px">
          <template #trigger="{ toggle }">
            <AppButton variant="secondary-gray" size="md" :iconOnly="true" aria-label="More save options" @click="toggle">
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
        <FormClearUndoButton :is-undo="canUndo" size="md" @clear="clearForm" @undo="undoChanges" />
        <AppButton variant="primary" size="md" @click="persistAgreement(false)">Submit</AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : 'Submit'"
      @select="goToProblem"
      @action="persistAgreement(problemsAsDraft)"
      @close="clearProblems"
    />

    <section class="form-card">
      <BaseAlert
        v-if="replaced"
        type="subtle"
        :status="replaced.agreement_state === 'declined' ? 'warning' : 'info'"
        :title="replaced.agreement_state === 'declined' ? 'Why the Last Offer Was Declined' : `New Version of ${replaced.code}`"
        :description="
          replaced.agreement_state === 'declined'
            ? replaced.decline_reason || ''
            : 'The signed agreement stays in force until both people sign this one.'
        "
      />

      <div class="form-grid-3">
        <BaseTooltip block :text="locked.plan" :disabled="!locked.plan">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            :disabled="Boolean(locked.plan)"
            :error="errors.entity_id"
            data-problem="entity_id"
            required
            :teleport="true"
          />
        </BaseTooltip>
        <BaseTooltip block :text="locked.plan" :disabled="!locked.plan">
          <FormSelect
            v-model="form.scorecard_id"
            label="Scorecard"
            placeholder="Select Scorecard"
            :options="scorecardOptions"
            :disabled="Boolean(locked.plan)"
            :hint="isPlanFixed ? '' : 'Only approved scorecards that still need an agreement are listed.'"
            :error="errors.scorecard_id"
            data-problem="scorecard_id"
            required
            :teleport="true"
          />
        </BaseTooltip>
        <BaseTooltip block :text="locked.period" :disabled="!locked.period">
          <FormSelect
            v-model="form.performance_period_id"
            label="Period"
            placeholder="Select Period"
            :options="periodOptions"
            :disabled="Boolean(locked.period)"
            :error="errors.performance_period_id"
            data-problem="performance_period_id"
            required
            :teleport="true"
          />
        </BaseTooltip>
        <BaseTooltip block :text="locked.employee" :disabled="!locked.employee">
          <FormSelect
            v-model="form.subject_employee_id"
            label="Employee"
            placeholder="Select Employee"
            :options="employeeOptions"
            :disabled="Boolean(locked.employee)"
            :hint="card && !card.employee_id ? 'The head of the unit signs for a unit scorecard.' : ''"
            :error="errors.subject_employee_id"
            data-problem="subject_employee_id"
            required
            :teleport="true"
          />
        </BaseTooltip>
        <BaseTooltip block :text="locked.filled" :disabled="!locked.filled">
          <FormSelect
            v-model="form.supervisor_employee_id"
            label="Supervisor"
            placeholder="Select Supervisor"
            :options="supervisorOptions"
            :disabled="Boolean(locked.filled)"
            :hint="supervisorHint"
            :error="errors.supervisor_employee_id"
            data-problem="supervisor_employee_id"
            required
            :teleport="true"
          />
        </BaseTooltip>
        <BaseTooltip block :text="locked.filled" :disabled="!locked.filled">
          <FormInput
            v-model="form.due_date"
            type="date"
            label="Due Date"
            :hint="dueHint"
            :error="errors.due_date"
            :disabled="Boolean(locked.filled)"
            data-problem="due_date"
            required
          />
        </BaseTooltip>
        <BaseTooltip block :text="locked.committee" :disabled="!locked.committee">
          <FormSelect
            v-model="form.committee_id"
            label="Committee"
            placeholder="Select Committee"
            :options="committeeOptions"
            :disabled="Boolean(locked.committee)"
            :clearable="true"
            :teleport="true"
          />
        </BaseTooltip>
        <FormSelect
          v-model="form.performance_form_template_id"
          label="Template"
          placeholder="Select Template"
          :options="formTemplateOptions"
          :clearable="true"
          :teleport="true"
        />
      </div>
    </section>

    <BaseCollapsible v-model="approachOpen" title="Implementation Approach" radius="lg">
      <FormRichText
        v-model="form.implementation_approach"
        help-text="How the employee will reach the targets."
        placeholder=""
        :max-length="5000"
      />
    </BaseCollapsible>

    <BaseCollapsible v-model="supportOpen" title="Support Commitments" radius="lg">
      <FormRichText
        v-model="form.support_commitments"
        help-text="What the supervisor will provide, such as resources or training."
        placeholder=""
        :max-length="5000"
      />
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
  background: transparent;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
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

@media (max-width: 960px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}
</style>
