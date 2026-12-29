<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ExternalLink } from 'lucide-vue-next';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import MonitoringSetupView from './MonitoringSetupView.vue';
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
  isFormTemplateLocked,
  makeFormCode,
  nextFormTemplateId,
  nextFormColumnId,
  syncMonitoringCatalogs,
  type FormPurposeType
} from './monitoringSetupData';
import type { ScorecardSubjectType } from './scorecardData';
import { directivesStore } from './d1/pmsFrameworkData';
import { addDaysIso } from './performancePeriodData';
import { formatDisplayDate, todayIso } from '../../utils/dateFormat';
import { fieldProblems, focusProblemTarget, rowTargets, useProblemChecklist, type ChecklistProblem } from '../../composables/useProblemChecklist';
import FormSheet, { type SheetColumn } from './FormSheet.vue';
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

const isLockedInUse = computed(() => Boolean(existingTemplate.value && isFormTemplateLocked(existingTemplate.value)));

const isSaved = ref(false);
const isHydrating = ref(false);

type ViewId = 'split' | 'editor' | 'preview';
/** Tablets and up have room for the form and the paper side by side; a phone opens on the form alone. */
const wideScreen = typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 768px)') : null;
const fittingView = (): ViewId => (wideScreen && !wideScreen.matches ? 'editor' : 'split');
const view = ref<ViewId>(fittingView());
/** The view follows the screen size until the user picks one. */
let viewPicked = false;
const pickView = (id: ViewId) => {
  viewPicked = true;
  view.value = id;
};
const followScreen = () => {
  if (!viewPicked) view.value = fittingView();
};
onMounted(() => wideScreen?.addEventListener('change', followScreen));
onBeforeUnmount(() => wideScreen?.removeEventListener('change', followScreen));
const viewTabs: TabItem<ViewId>[] = [
  { id: 'split', label: 'Split View' },
  { id: 'editor', label: 'Editor' },
  { id: 'preview', label: 'Preview' }
];
/** A problem can only be fixed where the inputs show. */
const showInputs = () => {
  if (view.value === 'preview') view.value = fittingView();
};

const form = reactive({
  name: '',
  performance_framework_id: '',
  purpose: '' as FormPurposeType | '',
  performance_directive_id: '',
  directive_form_number: '',
  scorecard_level_id: '',
  subject: '' as ScorecardSubjectType | '',
  orientation: '' as 'portrait' | 'landscape' | '',
  entity_id: '',
  effective_from: todayIso(),
  effective_to: '',
  header_note: '',
  footer_note: ''
});

const fieldErrors = reactive<Record<string, string>>({});

function clearFieldError(key: string) {
  if (fieldErrors[key]) delete fieldErrors[key];
}

/** `Shows` value of a column worked out by a formula instead of read from a field. */
const CALCULATED = 'calculated';

interface ColumnDraftRow {
  id: number;
  /** Kept from the saved column; a new one gets its code from the heading. */
  code: string;
  label: string;
  /** A sub-column follows the column it sits under. */
  is_child: boolean;
  source: string;
  value_expression: string;
  is_required: boolean;
  is_editable: boolean;
  is_visible: boolean;
  is_custom: boolean;
  visible_scorecard_level_id: string;
  width_percent: string;
}

function createDefaultColumnRow(): ColumnDraftRow {
  return {
    id: Date.now() + Math.random(),
    code: '',
    label: '',
    is_child: false,
    source: '',
    value_expression: '',
    is_required: false,
    is_editable: true,
    is_visible: true,
    is_custom: true,
    visible_scorecard_level_id: '',
    width_percent: ''
  };
}

const isSubColumn = (row: any) => Boolean(row?.is_child);
const createSubColumn = (): ColumnDraftRow => ({ ...createDefaultColumnRow(), is_child: true });

const columnRows = ref<ColumnDraftRow[]>([]);

/** Columns with sub-columns: they print as one heading across them and show nothing themselves. */
const headerIds = computed(
  () => new Set(columnRows.value.filter((r, i) => !r.is_child && columnRows.value[i + 1]?.is_child).map((r) => r.id))
);
const isHeader = (row: Record<string, any>) => headerIds.value.has(row.id);
watch(headerIds, () =>
  columnRows.value.filter(isHeader).forEach((r) => {
    r.source = '';
    r.value_expression = '';
    r.is_required = false;
    r.is_editable = false;
  })
);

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
  form.performance_framework_id = source.performance_framework_id
    ? String(source.performance_framework_id)
    : '';
  form.purpose = source.purpose;
  form.performance_directive_id = source.performance_directive_id ? String(source.performance_directive_id) : '';
  form.directive_form_number = source.directive_form_number ?? '';
  form.scorecard_level_id = source.scorecard_level_id ? String(source.scorecard_level_id) : '';
  form.subject = source.subject ?? '';
  form.orientation = source.orientation ?? '';
  form.entity_id = source.entity_id ? String(source.entity_id) : '';
  form.effective_from = isEditMode.value ? source.effective_from : todayIso();
  form.effective_to = isEditMode.value ? source.effective_to ?? '' : '';
  form.header_note = source.header_note ?? '';
  form.footer_note = source.footer_note ?? '';

  const cols = getTemplateColumns(source.id);
  columnRows.value = cols
    .filter((c) => !c.parent_code)
    .flatMap((top) => [top, ...cols.filter((c) => c.parent_code === top.code)])
    .map((c) => ({
      id: isEditMode.value ? c.id : Date.now() + Math.random(),
      code: c.code,
      label: c.label,
      is_child: Boolean(c.parent_code),
      source: c.value_expression ? CALCULATED : (c.data_element ?? ''),
      value_expression: c.value_expression ?? '',
      is_required: c.is_required,
      is_editable: c.is_editable,
      is_visible: c.is_visible,
      is_custom: c.is_custom,
      visible_scorecard_level_id: c.visible_scorecard_level_id ? String(c.visible_scorecard_level_id) : '',
      width_percent: c.width_percent !== null ? String(c.width_percent) : ''
    }));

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

const drawerTitle = computed(() => {
  if (isEditMode.value) return `Edit ${existingTemplate.value?.name ?? 'Form Template'}`;
  return cloneSourceTemplate.value
    ? `Create Version ${nextVersionNumber.value} of ${cloneSourceTemplate.value.name}`
    : 'Create Form Template';
});

/** The unsaved-changes check runs on the way out, as on any create page. */
const close = () => router.push('/pms/monitoring-setup?tab=templates');

const frameworkOptions = computed(() =>
  pmsFrameworksCatalog.value.map((f) => ({ value: String(f.id), label: f.name }))
);

/** Levels belong to a framework, so a form for every framework is for every level too. */
const levelOptions = computed(() =>
  pmsScorecardLevelsCatalog
    .filter((l) => l.performance_framework_id === Number(form.performance_framework_id))
    .map((l) => ({ value: String(l.id), label: l.name }))
);
watch(levelOptions, (options) => {
  const fits = (id: string) => !id || options.some((o) => o.value === id);
  if (!fits(form.scorecard_level_id)) form.scorecard_level_id = '';
  columnRows.value.forEach((r) => {
    if (!fits(r.visible_scorecard_level_id)) r.visible_scorecard_level_id = '';
  });
});

const directiveOptions = computed(() =>
  directivesStore
    .filter((d) => d.state === 1 || String(d.id) === form.performance_directive_id)
    .map((d) => ({ value: String(d.id), label: d.directive_number ? `${d.name} (${d.directive_number})` : d.name }))
);
watch(
  () => form.performance_directive_id,
  (id) => {
    if (!id) form.directive_form_number = '';
  }
);

const entityOptions = computed(() =>
  pmsEntitiesCatalog.map((e) => ({ value: String(e.id), label: e.name }))
);

const filledColumns = computed(() => columnRows.value.filter((r) => r.label.trim()));

const sourceOptions = [...formDataElementOptions, { value: CALCULATED, label: 'Calculated' }];
const isCalculated = (row: Record<string, any>) => row.source === CALCULATED;

/** Print widths of the columns side by side; a sub-column shares the width of the one above it. */
const totalWidth = computed(() =>
  columnRows.value.filter((r) => !r.is_child).reduce((sum, r) => sum + (Number(r.width_percent) || 0), 0)
);

const columnTableCols = computed<DynamicTableColumn[]>(() => [
  { key: 'label', label: 'Heading', minWidth: view.value === 'editor' ? '240px' : '170px', type: 'text' },
  {
    key: 'source',
    label: 'Shows',
    minWidth: view.value === 'editor' ? '220px' : '170px',
    type: 'select',
    options: sourceOptions,
    searchable: true,
    placeholder: (row) => (isHeader(row) ? 'Heading Only' : 'Select Field'),
    disabled: isHeader
  },
  ...(columnRows.value.some(isCalculated)
    ? [
        {
          key: 'value_expression',
          label: 'Formula',
          minWidth: '180px',
          type: 'text' as const,
          disabled: (row: Record<string, any>) => !isCalculated(row)
        }
      ]
    : []),
  // Half a screen has no room for these; they start with a default and are also in the row popup
  ...(view.value === 'editor'
    ? [
        { key: 'is_required', label: 'Required', minWidth: '115px', type: 'checkbox' as const, disabled: (row: Record<string, any>) => isHeader(row) || isCalculated(row) },
        { key: 'is_editable', label: 'Editable', minWidth: '115px', type: 'checkbox' as const, disabled: (row: Record<string, any>) => isHeader(row) || isCalculated(row) }
      ]
    : [])
]);

// A formula fills its own column, so nobody can type in it or be asked for it
watch(
  () => columnRows.value.filter(isCalculated).map((r) => r.id).join('|'),
  () =>
    columnRows.value.filter(isCalculated).forEach((r) => {
      r.is_required = false;
      r.is_editable = false;
    })
);

/** The form as it will print, redrawn on every change. */
const sheetColumns = computed<SheetColumn[]>(() => {
  let parent: string | null = null;
  return columnRows.value.map((r) => {
    if (!r.is_child) parent = String(r.id);
    return {
      key: String(r.id),
      parent: r.is_child ? parent : null,
      label: r.label,
      dataElement: isCalculated(r) ? null : r.source || null,
      formula: isCalculated(r) ? r.value_expression || '…' : null,
      width: Number(r.width_percent) || null,
      visible: r.is_visible || r.is_required
    };
  });
});
const sheetEntity = computed(() => entityOptions.value.find((e) => e.value === form.entity_id)?.label ?? '');

/** The sheet keeps its paper width and is drawn smaller to fit its side, so lines break as they print. */
const canvas = ref<HTMLElement | null>(null);
const canvasWidth = ref(0);
const paperWidth = computed(() => (form.orientation === 'landscape' ? 980 : 720));
const paperZoom = computed(() => (canvasWidth.value > 0 ? Math.min(1, canvasWidth.value / paperWidth.value) : 1));
let canvasObserver: ResizeObserver | null = null;
onMounted(() => {
  if (typeof ResizeObserver === 'undefined') return;
  canvasObserver = new ResizeObserver(([entry]) => {
    canvasWidth.value = entry.contentRect.width;
  });
  watch(
    canvas,
    (el, old) => {
      if (old) canvasObserver?.unobserve(old);
      if (el) canvasObserver?.observe(el);
    },
    { immediate: true }
  );
});
onBeforeUnmount(() => canvasObserver?.disconnect());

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
  form.performance_framework_id = '';
  form.purpose = '';
  form.performance_directive_id = '';
  form.directive_form_number = '';
  form.scorecard_level_id = '';
  form.subject = '';
  form.orientation = '';
  form.entity_id = '';
  form.effective_from = todayIso();
  form.effective_to = '';
  form.header_note = '';
  form.footer_note = '';
  columnRows.value = [];
  Object.keys(fieldErrors).forEach((k) => delete fieldErrors[k]);
  isSaved.value = false;
}

/** The version this one takes over from: it ends the day before this one starts. */
const replacedVersion = computed(
  () =>
    performanceFormTemplatesStore.value
      .filter(
        (t) =>
          cloneSourceTemplate.value &&
          t.code === cloneSourceTemplate.value.code &&
          t.state === 'active' &&
          !t.effective_to &&
          String(t.entity_id ?? '') === form.entity_id &&
          String(t.performance_framework_id ?? '') === form.performance_framework_id
      )
      .sort((a, b) => b.version - a.version)[0] ?? null
);

/** Reads the form only, so the checklist can run it on every edit. */
function collectErrors(): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.entity_id && !isLockedInUse.value) errors.entity_id = 'Entity is required.';
  if (!form.name.trim()) errors.name = 'Form Name is required.';
  if (!form.purpose) errors.purpose = 'Purpose is required.';
  if (!form.effective_from) errors.effective_from = 'Effective From is required.';
  const before = replacedVersion.value;
  if (form.effective_from && before && form.effective_from <= before.effective_from) {
    errors.effective_from = `Must be after ${formatDisplayDate(before.effective_from)}, when version ${before.version} starts.`;
  }
  if (form.effective_to && form.effective_from && form.effective_to < form.effective_from) {
    errors.effective_to = 'Effective To must not precede Effective From.';
  }

  return errors;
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
        showInputs();
        focusProblemTarget(...rowTargets(section, index, key));
      }
    }
  ];
}

/** Reads the form only, so the checklist can run it on every edit. */
function collectProblems(): ChecklistProblem[] {
  const problems = fieldProblems(collectErrors(), showInputs);
  const openColumns = () => {
    showInputs();
    focusProblemTarget('[data-problem="columns"]');
  };
  if (columnRows.value.length === 0) {
    problems.push({ id: 'columns', text: 'Add at least one column.', go: openColumns });
  }
  columnRows.value.forEach((row, idx) => {
    problems.push(
      ...rowProblem('columns', row.id, idx, [
        [!row.label.trim(), 'label', 'Heading'],
        [!row.source && !isHeader(row), 'source', 'Shows'],
        [isCalculated(row) && !row.value_expression.trim(), 'value_expression', 'Formula']
      ])
    );
  });
  if (totalWidth.value > 100) {
    problems.push({ id: 'columns-width', text: `Column widths add up to ${totalWidth.value}%, not 100% or less.`, go: openColumns });
  }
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
  showInputs();
  return false;
}

function handleSave() {
  if (isLockedInUse.value) return;
  if (!validate()) return;

  const kept = existingTemplate.value ?? cloneSourceTemplate.value;
  const code =
    kept?.code ?? makeFormCode(form.name, performanceFormTemplatesStore.value.map((t) => t.code), 'FORM');
  const payload = {
    performance_framework_id: form.performance_framework_id
      ? Number(form.performance_framework_id)
      : null,
    code,
    name: form.name.trim(),
    performance_directive_id: form.performance_directive_id ? Number(form.performance_directive_id) : null,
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
  const version = nextVersionNumber.value;

  if (isEditMode.value && existingTemplate.value) {
    Object.assign(existingTemplate.value, payload);
    savedTemplateId = existingTemplate.value.id;
  } else {
    if (replacedVersion.value) replacedVersion.value.effective_to = addDaysIso(form.effective_from, -1);
    savedTemplateId = nextFormTemplateId();
    performanceFormTemplatesStore.value.unshift({
      id: savedTemplateId,
      ...payload,
      version,
      is_system: false,
      governance_status: 'acceptForThis',
      state: 'active'
    });
  }

  // Replace PerformanceFormColumn rows
  performanceFormColumnsStore.value = performanceFormColumnsStore.value.filter(
    (c) => c.performance_form_template_id !== savedTemplateId
  );
  let nextColId = nextFormColumnId();
  const codes = new Set(columnRows.value.map((r) => r.code).filter(Boolean));
  let parentCode: string | null = null;
  columnRows.value.forEach((row, idx) => {
    const columnCode = row.code || makeFormCode(row.label, codes, `COLUMN_${idx + 1}`);
    codes.add(columnCode);
    if (!row.is_child) parentCode = columnCode;
    performanceFormColumnsStore.value.push({
      id: nextColId,
      performance_form_template_id: savedTemplateId,
      parent_code: row.is_child ? parentCode : null,
      code: columnCode,
      label: row.label.trim(),
      data_element: isCalculated(row) ? null : row.source || null,
      value_expression: isCalculated(row) ? row.value_expression.trim() : null,
      is_custom: row.is_custom,
      is_required: row.is_required,
      is_visible: row.is_visible || row.is_required,
      visible_scorecard_level_id: row.visible_scorecard_level_id
        ? Number(row.visible_scorecard_level_id)
        : null,
      is_editable: row.is_editable,
      width_percent: row.width_percent !== '' ? Number(row.width_percent) : null,
      order: idx + 1,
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
        ? `Version ${version} created.`
        : 'Form template created.'
  );
  close();
}
</script>

<template>
  <!-- The list stays behind the drawer; this page only adds the drawer to it. -->
  <MonitoringSetupView />

  <BaseDrawer
    :show="true"
    position="bottom"
    height="96vh"
    max-height="96vh"
    :title="drawerTitle"
    subtitle="Set what the form shows and see how it prints."
    :body-padding="false"
    :close-on-esc="false"
    :z-index="1250"
    @close="close"
  >
    <template #badge>
      <SaveStateBadge :isSaved="isSaved" :isDraft="false" />
    </template>
    <template #header-actions>
      <BaseTabs :model-value="view" :tabs="viewTabs" type="rounded" size="sm" @update:model-value="pickView" />
    </template>

    <div class="editor-body" :class="`is-${view}`">
      <div v-show="view !== 'preview'" class="editor-pane">
        <BaseAlert
          v-if="isLockedInUse"
          type="subtle"
          status="warning"
          title="This Version Cannot Change"
          :description="
            existingTemplate?.is_system
              ? 'It is a prescribed form. Create a version of your own to change it.'
              : 'Records already use it. Create a new version to change it.'
          "
        >
          <template #button>
            <AppButton variant="secondary-gray" size="md" @click="startNewVersionFromCurrent">
              Create Version
              <template #icon-right><ExternalLink :size="16" /></template>
            </AppButton>
          </template>
        </BaseAlert>
        <section class="form-card">
          <div class="form-grid">
            <FormEntitySelect
              v-model="form.entity_id"
              label="Entity"
              placeholder="Select Entity"
              :options="entityOptions"
              :disabled="isLockedInUse"
              :required="!isLockedInUse"
              :error="fieldErrors.entity_id"
              data-problem="entity_id"
              :teleport="true"
            />

            <FormInput
              v-model="form.name"
              label="Form Name"
              placeholder=""
              required
              :disabled="isLockedInUse"
              :error="fieldErrors.name"
              data-problem="name"
              @update:model-value="clearFieldError('name')"
            />

            <FormSelect
              v-model="form.performance_framework_id"
              label="Framework"
              placeholder="Select Framework"
              :options="frameworkOptions"
              :clearable="true"
              hint="Leave empty to use this form with every framework."
              :disabled="isLockedInUse"
              :teleport="true"
            />

            <FormSelect
              v-model="form.scorecard_level_id"
              label="Level"
              placeholder="Select Level"
              :options="levelOptions"
              :clearable="true"
              :disabled="isLockedInUse || !form.performance_framework_id"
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

            <FormSelect
              v-model="form.performance_directive_id"
              label="Directive"
              placeholder="Select Directive"
              :options="directiveOptions"
              :clearable="true"
              hint="Leave empty if this is your own form."
              :disabled="isLockedInUse"
              :teleport="true"
            />

            <FormInput
              v-if="form.performance_directive_id"
              v-model="form.directive_form_number"
              label="Form Number"
              hint="As printed in the directive, such as Form 14."
              :disabled="isLockedInUse"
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

        <section class="subtable-card" data-problem="columns">
          <div class="subtable-header-row">
            <div class="subtable-heading">
              <h3 class="subtable-title">Columns</h3>
              <p class="subtable-subtitle">
                The columns printed on the form, from left to right, and what each one shows. Add sub-columns to group them under one heading.
              </p>
            </div>
            <div class="subtable-stat-box">
              <span class="subtable-stat-label">Columns</span>
              <span class="subtable-stat-value tabular-nums">{{ filledColumns.length }}</span>
            </div>
          </div>

          <BaseAlert
            v-if="totalWidth > 100"
            type="subtle"
            status="error"
            title="Columns Too Wide"
            :description="`The widths add up to ${totalWidth}%. They must be 100% or less to fit the page.`"
          />

          <DynamicSubTable
            v-model="columnRows"
            :columns="columnTableCols"
            entityName="Column"
            entityNamePlural="Columns"
            :newRowFactory="createDefaultColumnRow"
            :is-child-row="isSubColumn"
            :child-row-factory="createSubColumn"
            child-label="Sub-column"
            :fixed-rows="isLockedInUse"
          >
            <template #expand-modal="{ row }">
              <div class="modal-form-stack">
                <div class="modal-grid-2">
                  <FormInput v-model="row.label" label="Heading" required :disabled="isLockedInUse" />
                  <FormSelect
                    v-if="!isHeader(row)"
                    v-model="row.source"
                    label="Shows"
                    placeholder="Select Field"
                    :options="sourceOptions"
                    :searchable="true"
                    required
                    :disabled="isLockedInUse"
                    :teleport="true"
                  />
                  <FormInput
                    v-if="isCalculated(row)"
                    v-model="row.value_expression"
                    label="Formula"
                    hint="For example: actual - target"
                    required
                    :disabled="isLockedInUse"
                  />
                  <FormInput
                    v-model="row.width_percent"
                    type="number"
                    label="Width (%)"
                    hint="Its share of the printed page."
                    :min="1"
                    :max="100"
                    :disabled="isLockedInUse"
                  />
                  <FormSelect
                    v-model="row.visible_scorecard_level_id"
                    label="Shown At"
                    placeholder="Select Level"
                    :options="levelOptions"
                    :clearable="true"
                    hint="Leave empty to show it at every level."
                    :disabled="isLockedInUse || !form.performance_framework_id"
                    :teleport="true"
                  />
                </div>

                <div class="modal-checkbox-grid">
                  <template v-if="!isHeader(row) && !isCalculated(row)">
                    <FormCheckbox
                      v-model="row.is_required"
                      label="Required"
                      description="The form cannot be submitted while this column is empty."
                      :disabled="isLockedInUse"
                    />
                    <FormCheckbox
                      v-model="row.is_editable"
                      label="Editable"
                      description="People can type in this column on screen."
                      :disabled="isLockedInUse"
                    />
                  </template>
                  <FormCheckbox
                    :model-value="row.is_visible || row.is_required"
                    label="Visible"
                    :description="row.is_required ? 'A required column is always shown.' : 'Shown on screen and in print.'"
                    :disabled="isLockedInUse || row.is_required"
                    @update:model-value="(v: any) => (row.is_visible = Boolean(v))"
                  />
                </div>
              </div>
            </template>
          </DynamicSubTable>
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

      <section v-show="view !== 'editor'" class="preview-pane" aria-label="Preview">
        <div class="preview-label">
          <BaseBadge color="blue" size="sm" rounded="pill">Live Preview</BaseBadge>
          <span>The values are examples only.</span>
        </div>
        <div ref="canvas" class="preview-canvas">
          <div class="preview-paper" :style="{ width: `${paperWidth}px`, zoom: paperZoom }">
            <FormSheet
              :name="form.name"
              :entity="sheetEntity"
              :form-number="form.directive_form_number"
              :orientation="form.orientation"
              :header-note="form.header_note"
              :footer-note="form.footer_note"
              :columns="sheetColumns"
            />
          </div>
        </div>
      </section>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="handleSave"
      @close="clearProblems"
    />

    <template #footer-left>
      <AppButton variant="secondary-gray" size="md" @click="close">Close</AppButton>
    </template>
    <template #footer>
      <FormClearUndoButton :is-undo="canUndo" size="md" :disabled="isLockedInUse" @clear="clearForm" @undo="undoChanges" />
      <AppButton variant="primary" size="md" :disabled="isLockedInUse" @click="handleSave">Save</AppButton>
    </template>
  </BaseDrawer>
</template>

<style scoped>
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

.editor-body {
  height: 100%;
  display: grid;
  grid-template-rows: minmax(0, 1fr);
  grid-template-columns: minmax(0, 52fr) minmax(0, 48fr);
  font-family: var(--qmt-font-family-sans);
}

.editor-body.is-editor,
.editor-body.is-preview {
  grid-template-columns: minmax(0, 1fr);
}

.editor-pane,
.preview-pane {
  min-height: 0;
  overflow-y: auto;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* On a wide screen the form stays readable instead of stretching. */
.is-editor .editor-pane {
  padding-inline: max(24px, calc((100% - 1100px) / 2));
}

/* Cards keep their height; the pane scrolls. */
.editor-pane > * {
  flex-shrink: 0;
}

.preview-pane {
  gap: 16px;
  background: var(--alias-color-background-primary, #fafafa);
}

.is-split .preview-pane {
  border-left: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.preview-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.preview-canvas {
  width: 100%;
  display: flex;
  justify-content: center;
}

.preview-paper {
  flex: none;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.is-editor .form-grid {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

@media (max-width: 1100px) {
  .is-split .editor-pane,
  .is-split .preview-pane {
    padding: 16px;
  }

  .is-split .form-card,
  .is-split .subtable-card {
    padding: 16px;
  }

  .is-split .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .is-editor .form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 767px) {
  .editor-body {
    height: auto;
    grid-template-rows: none;
    grid-template-columns: minmax(0, 1fr);
  }

  .editor-pane,
  .preview-pane {
    overflow: visible;
  }

  .is-split .preview-pane {
    border-left: none;
    border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  }
}

@media (max-width: 640px) {
  .form-grid,
  .is-editor .form-grid {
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
