<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Columns, FileText } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTabs, { type TabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  performanceFormTemplatesStore,
  performanceFormColumnsStore,
  pmsEntitiesCatalog,
  pmsFrameworksCatalog,
  pmsScorecardLevelsCatalog,
  formPurposeOptions,
  templateSubjectOptions,
  orientationOptions,
  formDataElementOptions,
  getTemplateColumns,
  isFormTemplateUsed,
  nextFormTemplateId,
  nextFormColumnId,
  syncMonitoringCatalogs,
  type FormPurposeType
} from './monitoringSetupData';
import type { ScorecardSubjectType } from './scorecardData';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null && Number.isFinite(editId.value));
const cloneFromId = computed(() =>
  !isEditMode.value && route.query.cloneFrom ? Number(route.query.cloneFrom) : null
);

const existingTemplate = computed(() =>
  isEditMode.value
    ? performanceFormTemplatesStore.value.find((t) => t.id === editId.value) ?? null
    : null
);

const cloneSourceTemplate = computed(() =>
  cloneFromId.value
    ? performanceFormTemplatesStore.value.find((t) => t.id === cloneFromId.value) ?? null
    : null
);

const isLockedInUse = computed(() =>
  Boolean(isEditMode.value && existingTemplate.value && isFormTemplateUsed(existingTemplate.value.id))
);

const isSaved = ref(false);
const isHydrating = ref(false);

type FormTabId = 'details' | 'columns';
const activeTab = ref<FormTabId>('details');

const form = reactive({
  name: '',
  code: '',
  performance_framework_id: '',
  purpose: '' as FormPurposeType | '',
  directive_form_number: '',
  scorecard_level_id: '',
  subject: '' as ScorecardSubjectType | '',
  orientation: '' as 'portrait' | 'landscape' | '',
  entity_id: '',
  effective_from: '',
  effective_to: '',
  header_note: '',
  footer_note: ''
});

const fieldErrors = reactive<Record<string, string>>({});

function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

interface ColumnDraftRow {
  id: number;
  code: string;
  label: string;
  parent_code: string;
  data_element: string;
  value_expression: string;
  is_required: boolean;
  is_editable: boolean;
  is_visible: boolean;
  is_custom: boolean;
  visible_scorecard_level_id: string;
  width_percent: string;
  order: string;
}

function createDefaultColumnRow(): ColumnDraftRow {
  return {
    id: Date.now() + Math.random(),
    code: '',
    label: '',
    parent_code: '',
    data_element: '',
    value_expression: '',
    is_required: false,
    is_editable: true,
    is_visible: true,
    is_custom: true,
    visible_scorecard_level_id: '',
    width_percent: '',
    order: ''
  };
}

const columnRows = ref<ColumnDraftRow[]>([]);

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({
    form: { ...form },
    columnRows: columnRows.value
  }),
  restoreState: (snap) => {
    Object.assign(form, snap.form);
    columnRows.value = snap.columnRows;
  },
  onAfterUndo: () => {
    Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  }
});

function stripRichHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function hydrateTemplate() {
  const source = existingTemplate.value ?? cloneSourceTemplate.value;
  if (!source) {
    isSaved.value = false;
    return;
  }
  isHydrating.value = true;
  form.name = source.name;
  form.code = source.code;
  form.performance_framework_id = source.performance_framework_id
    ? String(source.performance_framework_id)
    : '';
  form.purpose = source.purpose;
  form.directive_form_number = source.directive_form_number ?? '';
  form.scorecard_level_id = source.scorecard_level_id ? String(source.scorecard_level_id) : '';
  form.subject = source.subject ?? '';
  form.orientation = source.orientation ?? '';
  form.entity_id = source.entity_id ? String(source.entity_id) : '';
  form.effective_from = isEditMode.value ? source.effective_from : '';
  form.effective_to = isEditMode.value ? source.effective_to ?? '' : '';
  form.header_note = source.header_note ?? '';
  form.footer_note = source.footer_note ?? '';

  const cols = getTemplateColumns(source.id);
  columnRows.value =
    cols.length > 0
      ? cols.map((c) => ({
          id: isEditMode.value ? c.id : Date.now() + Math.random(),
          code: c.code,
          label: c.label,
          parent_code: c.parent_code ?? '',
          data_element: c.data_element ?? '',
          value_expression: c.value_expression ?? '',
          is_required: c.is_required,
          is_editable: c.is_editable,
          is_visible: c.is_visible,
          is_custom: c.is_custom,
          visible_scorecard_level_id: c.visible_scorecard_level_id
            ? String(c.visible_scorecard_level_id)
            : '',
          width_percent: c.width_percent !== null ? String(c.width_percent) : '',
          order: String(c.order)
        }))
      : [];

  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isSaved.value = isEditMode.value;
  if (isEditMode.value) {
    captureBaseline();
  }
  setTimeout(() => {
    isHydrating.value = false;
  }, 0);
}

watch([existingTemplate, cloneSourceTemplate], hydrateTemplate, { immediate: true });

watch(
  [form, columnRows],
  () => {
    if (isHydrating.value) return;
    isSaved.value = false;
  },
  { deep: true }
);

const nextVersionNumber = computed(() => {
  if (!cloneSourceTemplate.value) return existingTemplate.value?.version ?? 1;
  const maxVer = performanceFormTemplatesStore.value
    .filter((t) => t.code === cloneSourceTemplate.value?.code)
    .reduce((m, t) => Math.max(m, t.version), 0);
  return maxVer + 1;
});

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Monitoring Setup', to: '/pms/monitoring-setup?tab=templates' },
  {
    label: isEditMode.value
      ? `Edit ${existingTemplate.value?.code ?? 'Template'}`
      : cloneSourceTemplate.value
        ? `${cloneSourceTemplate.value.code} v${nextVersionNumber.value}`
        : 'Create Template'
  }
]);

const frameworkOptions = computed(() =>
  pmsFrameworksCatalog.value.map((f) => ({ value: String(f.id), label: f.name }))
);

const levelOptions = computed(() => {
  const fwId = Number(form.performance_framework_id);
  const list = fwId
    ? pmsScorecardLevelsCatalog.filter((l) => l.performance_framework_id === fwId)
    : pmsScorecardLevelsCatalog;
  return list.map((l) => ({ value: String(l.id), label: l.name }));
});

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const filledColumns = computed(() =>
  columnRows.value.filter((r) => Boolean(r.code.trim()) || Boolean(r.label.trim()))
);

const parentColumnOptions = computed(() =>
  filledColumns.value
    .filter((r) => r.code.trim())
    .map((r) => ({ value: r.code.trim().toUpperCase(), label: `${r.label || r.code} (${r.code.trim().toUpperCase()})` }))
);

function getColumnCodeError(row: Record<string, any>): string | undefined {
  const hasAny = Boolean(String(row.code ?? '').trim()) || Boolean(String(row.label ?? '').trim());
  if (!hasAny) return undefined;
  const code = String(row.code ?? '').trim().toUpperCase();
  if (!code) return 'Code is required';
  const dupCount = columnRows.value.filter(
    (r) => r.code.trim().toUpperCase() === code
  ).length;
  if (dupCount > 1) return 'Duplicate column code';
  return undefined;
}

function getColumnLabelError(row: Record<string, any>): string | undefined {
  const hasAny = Boolean(String(row.code ?? '').trim()) || Boolean(String(row.label ?? '').trim());
  if (!hasAny) return undefined;
  if (!String(row.label ?? '').trim()) return 'Heading is required';
  return undefined;
}

const columnTableCols = computed<DynamicTableColumn[]>(() => [
  {
    key: 'code',
    label: 'Code',
    minWidth: '160px',
    type: 'text',
    placeholder: '',
    error: getColumnCodeError
  },
  {
    key: 'label',
    label: 'Heading',
    minWidth: '200px',
    type: 'text',
    placeholder: '',
    error: getColumnLabelError
  },
  {
    key: 'data_element',
    label: 'Data Element',
    minWidth: '240px',
    type: 'select',
    options: formDataElementOptions,
    searchable: true,
    placeholder: 'Select Element'
  },
  {
    key: 'is_required',
    label: 'Required',
    minWidth: '115px',
    type: 'checkbox'
  },
  {
    key: 'is_editable',
    label: 'Editable',
    minWidth: '115px',
    type: 'checkbox'
  }
]);

const formTabs = computed<TabItem<FormTabId>[]>(() => [
  { id: 'details', label: 'Details', icon: FileText },
  { id: 'columns', label: 'Columns', icon: Columns, count: filledColumns.value.length }
]);

function startNewVersionFromCurrent() {
  if (!existingTemplate.value) return;
  router.push({
    path: '/pms/monitoring-setup/form-templates/create',
    query: { cloneFrom: String(existingTemplate.value.id) }
  });
}

function clearForm() {
  if (isLockedInUse.value) return;
  clearProblems();
  form.name = '';
  if (!cloneSourceTemplate.value) form.code = '';
  form.performance_framework_id = '';
  form.purpose = '';
  form.directive_form_number = '';
  form.scorecard_level_id = '';
  form.subject = '';
  form.orientation = '';
  form.entity_id = '';
  form.effective_from = '';
  form.effective_to = '';
  form.header_note = '';
  form.footer_note = '';
  columnRows.value = [];
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  activeTab.value = 'details';
  isSaved.value = false;
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.name.trim()) errors.name = 'Name is required.';
  if (!form.code.trim()) errors.code = 'Code is required.';
  if (!form.purpose) errors.purpose = 'Purpose is required.';
  if (!form.effective_from) errors.effective_from = 'Effective From is required.';
  if (form.effective_to && form.effective_from && form.effective_to < form.effective_from) {
    errors.effective_to = 'Effective To must not precede Effective From.';
  }

  return errors;
}

/** A column row the user started without a code or heading; saving would drop it. */
function isColumnStarted(row: ColumnDraftRow): boolean {
  return [
    row.code,
    row.label,
    row.parent_code,
    row.data_element,
    row.value_expression,
    row.visible_scorecard_level_id,
    row.width_percent,
    row.order
  ].some((value) => String(value ?? '').trim() !== '');
}

/** One problem per bad row: names every empty field, else the first rule the row breaks. */
function rowProblem(
  section: 'columns',
  id: number | string,
  index: number,
  missing: Array<[isMissing: boolean, key: string, label: string]>,
  broken: Array<[key: string, text: string | undefined]> = []
): ChecklistProblem[] {
  const empty = missing.filter(([isMissing]) => isMissing);
  const rule = broken.find(([, text]) => Boolean(text));
  if (empty.length === 0 && !rule) return [];
  const labels = empty.map(([, , label]) => label).join(', ').replace(/, ([^,]+)$/, ' and $1');
  const key = empty.length > 0 ? empty[0][1] : rule![0];
  const text = empty.length > 0 ? `fill in ${labels}` : rule![1]!.replace(/\.$/, '');
  return [
    {
      id: `${section}-${id}`,
      text: `Line ${index + 1}: ${text}.`,
      go: () => {
        activeTab.value = section;
        focusProblemTarget(...rowTargets(section, index, key));
      }
    }
  ];
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectProblems(): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(), () => {
    activeTab.value = 'details';
  });
  columnRows.value.forEach((row, idx) => {
    if (!isColumnStarted(row)) return;
    problems.push(
      ...rowProblem(
        'columns',
        row.id,
        idx,
        [
          [!row.code.trim(), 'code', 'Code'],
          [!row.label.trim(), 'label', 'Heading']
        ],
        [['code', getColumnCodeError(row) ? 'code is already used by another column' : undefined]]
      )
    );
  });
  return problems;
}

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => collectProblems());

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

function validate(): boolean {
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  Object.assign(fieldErrors, collectErrors());
  if (checkProblems()) return true;
  activeTab.value = Object.keys(fieldErrors).length > 0 ? 'details' : 'columns';
  return false;
}

function handleSave() {
  if (isLockedInUse.value) return;
  if (!validate()) return;

  const normalizedCode = form.code.trim().toUpperCase();
  const payload = {
    performance_framework_id: form.performance_framework_id
      ? Number(form.performance_framework_id)
      : null,
    code: normalizedCode,
    name: form.name.trim(),
    directive_form_number: form.directive_form_number.trim() || null,
    purpose: form.purpose as FormPurposeType,
    scorecard_level_id: form.scorecard_level_id ? Number(form.scorecard_level_id) : null,
    subject: (form.subject || null) as ScorecardSubjectType | null,
    effective_from: form.effective_from,
    effective_to: form.effective_to || null,
    orientation: (form.orientation || null) as 'portrait' | 'landscape' | null,
    header_note: stripRichHtml(form.header_note) ? form.header_note : null,
    footer_note: stripRichHtml(form.footer_note) ? form.footer_note : null,
    entity_id: form.entity_id ? Number(form.entity_id) : null
  };

  let savedTemplateId: number;

  if (isEditMode.value && existingTemplate.value) {
    Object.assign(existingTemplate.value, payload);
    savedTemplateId = existingTemplate.value.id;
  } else {
    savedTemplateId = nextFormTemplateId();
    performanceFormTemplatesStore.value.unshift({
      id: savedTemplateId,
      ...payload,
      version: nextVersionNumber.value,
      is_system: false,
      governance_status: payload.entity_id ? 'acceptForThis' : 'acceptForAll',
      state: 'active'
    });
  }

  // Replace PerformanceFormColumn rows
  performanceFormColumnsStore.value = performanceFormColumnsStore.value.filter(
    (c) => c.performance_form_template_id !== savedTemplateId
  );
  let nextColId = nextFormColumnId();
  filledColumns.value.forEach((row, idx) => {
    performanceFormColumnsStore.value.push({
      id: nextColId,
      performance_form_template_id: savedTemplateId,
      parent_code: row.parent_code ? row.parent_code.trim().toUpperCase() : null,
      code: row.code.trim().toUpperCase(),
      label: row.label.trim(),
      data_element: row.data_element || null,
      value_expression: row.value_expression.trim() || null,
      is_custom: row.is_custom,
      is_required: row.is_required,
      is_visible: row.is_visible,
      visible_scorecard_level_id: row.visible_scorecard_level_id
        ? Number(row.visible_scorecard_level_id)
        : null,
      is_editable: row.is_editable,
      width_percent: row.width_percent !== '' ? Number(row.width_percent) : null,
      order: row.order !== '' && Number.isFinite(Number(row.order)) ? Number(row.order) : idx + 1,
      state: 'active'
    });
    nextColId += 1;
  });

  syncMonitoringCatalogs();
  isSaved.value = true;
  toast.success(
    isEditMode.value
      ? 'Form template updated.'
      : cloneSourceTemplate.value
        ? `Created ${normalizedCode} v${nextVersionNumber.value}.`
        : 'Form template created.'
  );
  router.push('/pms/monitoring-setup?tab=templates');
}
</script>

<template>
  <div class="create-page">
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="false" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          :disabled="isLockedInUse"
          @clear="clearForm"
          @undo="undoChanges"
        />
        <AppButton variant="primary" size="md" :disabled="isLockedInUse" @click="handleSave">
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

    <BaseTabs v-model="activeTab" :tabs="formTabs" type="rounded" />

    <div v-if="activeTab === 'details'" class="tab-stack">
      <section class="form-card">
        <BaseAlert
          v-if="isLockedInUse"
          type="subtle"
          status="warning"
          title="Template Version Read-Only"
          description="This template version is already referenced by scorecards, progress reports, or agreements. Create a new version to modify its layout."
        >
          <template #button>
            <AppButton variant="secondary-gray" size="md" @click="startNewVersionFromCurrent">
              Create Version
            </AppButton>
          </template>
        </BaseAlert>

        <div class="form-grid-3">
          <FormEntitySelect
            v-model="form.entity_id"
            label="Entity"
            placeholder="Select Entity"
            :options="entityOptions"
            :clearable="true"
            :disabled="isLockedInUse"
            :teleport="true"
          />

          <FormInput
            v-model="form.name"
            label="Name"
            placeholder=""
            required
            :disabled="isLockedInUse"
            :error="fieldErrors.name"
            data-problem="name"
            @update:model-value="clearFieldError('name')"
          />

          <FormInput
            v-model="form.code"
            label="Code"
            placeholder=""
            required
            :disabled="isLockedInUse || Boolean(cloneSourceTemplate)"
            :error="fieldErrors.code"
            data-problem="code"
            @update:model-value="clearFieldError('code')"
          />

          <FormSelect
            v-model="form.performance_framework_id"
            label="Framework"
            placeholder="Select Framework"
            :options="frameworkOptions"
            :clearable="true"
            :disabled="isLockedInUse"
            :teleport="true"
          />

          <FormSelect
            v-model="form.purpose"
            label="Purpose"
            placeholder="Select Purpose"
            :options="formPurposeOptions"
            required
            :disabled="isLockedInUse"
            :error="fieldErrors.purpose"
            data-problem="purpose"
            :teleport="true"
            @update:model-value="clearFieldError('purpose')"
          />

          <FormInput
            v-model="form.directive_form_number"
            label="Form Number"
            placeholder=""
            :disabled="isLockedInUse"
          />

          <FormSelect
            v-model="form.scorecard_level_id"
            label="Plan Tier"
            placeholder="Select Level"
            :options="levelOptions"
            :clearable="true"
            :disabled="isLockedInUse"
            :teleport="true"
          />

          <FormSelect
            v-model="form.subject"
            label="Subject"
            placeholder="Select Subject"
            :options="templateSubjectOptions"
            :clearable="true"
            :disabled="isLockedInUse"
            :teleport="true"
          />

          <FormSelect
            v-model="form.orientation"
            label="Orientation"
            placeholder="Select Orientation"
            :options="orientationOptions"
            :clearable="true"
            :disabled="isLockedInUse"
            :teleport="true"
          />

          <FormInput
            v-model="form.effective_from"
            type="date"
            label="Effective From"
            required
            :disabled="isLockedInUse"
            :error="fieldErrors.effective_from"
            data-problem="effective_from"
            @update:model-value="clearFieldError('effective_from')"
          />

          <FormInput
            v-model="form.effective_to"
            type="date"
            label="Effective To"
            :disabled="isLockedInUse"
            :error="fieldErrors.effective_to"
            data-problem="effective_to"
            @update:model-value="clearFieldError('effective_to')"
          />
        </div>
      </section>

      <BaseCollapsible title="Header Note" :default-open="false" radius="lg">
        <FormRichText
          v-model="form.header_note"
          placeholder=""
          :max-length="5000"
          :disabled="isLockedInUse"
        />
      </BaseCollapsible>

      <BaseCollapsible title="Footer Note" :default-open="false" radius="lg">
        <FormRichText
          v-model="form.footer_note"
          placeholder=""
          :max-length="5000"
          :disabled="isLockedInUse"
        />
      </BaseCollapsible>
    </div>

    <section v-else class="subtable-card" data-problem="columns">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Template Columns</h3>
          <p class="subtable-subtitle">
            Define printed headings, two-row spanning parent groups, bound data elements, and editability.
          </p>
        </div>
        <div class="subtable-stat-box">
          <span class="subtable-stat-label">Columns</span>
          <span class="subtable-stat-value tabular-nums">{{ filledColumns.length }}</span>
        </div>
      </div>

      <DynamicSubTable
        v-model="columnRows"
        :columns="columnTableCols"
        entityName="Column"
        entityNamePlural="Columns"
        :newRowFactory="createDefaultColumnRow"
      >
        <template #expand-modal="{ row }">
          <div class="modal-form-stack">
            <div class="modal-grid-2">
              <FormInput
                v-model="row.code"
                label="Code"
                placeholder=""
                required
                :error="getColumnCodeError(row)"
              />
              <FormInput
                v-model="row.label"
                label="Heading"
                placeholder=""
                required
                :error="getColumnLabelError(row)"
              />
              <FormSelect
                v-model="row.parent_code"
                label="Parent Column"
                placeholder="Select Column"
                :options="parentColumnOptions"
                :clearable="true"
                :teleport="true"
              />
              <FormSelect
                v-model="row.data_element"
                label="Data Element"
                placeholder="Select Element"
                :options="formDataElementOptions"
                :clearable="true"
                :teleport="true"
              />
              <FormInput
                v-model="row.value_expression"
                label="Formula"
                placeholder=""
              />
              <FormSelect
                v-model="row.visible_scorecard_level_id"
                label="Visible Tier"
                placeholder="Select Level"
                :options="levelOptions"
                :clearable="true"
                :teleport="true"
              />
              <FormInput
                v-model="row.width_percent"
                type="number"
                label="Width (%)"
                placeholder=""
                :min="1"
                :max="100"
              />
              <FormInput
                v-model="row.order"
                type="number"
                label="Order"
                placeholder=""
                :min="1"
              />
            </div>

            <div class="modal-checkbox-grid">
              <FormCheckbox
                v-model="row.is_required"
                label="Required"
                description="Block submission while this column is empty."
              />
              <FormCheckbox
                v-model="row.is_editable"
                label="Editable"
                description="Allow direct on-screen value entry."
              />
              <FormCheckbox
                v-model="row.is_visible"
                label="Visible"
                description="Display column on printed and screen views."
              />
              <FormCheckbox
                v-model="row.is_custom"
                label="Custom Column"
                description="Added by organization beyond prescribed template."
              />
            </div>
          </div>
        </template>
      </DynamicSubTable>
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

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tab-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-card,
.subtable-card {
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
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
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
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
  letter-spacing: 0;
}

.subtable-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 400;
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-box {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  padding: 6px 12px;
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
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2,
.modal-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.modal-checkbox-grid {
  padding-top: 12px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

@media (max-width: 640px) {
  .modal-grid-2,
  .modal-checkbox-grid {
    grid-template-columns: 1fr;
  }
}
</style>
