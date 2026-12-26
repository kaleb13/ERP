<!--
  HALETA ERP — SUPPLIER RATING BAND SET EDITOR (Atomic 0–100 Coverage Set)
  Schema: SupplierRatingBand [DIST][INH] (procurement-v4.sql #11 L3271–L3294).
  Enforces:
    - UNIQUE (entity_id, grade_lookup_value_id, effective_from)
    - CHECK (app-level): bands in force do not overlap and cover 0..100
-->
<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import { entityOptions } from './purchaseRequisitionData';
import {
  ratingBandsStore,
  scorecardGradeOptions,
  type ScorecardGradeKey,
  getScorecardGradeLabel
} from './supplierPerformanceData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const todayIso = () => new Date().toISOString().split('T')[0];

const isEditMode = computed(() => route.name === 'supplierRatingBandSetEdit');
const origEntityId = computed(() => (route.query.entity_id ? String(route.query.entity_id) : 'ENT-SE'));
const origEffectiveFrom = computed(() => (route.query.effective_from ? String(route.query.effective_from) : ''));

interface BandRowDraft {
  id: number;
  existingId: number | null;
  grade_lookup_value_id: ScorecardGradeKey | '';
  minimum_score: number;
  maximum_score: number;
  requires_improvement_action: boolean;
  consequence: string;
}

const matchingExistingRows = computed(() => {
  if (!isEditMode.value) return [];
  return ratingBandsStore.value
    .filter(
      (b) =>
        b.entity_id === origEntityId.value &&
        (!origEffectiveFrom.value || b.effective_from === origEffectiveFrom.value)
    )
    .slice()
    .sort((a, b) => b.minimum_score - a.minimum_score);
});

const scopeForm = ref({
  entity_id: isEditMode.value ? origEntityId.value : 'ENT-SE',
  effective_from:
    isEditMode.value && matchingExistingRows.value.length > 0
      ? matchingExistingRows.value[0].effective_from
      : todayIso(),
  effective_to:
    isEditMode.value && matchingExistingRows.value.length > 0
      ? matchingExistingRows.value[0].effective_to ?? ''
      : ''
});

const buildInitialRows = (): BandRowDraft[] => {
  if (isEditMode.value && matchingExistingRows.value.length > 0) {
    return matchingExistingRows.value.map((b) => ({
      id: b.id,
      existingId: b.id,
      grade_lookup_value_id: b.grade_lookup_value_id,
      minimum_score: b.minimum_score,
      maximum_score: b.maximum_score,
      requires_improvement_action: b.requires_improvement_action,
      consequence: b.consequence
    }));
  }
  return [];
};

const bandRows = ref<BandRowDraft[]>(buildInitialRows());
const isSaved = ref(isEditMode.value);
const errors = ref<Record<string, string>>({});

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  captureState: () => ({
    scopeForm: scopeForm.value,
    bandRows: bandRows.value
  }),
  restoreState: (snap) => {
    scopeForm.value = snap.scopeForm;
    bandRows.value = snap.bandRows;
  },
  onAfterUndo: () => {
    errors.value = {};
  }
});
captureBaseline();

watch([scopeForm, bandRows], () => {
  isSaved.value = false;
}, { deep: true });

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Performance Setup', to: '/procurement/performance-setup?tab=bands' },
  { label: isEditMode.value ? 'Edit Rating Band Set' : 'Create Rating Band Set' }
]);

// Live 0..100 Coverage, Overlap & Duplicate-Grade Validator
const coverageCheck = computed<{ valid: boolean; status: 'success' | 'warning' | 'error'; badge: string; title: string; description: string }>(() => {
  const rows = bandRows.value;
  if (rows.length === 0) {
    return {
      valid: false,
      status: 'warning',
      badge: 'Incomplete',
      title: 'Rating Bands Required',
      description: 'Add rating bands covering the full 0 to 100 score spectrum with no gaps or overlaps.'
    };
  }

  const seenGrades = new Set<string>();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r.grade_lookup_value_id) {
      return {
        valid: false,
        status: 'warning',
        badge: 'Missing Grade',
        title: 'Select a Rating Grade for Every Band',
        description: `Row #${i + 1} does not have a rating grade selected.`
      };
    }
    if (seenGrades.has(r.grade_lookup_value_id)) {
      return {
        valid: false,
        status: 'error',
        badge: 'Duplicate Grade',
        title: 'Duplicate Rating Grade Detected',
        description: `${getScorecardGradeLabel(r.grade_lookup_value_id)} appears more than once in this set.`
      };
    }
    seenGrades.add(r.grade_lookup_value_id);

    const min = Number(r.minimum_score);
    const max = Number(r.maximum_score);
    if (Number.isNaN(min) || Number.isNaN(max) || min < 0 || max > 100 || max <= min) {
      return {
        valid: false,
        status: 'error',
        badge: 'Invalid Range',
        title: 'Invalid Score Range',
        description: `${getScorecardGradeLabel(r.grade_lookup_value_id)} must have 0 ≤ Minimum Score < Maximum Score ≤ 100.`
      };
    }
  }

  const sorted = rows
    .slice()
    .sort((a, b) => Number(a.minimum_score) - Number(b.minimum_score));

  if (Math.abs(Number(sorted[0].minimum_score) - 0) > 0.001) {
    return {
      valid: false,
      status: 'warning',
      badge: 'Gap at 0',
      title: 'Score Spectrum Must Start at 0',
      description: `Lowest band starts at ${sorted[0].minimum_score}. Adjust it to 0 so all low scores resolve cleanly.`
    };
  }

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    const prevMax = Number(prev.maximum_score);
    const currMin = Number(curr.minimum_score);
    if (prevMax >= currMin) {
      return {
        valid: false,
        status: 'error',
        badge: 'Overlap',
        title: 'Overlapping Score Bands',
        description: `${getScorecardGradeLabel(prev.grade_lookup_value_id as ScorecardGradeKey)} (max ${prevMax}) overlaps ${getScorecardGradeLabel(curr.grade_lookup_value_id as ScorecardGradeKey)} (min ${currMin}).`
      };
    }
    if (currMin - prevMax > 0.05) {
      return {
        valid: false,
        status: 'warning',
        badge: 'Score Gap',
        title: 'Gap Between Rating Bands',
        description: `Scores between ${prevMax} and ${currMin} are uncovered. Adjust adjacent bounds to touch cleanly (e.g. ${(currMin - 0.01).toFixed(2)} and ${currMin}).`
      };
    }
  }

  const last = sorted[sorted.length - 1];
  if (Math.abs(Number(last.maximum_score) - 100) > 0.001) {
    return {
      valid: false,
      status: 'warning',
      badge: 'Gap at 100',
      title: 'Score Spectrum Must Reach 100',
      description: `Highest band ends at ${last.maximum_score}. Adjust it to 100 so top scores resolve cleanly.`
    };
  }

  return {
    valid: true,
    status: 'success',
    badge: '0 – 100 Covered',
    title: 'Rating Bands Valid',
    description: `All ${rows.length} rating bands cover 0 to 100 continuously with zero gaps or overlaps.`
  };
});

const bandColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'grade_lookup_value_id',
    label: 'Rating Grade',
    type: 'select',
    options: scorecardGradeOptions,
    unique: true,
    placeholder: 'Select Grade',
    minWidth: '200px'
  },
  {
    key: 'minimum_score',
    label: 'Min Score',
    type: 'number',
    min: 0,
    max: 100,
    step: 0.01,
    minWidth: '120px'
  },
  {
    key: 'maximum_score',
    label: 'Max Score',
    type: 'number',
    min: 0,
    max: 100,
    step: 0.01,
    minWidth: '120px'
  },
  {
    key: 'requires_improvement_action',
    label: 'Requires Action',
    type: 'checkbox',
    minWidth: '150px'
  }
]);

const createNewRow = (): BandRowDraft => ({
  id: Date.now() + Math.floor(Math.random() * 10000),
  existingId: null,
  grade_lookup_value_id: '',
  minimum_score: 0,
  maximum_score: 0,
  requires_improvement_action: false,
  consequence: ''
});

const clearForm = () => {
  scopeForm.value = {
    entity_id: 'ENT-SE',
    effective_from: todayIso(),
    effective_to: ''
  };
  bandRows.value = [];
  errors.value = {};
  clearProblems();
  isSaved.value = false;
  toast.info('Form cleared.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = () => {
  const e: Record<string, string> = {};
  if (!scopeForm.value.entity_id) e.entity_id = 'Entity is required.';
  if (!scopeForm.value.effective_from) e.effective_from = 'Effective From date is required.';
  if (scopeForm.value.effective_to && scopeForm.value.effective_to < scopeForm.value.effective_from) {
    e.effective_to = 'Effective To cannot be earlier than Effective From.';
  }
  return e;
};

const collectProblems = (): ChecklistProblem[] => {
  const problems = fieldProblems(collectErrors());
  const seenGrades = new Set<string>();
  let hasBadBand = false;

  bandRows.value.forEach((row, idx) => {
    const found: { key: string; text: string }[] = [];
    const grade = row.grade_lookup_value_id;
    if (!grade) found.push({ key: 'grade_lookup_value_id', text: 'select a rating grade' });
    else if (seenGrades.has(grade)) {
      found.push({
        key: 'grade_lookup_value_id',
        text: `select a different rating grade, ${getScorecardGradeLabel(grade)} is already used`
      });
    }
    if (grade) seenGrades.add(grade);

    const min = Number(row.minimum_score);
    const max = Number(row.maximum_score);
    if (Number.isNaN(min) || Number.isNaN(max) || min < 0 || max > 100 || max <= min) {
      found.push({ key: 'minimum_score', text: 'enter a min score below the max score, both from 0 to 100' });
    }
    if (found.length === 0) return;
    hasBadBand = true;
    problems.push({
      id: `band-${row.id}`,
      text: `Rating band ${idx + 1}: ${found.map((f) => f.text).join('; ')}.`,
      go: () => focusProblemTarget(...rowTargets('bands', idx, found[0].key))
    });
  });

  // Gaps and overlaps can only be judged once every band has a valid range
  if (!hasBadBand && !coverageCheck.value.valid) {
    problems.push({
      id: 'bands-coverage',
      text: coverageCheck.value.description,
      go: () => focusProblemTarget('[data-problem="bands"]')
    });
  }
  return problems;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(collectProblems);

/** An inline error goes away once its field is fixed, in step with the checklist. */
watch(
  scopeForm,
  () => {
    const left = collectErrors();
    errors.value = Object.fromEntries(
      Object.entries(errors.value).filter(([key]) => left[key])
    );
  },
  { deep: true }
);

const handleSave = () => {
  errors.value = collectErrors();
  if (!checkProblems()) return;

  const targetEntity = scopeForm.value.entity_id;
  const targetFrom = scopeForm.value.effective_from;
  const targetTo = scopeForm.value.effective_to || null;

  if (isEditMode.value) {
    ratingBandsStore.value = ratingBandsStore.value.filter(
      (b) =>
        !(
          b.entity_id === origEntityId.value &&
          (!origEffectiveFrom.value || b.effective_from === origEffectiveFrom.value)
        )
    );
  }

  let nextId = Math.max(0, ...ratingBandsStore.value.map((b) => b.id)) + 1;

  bandRows.value.forEach((row) => {
    const id = row.existingId ?? nextId++;
    ratingBandsStore.value.push({
      id,
      uuid: `srb-${id}`,
      grade_lookup_value_id: row.grade_lookup_value_id as ScorecardGradeKey,
      minimum_score: Number(row.minimum_score),
      maximum_score: Number(row.maximum_score),
      consequence: row.consequence.trim() || 'Standard rating band rule.',
      requires_improvement_action: Boolean(row.requires_improvement_action),
      entity_id: targetEntity,
      effective_from: targetFrom,
      effective_to: targetTo,
      state: 'active'
    });
  });

  isSaved.value = true;
  toast.success(
    isEditMode.value
      ? `Rating band set updated (${bandRows.value.length} bands covering 0–100).`
      : `Rating band set created (${bandRows.value.length} bands covering 0–100).`
  );
  router.push('/procurement/performance-setup?tab=bands');
};
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Top Bar -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" />
        </template>
      </AppBreadcrumb>
      <div class="header-actions">
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="md" @click="handleSave">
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

    <!-- Card 1: Shared Scope & Effective Window -->
    <div class="form-card">
      <div class="form-grid-3">
        <FormEntitySelect
          v-model="scopeForm.entity_id"
          label="Entity"
          placeholder="Select Entity"
          :options="entityOptions"
          :error="errors.entity_id"
          data-problem="entity_id"
          required
        />
        <FormInput
          v-model="scopeForm.effective_from"
          type="date"
          label="Effective From"
          :error="errors.effective_from"
          data-problem="effective_from"
          required
        />
        <FormInput
          v-model="scopeForm.effective_to"
          type="date"
          label="Effective To"
          :error="errors.effective_to"
          data-problem="effective_to"
        />
      </div>

      <BaseAlert
        v-if="bandRows.length > 0"
        type="subtle"
        :status="coverageCheck.status"
        :title="coverageCheck.title"
        :description="coverageCheck.description"
      >
        <template #title-badge>
          <BaseBadge size="sm" :color="coverageCheck.status">
            {{ coverageCheck.badge }}
          </BaseBadge>
        </template>
      </BaseAlert>
    </div>

    <!-- Card 2: Rating Band Set DynamicSubTable -->
    <div class="subtable-card" data-problem="bands">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Rating Bands</h3>
          <p class="subtable-subtitle">
            Configure score ranges (0–100), grade labels, and mandatory improvement-action consequences with continuous coverage.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Bands</span>
          <span class="subtable-stat-value tabular-nums">{{ bandRows.length }}</span>
        </div>
      </div>

      <DynamicSubTable
        v-model="bandRows"
        :columns="bandColumns"
        entityName="Rating Band"
        entityNamePlural="Rating Bands"

        :newRowFactory="createNewRow"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="modal-grid-2">
            <FormSelect
              v-model="row.grade_lookup_value_id"
              label="Rating Grade"
              placeholder="Select Grade"
              :options="getRowOptions('grade_lookup_value_id')"
              required
            />
            <FormInput v-model="row.consequence" label="Consequence" />
            <FormInput
              v-model.number="row.minimum_score"
              type="number"
              label="Minimum Score"
              :min="0"
              :max="100"
              required
            />
            <FormInput
              v-model.number="row.maximum_score"
              type="number"
              label="Maximum Score"
              :min="0"
              :max="100"
              required
            />
          </div>
          <div class="modal-checkbox-row">
            <FormCheckbox
              v-model="row.requires_improvement_action"
              label="Requires Improvement Action"
              description="Automatically opens a Supplier Improvement Action when a scorecard falls into this band."
            />
          </div>
        </template>
      </DynamicSubTable>
    </div>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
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

.subtable-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.subtable-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.subtable-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.subtable-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.subtable-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-outline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  flex-shrink: 0;
}

.subtable-stat-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.modal-checkbox-row {
  margin-top: 16px;
}

@media (max-width: 820px) {
  .form-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
