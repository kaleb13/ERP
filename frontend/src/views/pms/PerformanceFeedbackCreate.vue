<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useToast } from '../../composables/useToast';
import { pmsEntitiesCatalog, performancePeriodsStore } from './performancePeriodData';
import {
  employeeOption,
  scorecardObjectivesStore,
  pmsOrgUnitsCatalog,
  pmsTeamsCatalog,
  pmsEmployeesCatalog,
  getEmployeeRefById,
  getOrgUnitRefById
} from './scorecardData';
import {
  performanceFeedbackStore,
  performanceFeedbackRecipientsStore,
  feedbackTypeOptions,
  feedbackAudienceOptions,
  expandAudienceEmployeeIds,
  nextFeedbackId,
  nextFeedbackRecipientId,
  type FeedbackAudienceType,
  type FeedbackType
} from './performanceFeedbackData';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const router = useRouter();
const { toast } = useToast();

const isSaved = ref(false);
const isDraft = ref(false);

const form = reactive({
  subject: '',
  entity_id: '',
  performance_period_id: '',
  from_employee_id: '',
  audience: '' as FeedbackAudienceType | '',
  to_employee_id: '',
  to_performance_team_id: '',
  to_organization_unit_id: '',
  feedback_type: '' as FeedbackType | '',
  scorecard_objective_id: '',
  occurred_at: '',
  is_private: false,
  message: ''
});

const fieldErrors = reactive<Record<string, string>>({});

function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

watch(
  form,
  () => {
    if (!isSaved.value) {
      const hasAny =
        Boolean(form.subject.trim()) ||
        Boolean(form.entity_id) ||
        Boolean(form.performance_period_id) ||
        Boolean(form.from_employee_id) ||
        Boolean(form.audience) ||
        Boolean(form.feedback_type) ||
        Boolean(form.occurred_at) ||
        Boolean(stripHtml(form.message));
      isDraft.value = hasAny;
    }
  },
  { deep: true }
);

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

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

const teamOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? pmsTeamsCatalog.filter((t) => t.entity_id === entId)
    : pmsTeamsCatalog;
  return list.map((t) => ({ value: String(t.id), label: t.name }));
});

const unitOptions = computed(() => {
  const entId = Number(form.entity_id);
  const list = entId
    ? pmsOrgUnitsCatalog.filter((u) => u.entity_id === entId)
    : pmsOrgUnitsCatalog;
  return list.map((u) => ({ value: String(u.id), label: u.name }));
});

const objectiveOptions = computed(() =>
  scorecardObjectivesStore.value.map((o) => ({ value: String(o.id), label: o.name }))
);

function onEntityChanged() {
  clearFieldError('entity_id');
  form.performance_period_id = '';
  form.from_employee_id = '';
  form.to_employee_id = '';
  form.to_performance_team_id = '';
  form.to_organization_unit_id = '';
}

function onAudienceChanged() {
  clearFieldError('audience');
  clearFieldError('to_employee_id');
  clearFieldError('to_performance_team_id');
  clearFieldError('to_organization_unit_id');
  form.to_employee_id = '';
  form.to_performance_team_id = '';
  form.to_organization_unit_id = '';
}

const previewRecipientIds = computed(() =>
  expandAudienceEmployeeIds({
    entity_id: form.entity_id ? Number(form.entity_id) : null,
    audience: form.audience,
    to_employee_id: form.to_employee_id ? Number(form.to_employee_id) : null,
    to_performance_team_id: form.to_performance_team_id ? Number(form.to_performance_team_id) : null,
    to_organization_unit_id: form.to_organization_unit_id ? Number(form.to_organization_unit_id) : null,
    from_employee_id: form.from_employee_id ? Number(form.from_employee_id) : null
  })
);

const previewRecipients = computed(() =>
  previewRecipientIds.value
    .map((id) => getEmployeeRefById(id))
    .filter((emp): emp is NonNullable<typeof emp> => Boolean(emp))
);

function clearForm() {
  clearProblems();
  form.subject = '';
  form.entity_id = '';
  form.performance_period_id = '';
  form.from_employee_id = '';
  form.audience = '';
  form.to_employee_id = '';
  form.to_performance_team_id = '';
  form.to_organization_unit_id = '';
  form.feedback_type = '';
  form.scorecard_objective_id = '';
  form.occurred_at = '';
  form.is_private = false;
  form.message = '';
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isSaved.value = false;
  isDraft.value = false;
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.entity_id) errors.entity_id = 'Entity is required.';
  if (!form.performance_period_id) errors.performance_period_id = 'Period is required.';
  if (!form.from_employee_id) errors.from_employee_id = 'Sender is required.';
  if (!form.audience) errors.audience = 'Audience is required.';
  if (form.audience === 'employee' && !form.to_employee_id) {
    errors.to_employee_id = 'Recipient is required.';
  }
  if (form.audience === 'performance_team' && !form.to_performance_team_id) {
    errors.to_performance_team_id = 'Team is required.';
  }
  if (form.audience === 'organization_unit' && !form.to_organization_unit_id) {
    errors.to_organization_unit_id = 'Unit is required.';
  }
  if (!form.feedback_type) errors.feedback_type = 'Type is required.';
  if (!form.occurred_at) errors.occurred_at = 'Date is required.';
  if (!stripHtml(form.message)) errors.message = 'Message is required.';

  return errors;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => fieldProblems(collectErrors()));

function validate(): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors());
  return checkProblems();
}

function handleSubmit() {
  if (!validate()) return;

  const newId = nextFeedbackId();
  const audience = form.audience as FeedbackAudienceType;
  const entityId = Number(form.entity_id);

  performanceFeedbackStore.value.unshift({
    id: newId,
    entity_id: entityId,
    performance_period_id: Number(form.performance_period_id),
    audience,
    to_employee_id: audience === 'employee' ? Number(form.to_employee_id) : null,
    to_performance_team_id: audience === 'performance_team' ? Number(form.to_performance_team_id) : null,
    to_organization_unit_id: audience === 'organization_unit' ? Number(form.to_organization_unit_id) : null,
    subject: form.subject.trim() || null,
    from_employee_id: Number(form.from_employee_id),
    feedback_type: form.feedback_type as FeedbackType,
    scorecard_objective_id: form.scorecard_objective_id ? Number(form.scorecard_objective_id) : null,
    message: form.message,
    is_private: form.is_private,
    occurred_at: form.occurred_at,
    state: 'active'
  });

  let nextRecId = nextFeedbackRecipientId();
  for (const empId of previewRecipientIds.value) {
    performanceFeedbackRecipientsStore.value.push({
      id: nextRecId,
      entity_id: entityId,
      performance_feedback_id: newId,
      employee_id: empId,
      read_at: null,
      state: 'active'
    });
    nextRecId += 1;
  }

  isSaved.value = true;
  isDraft.value = false;
  toast.success('Performance feedback sent.');
  router.push('/pms/feedback');
}
</script>

<template>
  <div class="create-page">
    <div class="create-top-bar">
      <AppBreadcrumb
        :items="[
          { label: 'Performance Feedback', to: '/pms/feedback' },
          { label: 'Create Feedback' }
        ]"
        :noMargin="true"
      >
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraft" />
        </template>
      </AppBreadcrumb>

      <div class="top-actions">
        <AppButton variant="secondary-gray" size="md" @click="clearForm">
          Clear Form
        </AppButton>
        <AppButton variant="primary" size="md" @click="handleSubmit">
          Submit
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Submit"
      @select="goToProblem"
      @action="handleSubmit"
      @close="clearProblems"
    />

    <section class="form-card">
      <div class="form-grid-3">
        <FormEntitySelect
          v-model="form.entity_id"
          label="Entity"
          placeholder="Select Entity"
          :options="entityOptions"
          required
          :error="fieldErrors.entity_id"
          data-problem="entity_id"
          :teleport="true"
          @update:model-value="onEntityChanged"
        />

        <FormInput
          v-model="form.subject"
          label="Subject"
          placeholder=""
        />

        <FormSelect
          v-model="form.performance_period_id"
          label="Period"
          placeholder="Select Period"
          :options="periodOptions"
          required
          :error="fieldErrors.performance_period_id"
          data-problem="performance_period_id"
          :teleport="true"
          @update:model-value="clearFieldError('performance_period_id')"
        />

        <FormSelect
          v-model="form.from_employee_id"
          label="Sender"
          placeholder="Select Employee"
          :options="employeeOptions"
          required
          :error="fieldErrors.from_employee_id"
          data-problem="from_employee_id"
          :teleport="true"
          @update:model-value="clearFieldError('from_employee_id')"
        />

        <FormSelect
          v-model="form.audience"
          label="Audience"
          placeholder="Select Audience"
          :options="feedbackAudienceOptions"
          required
          :error="fieldErrors.audience"
          data-problem="audience"
          :teleport="true"
          @update:model-value="onAudienceChanged"
        />

        <FormSelect
          v-if="form.audience === 'employee'"
          v-model="form.to_employee_id"
          label="Recipient"
          placeholder="Select Employee"
          :options="employeeOptions"
          required
          :error="fieldErrors.to_employee_id"
          data-problem="to_employee_id"
          :teleport="true"
          @update:model-value="clearFieldError('to_employee_id')"
        />

        <FormSelect
          v-else-if="form.audience === 'performance_team'"
          v-model="form.to_performance_team_id"
          label="Team"
          placeholder="Select Team"
          :options="teamOptions"
          required
          :error="fieldErrors.to_performance_team_id"
          data-problem="to_performance_team_id"
          :teleport="true"
          @update:model-value="clearFieldError('to_performance_team_id')"
        />

        <FormSelect
          v-else-if="form.audience === 'organization_unit'"
          v-model="form.to_organization_unit_id"
          label="Unit"
          placeholder="Select Unit"
          :options="unitOptions"
          required
          :error="fieldErrors.to_organization_unit_id"
          data-problem="to_organization_unit_id"
          :teleport="true"
          @update:model-value="clearFieldError('to_organization_unit_id')"
        />

        <FormSelect
          v-model="form.feedback_type"
          label="Type"
          placeholder="Select Type"
          :options="feedbackTypeOptions"
          required
          :error="fieldErrors.feedback_type"
          data-problem="feedback_type"
          :teleport="true"
          @update:model-value="clearFieldError('feedback_type')"
        />

        <FormSelect
          v-model="form.scorecard_objective_id"
          label="Objective"
          placeholder="Select Objective"
          :options="objectiveOptions"
          :clearable="true"
          :teleport="true"
        />

        <FormInput
          v-model="form.occurred_at"
          type="date"
          label="Date"
          required
          :error="fieldErrors.occurred_at"
          data-problem="occurred_at"
          @update:model-value="clearFieldError('occurred_at')"
        />
      </div>

      <div class="checkbox-row">
        <FormCheckbox
          v-model="form.is_private"
          label="Private Feedback"
          description="Restrict visibility to the sender, named recipients, and HR administrators."
        />
      </div>
    </section>

    <section class="form-card">
      <FormRichText
        v-model="form.message"
        label="Message"
        required
        :error="fieldErrors.message"
        data-problem="message"
        placeholder=""
        :max-length="5000"
        @update:model-value="clearFieldError('message')"
      />
    </section>

    <BaseCollapsible title="Recipients" :default-open="false" radius="lg" flush>
      <template v-if="previewRecipients.length > 0" #header-right>
        <span class="collapsible-count tabular-nums">
          {{ previewRecipients.length }} {{ previewRecipients.length === 1 ? 'recipient' : 'recipients' }}
        </span>
      </template>

      <div class="table-scroll-x">
        <table class="erp-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Organization Unit</th>
              <th>Initial Receipt</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="previewRecipients.length === 0">
              <td colspan="3" class="empty-cell">
                Select an audience and target to preview expanded recipients.
              </td>
            </tr>
            <tr v-for="emp in previewRecipients" :key="emp.id">
              <td>{{ emp.name }}</td>
              <td>{{ getOrgUnitRefById(emp.organization_unit_id)?.name ?? '—' }}</td>
              <td>
                <BaseBadge color="warning" size="sm" rounded="pill">Unread</BaseBadge>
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
}

.create-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.form-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 960px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}

.checkbox-row {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.collapsible-count {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-family: var(--qmt-font-family-sans);
}

.erp-table th {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-primary, #fafafa);
  letter-spacing: 0;
}

.erp-table td {
  padding: 14px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  letter-spacing: 0;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.empty-cell {
  text-align: left;
  padding: 24px 16px;
  color: var(--alias-color-text-tertiary, #737373) !important;
  font-size: var(--qmt-font-size-sm, 13px);
}
</style>
