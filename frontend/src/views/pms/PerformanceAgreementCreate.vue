<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { MoreVertical, Save } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  performancePeriodsStore,
  pmsEntitiesCatalog
} from './performancePeriodData';
import {
  employeeOption,
  scorecardsStore,
  pmsEmployeesCatalog,
  pmsCommitteesCatalog,
  getUsableFormTemplates,
  getEmployeeRefById,
  getPeriodRefById
} from './scorecardData';
import {
  performanceAgreementsStore,
  generateAgreementCode,
  type PerformanceAgreementRecord
} from './performanceAgreementData';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const amendId = computed(() => (route.query.amendId ? Number(route.query.amendId) : null));
const prefillScorecardId = computed(() =>
  route.query.scorecardId ? Number(route.query.scorecardId) : null
);

const isEditMode = computed(() => Boolean(editId.value));
const isAmendMode = computed(() => !isEditMode.value && Boolean(amendId.value));

const existingRecord = computed<PerformanceAgreementRecord | null>(() =>
  editId.value
    ? performanceAgreementsStore.value.find((a) => a.id === editId.value) || null
    : null
);

const amendSourceRecord = computed<PerformanceAgreementRecord | null>(() =>
  amendId.value
    ? performanceAgreementsStore.value.find((a) => a.id === amendId.value) || null
    : null
);

const nextVersion = computed(() =>
  amendSourceRecord.value ? amendSourceRecord.value.version + 1 : 1
);

// ─── SaveStateBadge Contract (Not Saved on Create, Guarded Hydration on Edit) ─
const isSaved = ref(false);
const isDraft = ref(false);
const isHydrating = ref(false);

const form = reactive({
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

const errors = reactive<Record<string, string>>({});

function stripRichHtml(raw: string): string {
  return (raw || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

// ─── Filtered Options ────────────────────────────────────────────────────────

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({
    value: String(e.id),
    label: `${e.name} (${e.code})`
  }))
);

const scorecardOptions = computed(() => {
  const entId = Number(form.entity_id);
  return scorecardsStore.value
    .filter((s) => s.state === 'active' && (!entId || s.entity_id === entId))
    .map((s) => ({
      value: String(s.id),
      label: `${s.code} — ${s.name}`
    }));
});

const periodOptions = computed(() => {
  const entId = Number(form.entity_id);
  return performancePeriodsStore.value
    .filter((p) => p.state === 'active' && (!entId || p.entity_id === entId))
    .map((p) => ({
      value: String(p.id),
      label: `${p.name} (${p.code})`
    }));
});

const employeeOptions = computed(() => {
  const entId = Number(form.entity_id);
  return pmsEmployeesCatalog
    .filter((e) => !entId || e.entity_id === entId)
    .map(employeeOption);
});

const committeeOptions = computed(() => {
  const entId = Number(form.entity_id);
  return pmsCommitteesCatalog
    .filter((c) => !entId || c.entity_id === entId)
    .map((c) => ({
      value: String(c.id),
      label: `${c.name} (${c.code})`
    }));
});

const formTemplateOptions = computed(() => {
  const period = getPeriodRefById(Number(form.performance_period_id));
  const fwId = period?.performance_framework_id;
  // Some forms, such as Form 10, are the plan and its agreement on one sheet
  return getUsableFormTemplates(['agreement', 'plan'], fwId, Number(form.performance_form_template_id) || null)
    .map((t) => ({
      value: String(t.id),
      label: `${t.name} (${t.code})`
    }));
});

// Auto-derive defaults when Scorecard is selected by the user
function applyScorecardDefaults(scIdStr: string) {
  const sc = scorecardsStore.value.find((s) => String(s.id) === scIdStr);
  if (!sc) return;
  form.entity_id = String(sc.entity_id);
  form.performance_period_id = String(sc.performance_period_id);
  if (sc.employee_id) {
    form.subject_employee_id = String(sc.employee_id);
  } else if (sc.supervisor_employee_id && !form.subject_employee_id) {
    form.subject_employee_id = String(sc.supervisor_employee_id);
  }
  if (sc.supervisor_employee_id) {
    form.supervisor_employee_id = String(sc.supervisor_employee_id);
  }
  if (sc.committee_id) {
    form.committee_id = String(sc.committee_id);
  }
  if (sc.performance_form_template_id) {
    form.performance_form_template_id = String(sc.performance_form_template_id);
  }
  const period = getPeriodRefById(sc.performance_period_id);
  if (period?.agreement_due_date && !form.due_date) {
    form.due_date = period.agreement_due_date;
  }
}

watch(
  () => form.scorecard_id,
  (val) => {
    if (isHydrating.value || !val) return;
    applyScorecardDefaults(val);
  }
);

watch(
  () => form.performance_period_id,
  (val) => {
    if (isHydrating.value || !val) return;
    const period = getPeriodRefById(Number(val));
    if (period?.agreement_due_date && !form.due_date) {
      form.due_date = period.agreement_due_date;
    }
  }
);

watch(
  form,
  () => {
    if (isHydrating.value) return;
    isSaved.value = false;
  },
  { deep: true }
);

function hydrateForm() {
  isHydrating.value = true;
  Object.keys(errors).forEach((k) => delete errors[k]);

  if (existingRecord.value) {
    const r = existingRecord.value;
    form.entity_id = String(r.entity_id);
    form.scorecard_id = String(r.scorecard_id);
    form.performance_period_id = String(r.performance_period_id);
    form.subject_employee_id = String(r.subject_employee_id);
    form.supervisor_employee_id = String(r.supervisor_employee_id);
    form.committee_id = r.committee_id ? String(r.committee_id) : '';
    form.due_date = r.due_date;
    form.performance_form_template_id = r.performance_form_template_id
      ? String(r.performance_form_template_id)
      : '';
    form.implementation_approach = r.implementation_approach || '';
    form.support_commitments = r.support_commitments || '';
    isDraft.value = r.agreement_state === 'draft';
    isSaved.value = true;
    captureBaseline();
  } else if (amendSourceRecord.value) {
    const src = amendSourceRecord.value;
    form.entity_id = String(src.entity_id);
    form.scorecard_id = String(src.scorecard_id);
    form.performance_period_id = String(src.performance_period_id);
    form.subject_employee_id = String(src.subject_employee_id);
    form.supervisor_employee_id = String(src.supervisor_employee_id);
    form.committee_id = src.committee_id ? String(src.committee_id) : '';
    form.due_date = src.due_date;
    form.performance_form_template_id = src.performance_form_template_id
      ? String(src.performance_form_template_id)
      : '';
    form.implementation_approach = src.implementation_approach || '';
    form.support_commitments = src.support_commitments || '';
    isDraft.value = false;
    isSaved.value = false;
  } else {
    form.entity_id = (route.query.entity_id as string) || '';
    form.scorecard_id = prefillScorecardId.value ? String(prefillScorecardId.value) : '';
    form.performance_period_id = (route.query.performance_period_id as string) || '';
    form.subject_employee_id = (route.query.subject_employee_id as string) || '';
    form.supervisor_employee_id = (route.query.supervisor_employee_id as string) || '';
    form.committee_id = (route.query.committee_id as string) || '';
    form.due_date = (route.query.due_date as string) || '';
    form.performance_form_template_id = '';
    form.implementation_approach = (route.query.implementation_approach as string) || '';
    form.support_commitments = (route.query.support_commitments as string) || '';

    if (prefillScorecardId.value) {
      applyScorecardDefaults(String(prefillScorecardId.value));
    }
    isDraft.value = false;
    isSaved.value = false;
  }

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
    Object.assign(form, snap.form);
  },
  onAfterUndo: () => {
    Object.keys(errors).forEach((k) => delete errors[k]);
  }
});

onMounted(() => {
  hydrateForm();
});

watch([editId, amendId], () => {
  hydrateForm();
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  if (isEditMode.value && existingRecord.value) {
    return [
      { label: 'Performance Agreements', to: '/pms/agreements' },
      { label: existingRecord.value.code, to: `/pms/agreements/${existingRecord.value.id}` },
      { label: 'Edit' }
    ];
  }
  if (isAmendMode.value && amendSourceRecord.value) {
    return [
      { label: 'Performance Agreements', to: '/pms/agreements' },
      { label: amendSourceRecord.value.code, to: `/pms/agreements/${amendSourceRecord.value.id}` },
      { label: `Create Offer (v${nextVersion.value})` }
    ];
  }
  return [
    { label: 'Performance Agreements', to: '/pms/agreements' },
    { label: 'Create Agreement' }
  ];
});

function clearForm() {
  clearProblems();
  Object.keys(errors).forEach((k) => delete errors[k]);
  form.entity_id = '';
  form.scorecard_id = '';
  form.performance_period_id = '';
  form.subject_employee_id = '';
  form.supervisor_employee_id = '';
  form.committee_id = '';
  form.due_date = '';
  form.performance_form_template_id = '';
  form.implementation_approach = '';
  form.support_commitments = '';
  isDraft.value = false;
  isSaved.value = false;
  toast.info('Form cleared.');
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(asDraft: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.entity_id) errors.entity_id = 'Select an entity.';
  if (!form.scorecard_id) errors.scorecard_id = 'Select a scorecard.';
  if (!form.performance_period_id) errors.performance_period_id = 'Select a performance period.';
  if (!form.subject_employee_id) errors.subject_employee_id = 'Select the committing subject.';
  if (!asDraft) {
    if (!form.supervisor_employee_id) {
      errors.supervisor_employee_id = 'Select the supervisor or committee chair.';
    }
    if (!form.due_date) {
      errors.due_date = 'Select the agreement due date.';
    }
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
} = useProblemChecklist((asDraft) => fieldProblems(collectErrors(asDraft)));

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  form,
  () => {
    const left: Record<string, string> = collectErrors(problemsAsDraft.value);
    Object.keys(errors).forEach((key) => {
      if (!left[key]) delete errors[key];
    });
  },
  { deep: true }
);

function validate(asDraft: boolean): boolean {
  Object.keys(errors).forEach((k) => delete errors[k]);
  Object.assign(errors, collectErrors(asDraft));
  return checkProblems(asDraft);
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function persistAgreement(asDraft: boolean) {
  if (!validate(asDraft)) return;

  const stamp = todayIso();
  const targetState = asDraft ? 'draft' : 'awaiting_subject';
  const supName =
    getEmployeeRefById(Number(form.supervisor_employee_id))?.name || 'Plan Coordinator';

  if (isEditMode.value && existingRecord.value) {
    const rec = existingRecord.value;
    rec.entity_id = Number(form.entity_id);
    rec.scorecard_id = Number(form.scorecard_id);
    rec.performance_period_id = Number(form.performance_period_id);
    rec.subject_employee_id = Number(form.subject_employee_id);
    rec.supervisor_employee_id = Number(form.supervisor_employee_id) || rec.supervisor_employee_id;
    rec.committee_id = form.committee_id ? Number(form.committee_id) : null;
    rec.due_date = form.due_date || stamp;
    rec.performance_form_template_id = form.performance_form_template_id
      ? Number(form.performance_form_template_id)
      : null;
    rec.implementation_approach = stripRichHtml(form.implementation_approach)
      ? form.implementation_approach
      : null;
    rec.support_commitments = stripRichHtml(form.support_commitments)
      ? form.support_commitments
      : null;
    rec.agreement_state = targetState;
    rec.logs.unshift({
      id: Date.now(),
      category: 'lifecycle',
      actor: supName,
      action: asDraft
        ? `saved draft updates on ${rec.code}.`
        : `issued ${rec.code} for subject commitment signature.`,
      changed_at: stamp
    });

    isHydrating.value = true;
    isDraft.value = asDraft;
    isSaved.value = true;
    nextTick(() => {
      isHydrating.value = false;
    });

    toast.success(
      asDraft ? `${rec.code} draft saved.` : `${rec.code} issued for signature.`
    );
    router.push('/pms/agreements');
    return;
  }

  const periodId = Number(form.performance_period_id);
  const newCode = generateAgreementCode(periodId);
  const newId =
    performanceAgreementsStore.value.reduce((max, a) => Math.max(max, a.id), 0) + 1;

  if (isAmendMode.value && amendSourceRecord.value) {
    if (amendSourceRecord.value.agreement_state === 'signed') {
      amendSourceRecord.value.agreement_state = 'amended';
    }
  }

  const created: PerformanceAgreementRecord = {
    id: newId,
    code: newCode,
    entity_id: Number(form.entity_id),
    scorecard_id: Number(form.scorecard_id),
    performance_period_id: periodId,
    subject_employee_id: Number(form.subject_employee_id),
    supervisor_employee_id: Number(form.supervisor_employee_id) || Number(form.subject_employee_id),
    committee_id: form.committee_id ? Number(form.committee_id) : null,
    agreement_state: targetState,
    due_date: form.due_date || stamp,
    subject_signed_at: null,
    declined_at: null,
    decline_reason: null,
    supervisor_signed_at: null,
    implementation_approach: stripRichHtml(form.implementation_approach)
      ? form.implementation_approach
      : null,
    support_commitments: stripRichHtml(form.support_commitments)
      ? form.support_commitments
      : null,
    version: nextVersion.value,
    performance_form_template_id: form.performance_form_template_id
      ? Number(form.performance_form_template_id)
      : null,
    amended_from_id: amendSourceRecord.value ? amendSourceRecord.value.id : null,
    signed_attachment_name: null,
    state: 'active',
    logs: [
      {
        id: Date.now(),
        category: amendSourceRecord.value ? 'amendment' : 'lifecycle',
        actor: supName,
        action: amendSourceRecord.value
          ? `created replacement agreement ${newCode} (v${nextVersion.value}) superseding ${amendSourceRecord.value.code}.`
          : asDraft
          ? `saved agreement draft ${newCode}.`
          : `issued performance agreement ${newCode} for subject signature.`,
        changed_at: stamp
      }
    ]
  };

  performanceAgreementsStore.value.unshift(created);

  isHydrating.value = true;
  isDraft.value = asDraft;
  isSaved.value = true;
  nextTick(() => {
    isHydrating.value = false;
  });

  toast.success(
    asDraft
      ? `${newCode} saved as draft.`
      : `${newCode} issued for subject signature.`
  );
  router.push('/pms/agreements');
}

const moreActionItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    onClick: () => persistAgreement(true)
  }
]);
</script>

<template>
  <div class="create-page">
    <!-- Transparent Top Breadcrumb Bar with Sealed SaveStateBadge -->
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraft" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <BaseDropdownMenu :items="moreActionItems" align="right" minWidth="184px">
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
          @clear="clearForm"
          @undo="undoChanges"
        />

        <AppButton variant="primary" size="md" @click="persistAgreement(false)">
          Submit
        </AppButton>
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

    <!-- CARD 1: Titleless 3-Column Master Form Card -->
    <section class="form-card">
      <BaseAlert
        v-if="isAmendMode && amendSourceRecord"
        type="subtle"
        status="info"
        :title="`Supersedes ${amendSourceRecord.code} (v${amendSourceRecord.version})`"
        :description="
          amendSourceRecord.agreement_state === 'declined'
            ? `Issuing a revised offer after decline reason: ${amendSourceRecord.decline_reason || 'Subject requested revisions.'}`
            : 'Issuing an amended performance agreement following a scorecard target revision.'
        "
      >
        <template #title-badge>
          <BaseBadge color="blue" size="sm">Version v{{ nextVersion }}</BaseBadge>
        </template>
      </BaseAlert>

      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.entity_id"
          label="Entity"
          placeholder="Select Entity"
          :options="entityOptions"
          :error="errors.entity_id"
          data-problem="entity_id"
          required
          :teleport="true"
        />

        <FormSelect
          v-model="form.scorecard_id"
          label="Scorecard"
          placeholder="Select Scorecard"
          :options="scorecardOptions"
          :error="errors.scorecard_id"
          data-problem="scorecard_id"
          required
          :teleport="true"
        />

        <FormSelect
          v-model="form.performance_period_id"
          label="Period"
          placeholder="Select Period"
          :options="periodOptions"
          :error="errors.performance_period_id"
          data-problem="performance_period_id"
          required
          :teleport="true"
        />

        <FormSelect
          v-model="form.subject_employee_id"
          label="Subject"
          placeholder="Select Employee"
          :options="employeeOptions"
          :error="errors.subject_employee_id"
          data-problem="subject_employee_id"
          required
          :teleport="true"
        />

        <FormSelect
          v-model="form.supervisor_employee_id"
          label="Supervisor"
          placeholder="Select Supervisor"
          :options="employeeOptions"
          :error="errors.supervisor_employee_id"
          data-problem="supervisor_employee_id"
          required
          :teleport="true"
        />

        <FormSelect
          v-model="form.committee_id"
          label="Committee"
          placeholder="Select Committee"
          :options="committeeOptions"
          :clearable="true"
          :teleport="true"
        />

        <FormInput
          v-model="form.due_date"
          type="date"
          label="Due Date"
          :error="errors.due_date"
          data-problem="due_date"
          required
        />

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

    <!-- COLLAPSED NARRATIVE 1: Implementation -->
    <BaseCollapsible
      title="Implementation"
      :default-open="false"
      radius="lg"
    >
      <FormRichText
        v-model="form.implementation_approach"
        placeholder=""
        :max-length="5000"
      />
    </BaseCollapsible>

    <!-- COLLAPSED NARRATIVE 2: Support -->
    <BaseCollapsible
      title="Support"
      :default-open="false"
      radius="lg"
    >
      <FormRichText
        v-model="form.support_commitments"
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
