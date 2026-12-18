<!--
  Reusable Bottom Drawer: Create Supplier Improvement Action
  ==========================================================
  Used when raising an Improvement Action from a secondary context page
  (e.g. SupplierScorecardDetail, SupplierDetail Performance tab) so users
  stay on their primary dossier while inheriting pre-filled supplier/scorecard data.
  Includes top-right "Open Full Form" linking to /procurement/improvement-actions/create.
-->
<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Plus } from 'lucide-vue-next';
import AppButton from '../../components/AppButton.vue';
import BaseAvatar from '../../components/BaseAvatar.vue';
import BaseBadge from '../../components/BaseBadge.vue';
import BaseCollapsible from '../../components/BaseCollapsible.vue';
import BaseDrawer from '../../components/BaseDrawer.vue';
import FormInput from '../../components/FormInput.vue';
import FormSelect from '../../components/FormSelect.vue';
import FormTextarea from '../../components/FormTextarea.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import {
  supplierScorecardsStore,
  supplierImprovementActionsStore,
  performanceActivityLogsStore,
  improvementActionTypeOptions,
  performanceEmployeeOptions,
  performanceClaimOptions,
  type ImprovementActionType,
  type SupplierImprovementActionRecord,
  getPerformanceSupplierLabel,
  generateImprovementCode
} from './supplierPerformanceData';

interface Props {
  show: boolean;
  supplierId: string;
  supplierName?: string;
  supplierAvatar?: string;
  entityId?: string;
  scorecardId?: number | null;
  scorecardNumber?: string;
  scorecardScore?: number | null;
  defaultType?: ImprovementActionType;
  defaultFinding?: string;
  isMandatory?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  supplierName: '',
  supplierAvatar: '',
  entityId: 'ENT-SA',
  scorecardId: null,
  scorecardNumber: '',
  scorecardScore: null,
  defaultType: 'corrective',
  defaultFinding: '',
  isMandatory: false
});

const emit = defineEmits<{
  close: [];
  created: [record: SupplierImprovementActionRecord];
}>();

const router = useRouter();
const { toast } = useToast();

const todayIso = () => new Date().toISOString().split('T')[0];
const plusDaysIso = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

const displaySupplierName = computed(
  () => props.supplierName || getPerformanceSupplierLabel(props.supplierId)
);

const isScorecardLocked = computed(() => props.scorecardId !== null && props.scorecardId !== undefined);

const supplierScorecardOptions = computed(() => {
  const matching = supplierScorecardsStore.value.filter(
    (sc) => sc.supplier_id === props.supplierId
  );
  const pool = matching.length > 0 ? matching : supplierScorecardsStore.value;
  return [
    { value: '', label: 'None (Standalone Action)' },
    ...pool.map((s) => ({
      value: String(s.id),
      label: `${s.scorecard_number} (${s.overall_score.toFixed(1)} / 100)`
    }))
  ];
});

const form = ref({
  title: '',
  action_type_lookup_value_id: 'corrective' as ImprovementActionType,
  owner_employee_id: 'EMP-88',
  target_date: plusDaysIso(30),
  supplier_scorecard_id: '',
  supplier_claim_id: '',
  finding: '',
  required_action: ''
});

const errors = ref<Record<string, string>>({});

watch(
  () => props.show,
  (open) => {
    if (!open) return;
    errors.value = {};
    form.value = {
      title: '',
      action_type_lookup_value_id: props.defaultType || 'corrective',
      owner_employee_id: 'EMP-88',
      target_date: plusDaysIso(30),
      supplier_scorecard_id: props.scorecardId ? String(props.scorecardId) : '',
      supplier_claim_id: '',
      finding: props.defaultFinding || '',
      required_action: ''
    };
  }
);

const handleOpenFullForm = () => {
  emit('close');
  router.push({
    path: '/procurement/improvement-actions/create',
    query: {
      supplierId: props.supplierId,
      ...(form.value.supplier_scorecard_id
        ? { scorecardId: form.value.supplier_scorecard_id }
        : {})
    }
  });
};

const handleSubmit = () => {
  const e: Record<string, string> = {};
  if (!form.value.title.trim()) e.title = 'Action title is required.';
  if (!form.value.owner_employee_id) e.owner_employee_id = 'Follow-up owner is required.';
  if (!form.value.target_date) e.target_date = 'Target due date is required.';
  if (!form.value.finding.trim()) e.finding = 'Document the performance or compliance finding.';
  if (!form.value.required_action.trim()) {
    e.required_action = 'Specify the required supplier remediation steps.';
  }
  errors.value = e;
  if (Object.keys(e).length > 0) return;

  const newId = Math.max(0, ...supplierImprovementActionsStore.value.map((a) => a.id)) + 1;
  const code = generateImprovementCode();
  const linkedScorecardId = form.value.supplier_scorecard_id
    ? Number(form.value.supplier_scorecard_id)
    : null;

  const payload: SupplierImprovementActionRecord = {
    id: newId,
    uuid: `sia-${newId}`,
    code,
    title: form.value.title.trim(),
    finding: form.value.finding.trim(),
    required_action: form.value.required_action.trim(),
    target_date: form.value.target_date,
    completed_at: null,
    verification_note: '',
    verified_at: null,
    effectiveness_note: '',
    effectiveness_verified_at: null,
    action_type_lookup_value_id: form.value.action_type_lookup_value_id,
    supplier_scorecard_id: linkedScorecardId,
    supplier_claim_id: form.value.supplier_claim_id || null,
    entity_id: props.entityId || 'ENT-SA',
    supplier_id: props.supplierId,
    owner_employee_id: form.value.owner_employee_id,
    improvement_action_status_lookup_value_id: 'open',
    state: 'active'
  };

  supplierImprovementActionsStore.value.unshift(payload);

  const stamp = formatDisplayDate(todayIso());
  performanceActivityLogsStore.value.unshift({
    id: Date.now(),
    entityType: 'action',
    entityId: newId,
    actor: 'Hanna Girma',
    action: `opened Improvement Action ${code} (${payload.title}).`,
    timestamp: stamp
  });

  if (linkedScorecardId) {
    performanceActivityLogsStore.value.unshift({
      id: Date.now() + 1,
      entityType: 'scorecard',
      entityId: linkedScorecardId,
      actor: 'Hanna Girma',
      action: `raised Improvement Action ${code} (${payload.title}).`,
      timestamp: stamp,
      linkLabel: `Open ${code}`,
      linkTo: `/procurement/improvement-actions/${newId}`
    });
  }

  toast.success(`Improvement Action ${code} created.`);
  emit('created', payload);
  emit('close');
};
</script>

<template>
  <BaseDrawer
    :show="show"
    position="bottom"
    height="92vh"
    max-height="92vh"
    title="Create Improvement Action"
    :subtitle="
      scorecardNumber
        ? `Linked to ${scorecardNumber} · ${displaySupplierName}`
        : `Assigned to ${displaySupplierName}`
    "
    :show-full-form="true"
    full-form-label="Open Full Form"
    close-label="Close improvement action drawer"
    :body-padding="false"
    @close="emit('close')"
    @open-full-form="handleOpenFullForm"
  >
    <template v-if="isMandatory" #badge>
      <BaseBadge color="warning" size="sm">Mandatory</BaseBadge>
    </template>

    <div class="sia-drawer-scroll">
      <div class="sia-drawer-stack">
        <!-- Neutral Pre-Filled Context Summary Card -->
        <div class="sia-summary-card">
          <div class="sia-summary-id">
            <BaseAvatar
              :src="supplierAvatar"
              :name="displaySupplierName"
              size="sm"
              status="company"
              bordered
              :placeholder="!supplierAvatar"
            />
            <div class="sia-summary-text">
              <div class="sia-summary-title">{{ displaySupplierName }}</div>
              <div class="sia-summary-sub">
                {{ supplierId }}
                <template v-if="scorecardNumber"> · {{ scorecardNumber }}</template>
              </div>
            </div>
          </div>

          <div v-if="scorecardScore !== null && scorecardScore !== undefined" class="sia-summary-metric">
            <span class="sia-metric-label">Scorecard Result</span>
            <span class="sia-metric-value">{{ scorecardScore.toFixed(1) }} / 100</span>
          </div>
        </div>

        <!-- Core Fields -->
        <FormInput
          v-model="form.title"
          label="Action Title"
          placeholder="e.g. Cold-chain temperature log compliance"
          required
          :error="errors.title"
          @update:model-value="errors.title = ''"
        />

        <div class="sia-form-grid">
          <FormSelect
            v-model="form.action_type_lookup_value_id"
            label="Action Type"
            :options="improvementActionTypeOptions"
            required
          />
          <FormInput
            v-model="form.target_date"
            type="date"
            label="Target Due Date"
            required
            :error="errors.target_date"
            @update:model-value="errors.target_date = ''"
          />
          <FormSelect
            v-model="form.owner_employee_id"
            label="Follow-Up Owner"
            :options="performanceEmployeeOptions"
            required
            :error="errors.owner_employee_id"
            @update:model-value="errors.owner_employee_id = ''"
          />
          <FormSelect
            v-if="!isScorecardLocked"
            v-model="form.supplier_scorecard_id"
            label="Linked Scorecard"
            :options="supplierScorecardOptions"
            placeholder="Select Scorecard"
          />
        </div>

        <FormTextarea
          v-model="form.finding"
          label="Finding"
          placeholder="Describe the missed KPI target, recurring variance, or non-conformance..."
          :rows="3"
          required
          :error="errors.finding"
          @update:model-value="errors.finding = ''"
        />

        <FormTextarea
          v-model="form.required_action"
          label="Required Supplier Remediation"
          placeholder="Specify concrete corrective steps and evidence required to close this action..."
          :rows="3"
          required
          :error="errors.required_action"
          @update:model-value="errors.required_action = ''"
        />

        <BaseCollapsible
          title="Linked Supplier Claim (Optional)"
          :default-open="false"
          surface="subtle"
          radius="md"
        >
          <FormSelect
            v-model="form.supplier_claim_id"
            label="Supplier Claim Reference"
            :options="performanceClaimOptions"
            placeholder="Select Claim"
          />
        </BaseCollapsible>
      </div>
    </div>

    <template #footer>
      <AppButton variant="secondary-gray" size="sm" @click="emit('close')">
        Cancel
      </AppButton>
      <AppButton variant="primary" size="sm" @click="handleSubmit">
        <template #icon-left><Plus :size="14" /></template>
        Create Improvement Action
      </AppButton>
    </template>
  </BaseDrawer>
</template>

<style scoped>
.sia-drawer-scroll {
  height: 100%;
  overflow-y: auto;
  padding: 24px;
}

.sia-drawer-stack {
  max-width: 720px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.sia-summary-card {
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.sia-summary-id {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.sia-summary-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.sia-summary-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.sia-summary-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.sia-summary-metric {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.sia-metric-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.sia-metric-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-variant-numeric: tabular-nums;
}

.sia-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
}

@media (max-width: 640px) {
  .sia-form-grid {
    grid-template-columns: 1fr;
  }

  .sia-summary-metric {
    align-items: flex-start;
  }
}
</style>
