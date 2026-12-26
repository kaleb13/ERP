<script setup lang="ts">
import { ref, computed, nextTick, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { FileText, ClipboardList, Copy } from 'lucide-vue-next';
import { useEditUndo } from '../../composables/useEditUndo';
import { useToast } from '../../composables/useToast';
import {
  fieldProblems,
  focusProblemTarget,
  rowTargets,
  useProblemChecklist,
  type ChecklistProblem
} from '../../composables/useProblemChecklist';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormRichText from '../../components/common/forms/FormRichText.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import { todayIso } from '../../utils/dateFormat';
import {
  inspectionChecklistsStore,
  type InspectionChecklistRecord,
  type InspectionChecklistItemRecord,
  type InspectionType,
  type InspectionResult,
  inspectionTypeOptions,
  inspectionMethodOptions,
  allowedInspectionResultOptions,
  inspectionMeasurementSelectOptions,
  getInspectionMeasurementById,
  getProcurementCategoryOptionsForGrn,
  isChecklistInUse,
  generateNextChecklistCode,
  formatChecklistItemCode,
  stripRichHtml
} from './goodsReceiptData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editingId = computed(() => (route.params.id ? Number(route.params.id) : null));
const existingChecklist = computed(() =>
  editingId.value
    ? inspectionChecklistsStore.value.find((c) => c.id === editingId.value) ?? null
    : null
);
const isEditMode = computed(() => Boolean(existingChecklist.value));
const isLockedInUse = computed(() =>
  Boolean(existingChecklist.value && isChecklistInUse(existingChecklist.value.id))
);

const isSaved = ref(Boolean(existingChecklist.value));
const isDescriptionOpen = ref(false);
const isHydrating = ref(false);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Quality Inspections', to: '/procurement/inspections?tab=checklists' },
  {
    label: existingChecklist.value
      ? `Edit ${existingChecklist.value.code} (v${existingChecklist.value.version_number})`
      : 'Create Checklist Template'
  }
]);

// ─── Select Options ───────────────────────────────────────────────────────────
const categoryScopeOptions = computed(() => [
  { value: '', label: 'All Categories' },
  ...getProcurementCategoryOptionsForGrn()
]);

const nullableInspectionTypeOptions = computed(() => [
  { value: '', label: 'Any Methodology' },
  ...inspectionTypeOptions
]);

const checkModeOptions = [
  { value: 'visual', label: 'Visual / Pass-Fail' },
  { value: 'measured', label: 'Numeric Measurement' }
];

// ─── Form State (1:1 procurement-v4.sql InspectionChecklist; zero phantom booleans) ───
const createDefaultForm = () => {
  if (existingChecklist.value) {
    return {
      code: existingChecklist.value.code,
      name: existingChecklist.value.name,
      description: existingChecklist.value.description || '',
      inspection_type: (existingChecklist.value.inspection_type || '') as InspectionType | '',
      procurement_category_id: existingChecklist.value.procurement_category_id
        ? String(existingChecklist.value.procurement_category_id)
        : '',
      is_mandatory: existingChecklist.value.is_mandatory,
      version_number: existingChecklist.value.version_number,
      effective_from: existingChecklist.value.effective_from || todayIso(),
      effective_to: existingChecklist.value.effective_to || ''
    };
  }
  return {
    code: generateNextChecklistCode(),
    name: '',
    description: '',
    inspection_type: '' as InspectionType | '',
    procurement_category_id: '',
    is_mandatory: false,
    version_number: 1,
    effective_from: todayIso(),
    effective_to: ''
  };
};

interface ChecklistItemDraft {
  id: number;
  line_number: number;
  item_code: string;
  description: string;
  inspection_method: string;
  expected_result: string;
  is_mandatory: boolean;
  requires_measurement: boolean;
  check_mode: 'visual' | 'measured';
  measurement_id: string;
  measurement_unit: string;
  minimum_value: string | number;
  maximum_value: string | number;
  allowed_result: string;
  _is_legacy_code?: boolean;
}

const makeNewItemRow = (idx = 0): ChecklistItemDraft => ({
  id: Date.now() + idx + Math.floor(Math.random() * 1000),
  line_number: idx + 1,
  item_code: formatChecklistItemCode(idx),
  description: '',
  inspection_method: '',
  expected_result: '',
  is_mandatory: true,
  requires_measurement: false,
  check_mode: 'visual',
  measurement_id: '',
  measurement_unit: '',
  minimum_value: '',
  maximum_value: '',
  allowed_result: 'passed',
  _is_legacy_code: false
});

const createDefaultItems = (): ChecklistItemDraft[] => {
  if (existingChecklist.value && existingChecklist.value.items.length > 0) {
    return existingChecklist.value.items.map((item, idx) => {
      const isMeasured = Boolean(item.measurement_id || item.requires_measurement);
      const measObj = item.measurement_id
        ? getInspectionMeasurementById(item.measurement_id)
        : undefined;
      return {
        id: item.id,
        line_number: item.line_number || idx + 1,
        item_code: item.item_code || formatChecklistItemCode(idx),
        description: item.description || '',
        inspection_method: item.inspection_method || '',
        expected_result: item.expected_result || '',
        is_mandatory: item.is_mandatory !== false,
        requires_measurement: isMeasured,
        check_mode: isMeasured ? 'measured' : 'visual',
        measurement_id: item.measurement_id ? String(item.measurement_id) : '',
        measurement_unit: isMeasured ? measObj?.symbol || item.measurement_unit || '' : '',
        minimum_value:
          isMeasured && item.minimum_value !== null && item.minimum_value !== undefined
            ? item.minimum_value
            : '',
        maximum_value:
          isMeasured && item.maximum_value !== null && item.maximum_value !== undefined
            ? item.maximum_value
            : '',
        allowed_result: !isMeasured ? item.allowed_result || 'passed' : '',
        _is_legacy_code: Boolean(item.item_code && !/^CHK-\d+$/i.test(item.item_code))
      };
    });
  }
  return [];
};

const form = ref(createDefaultForm());
const itemsList = ref<ChecklistItemDraft[]>(createDefaultItems());
const fieldErrors = ref<Record<string, string>>({});

const clearError = (key: string) => {
  if (fieldErrors.value[key]) delete fieldErrors.value[key];
};

const checklistInspectionMethodOptions = computed(() => {
  const known = new Set(inspectionMethodOptions.map((o) => o.value));
  const extras: Array<{ value: string; label: string }> = [];
  for (const row of itemsList.value) {
    const method = (row.inspection_method || '').trim();
    if (method && !known.has(method)) {
      known.add(method);
      extras.push({ value: method, label: method });
    }
  }
  return [{ value: '', label: 'None (Unspecified)' }, ...inspectionMethodOptions, ...extras];
});

const effectiveToError = computed(() => {
  if (fieldErrors.value.effective_to) return fieldErrors.value.effective_to;
  if (
    form.value.effective_to &&
    form.value.effective_from &&
    form.value.effective_to < form.value.effective_from
  ) {
    return 'Effective Until must be on or after Effective From.';
  }
  return '';
});

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isHydrating,
  captureState: () => ({
    form: form.value,
    itemsList: itemsList.value
  }),
  restoreState: (snap) => {
    form.value = snap.form;
    itemsList.value = snap.itemsList;
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});
captureBaseline();

watch(
  () => route.params.id,
  () => {
    isHydrating.value = true;
    form.value = createDefaultForm();
    itemsList.value = createDefaultItems();
    fieldErrors.value = {};
    isSaved.value = Boolean(existingChecklist.value);
    captureBaseline();
    isDescriptionOpen.value = false;
    isHydrating.value = false;
  }
);

const getNextAvailableItemCode = (usedCodes: Set<string>, startIndex: number): string => {
  let seq = startIndex + 1;
  let code = formatChecklistItemCode(seq - 1);
  while (usedCodes.has(code)) {
    seq += 1;
    code = formatChecklistItemCode(seq - 1);
  }
  return code;
};

const syncChecklistItems = (rows: ChecklistItemDraft[]) => {
  const usedCodes = new Set<string>();
  const isEdit = Boolean(existingChecklist.value);
  rows.forEach((row, idx) => {
    if (row.line_number !== idx + 1) row.line_number = idx + 1;
    if (!isEdit) {
      const expected = formatChecklistItemCode(idx);
      if (row.item_code !== expected) row.item_code = expected;
      usedCodes.add(expected);
    } else {
      const current = (row.item_code || '').trim().toUpperCase();
      if (row._is_legacy_code && current && !usedCodes.has(current)) {
        if (row.item_code !== current) row.item_code = current;
        usedCodes.add(current);
      } else {
        const nextCode = getNextAvailableItemCode(usedCodes, idx);
        if (row.item_code !== nextCode) row.item_code = nextCode;
        row._is_legacy_code = false;
        usedCodes.add(nextCode);
      }
    }

    const isMeasured = row.check_mode === 'measured';
    if (row.requires_measurement !== isMeasured) row.requires_measurement = isMeasured;

    if (isMeasured) {
      if (row.allowed_result !== '') row.allowed_result = '';
      const measObj = row.measurement_id
        ? getInspectionMeasurementById(Number(row.measurement_id))
        : undefined;
      const expectedSymbol = measObj?.symbol || '';
      if (row.measurement_unit !== expectedSymbol) row.measurement_unit = expectedSymbol;
    } else {
      if (row.measurement_id !== '') row.measurement_id = '';
      if (row.measurement_unit !== '') row.measurement_unit = '';
      if (row.minimum_value !== '') row.minimum_value = '';
      if (row.maximum_value !== '') row.maximum_value = '';
      if (!row.allowed_result) row.allowed_result = 'passed';
    }
  });
};

watch(
  itemsList,
  (rows) => {
    syncChecklistItems(rows);
  },
  { deep: true, immediate: true }
);

watch(
  [form, itemsList],
  () => {
    if (!isHydrating.value) isSaved.value = false;
  },
  { deep: true }
);

// ─── Primary Capsule Tabs ────────────────────────────────────────────────────
type TabId = 'template' | 'items';
const activeTab = ref<TabId>('template');

const tabOptions = computed<BaseTabItem<TabId>[]>(() => [
  { id: 'template', label: 'Template Details', icon: FileText },
  { id: 'items', label: 'Checklist Items', icon: ClipboardList, count: itemsList.value.length }
]);

const hasNumericValue = (v: unknown): boolean =>
  v !== '' && v !== null && v !== undefined && !Number.isNaN(Number(v));

const getMinMaxRangeError = (row: ChecklistItemDraft): string => {
  if (row.check_mode !== 'measured') return '';
  if (hasNumericValue(row.minimum_value) && hasNumericValue(row.maximum_value)) {
    if (Number(row.maximum_value) < Number(row.minimum_value)) {
      return 'Maximum must be greater than or equal to Minimum.';
    }
  }
  return '';
};

// 5 Core Scanning Columns Inline + Full 10-Field SQL Parity in #expand-modal
const itemColumns = computed<DynamicTableColumn[]>(() => [
  { key: 'item_code', label: 'Code', type: 'readonly', width: '100px' },
  {
    key: 'description',
    label: 'Check Description',
    type: 'text',
    minWidth: '240px',
    disabled: isLockedInUse.value
  },
  {
    key: 'inspection_method',
    label: 'Method',
    type: 'select',
    options: checklistInspectionMethodOptions.value,
    searchable: true,
    width: '210px',
    disabled: isLockedInUse.value
  },
  {
    key: 'check_mode',
    label: 'Check Mode',
    type: 'select',
    options: checkModeOptions,
    width: '170px',
    disabled: isLockedInUse.value
  },
  ...(itemsList.value.some((i) => i.check_mode === 'measured')
    ? [
        {
          key: 'measurement_id',
          label: 'Measurement Unit',
          type: 'select' as const,
          options: inspectionMeasurementSelectOptions,
          placeholder: 'Select Unit',
          searchable: true,
          minWidth: '180px',
          disabled: (row: Record<string, any>) => isLockedInUse.value || row.check_mode !== 'measured'
        }
      ]
    : []),
  {
    key: 'is_mandatory',
    label: 'Mandatory',
    type: 'checkbox',
    width: '120px',
    disabled: isLockedInUse.value
  }
]);

const handleCloneAsNewVersion = () => {
  if (!existingChecklist.value) return;
  const src = existingChecklist.value;
  const maxVersion = Math.max(
    ...inspectionChecklistsStore.value
      .filter((c) => c.code.toUpperCase() === src.code.toUpperCase())
      .map((c) => c.version_number)
  );
  if (!src.effective_to) src.effective_to = todayIso();
  const nextId = Math.max(0, ...inspectionChecklistsStore.value.map((x) => x.id)) + 1;
  const cloned: InspectionChecklistRecord = {
    ...src,
    id: nextId,
    uuid: `chk-uuid-${nextId}`,
    version_number: maxVersion + 1,
    effective_from: todayIso(),
    effective_to: null,
    items: src.items.map((item, idx) => ({
      ...item,
      id: Date.now() + idx,
      inspection_checklist_id: nextId
    }))
  };
  inspectionChecklistsStore.value.unshift(cloned);
  toast.success(`Cloned ${cloned.code} as v${cloned.version_number}.`);
  router.push(`/procurement/inspection-checklists/${cloned.id}/edit`);
};

const clearForm = () => {
  if (isLockedInUse.value) return;
  isHydrating.value = true;
  form.value = createDefaultForm();
  itemsList.value = createDefaultItems();
  fieldErrors.value = {};
  clearProblems();
  activeTab.value = 'template';
  isSaved.value = false;
  isHydrating.value = false;
  toast.info('Form cleared.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.value.name.trim()) errors.name = 'Checklist name is required.';
  if (!form.value.effective_from) errors.effective_from = 'Effective From date is required.';
  if (
    form.value.effective_to &&
    form.value.effective_from &&
    form.value.effective_to < form.value.effective_from
  ) {
    errors.effective_to = 'Effective Until must be on or after Effective From.';
  }
  return errors;
};

const itemsTable = ref<{ openRow: (index: number) => void } | null>(null);

const goToItem = (index: number, key?: string) => () => {
  activeTab.value = 'items';
  focusProblemTarget(...rowTargets('items', index, key));
};

/** For an input that only the row's details popup shows. */
const openItemField = (index: number, field: string) => () => {
  activeTab.value = 'items';
  nextTick(() => {
    itemsTable.value?.openRow(index);
    focusProblemTarget(`[data-problem="${field}"]`);
  });
};

const collectProblems = (): ChecklistProblem[] => {
  const problems = fieldProblems(collectErrors(), () => {
    activeTab.value = 'template';
  });

  if (itemsList.value.length === 0) {
    problems.push({
      id: 'items',
      text: 'Add at least one checklist verification item.',
      go: goToItem(0)
    });
  }

  const seenCodes = new Set<string>();
  itemsList.value.forEach((item, idx) => {
    const code = (item.item_code || formatChecklistItemCode(idx)).trim().toUpperCase();
    if (seenCodes.has(code)) {
      problems.push({
        id: `item-${item.id}-code`,
        text: `Item ${idx + 1}: item code ${code} is already used.`,
        go: goToItem(idx, 'item_code')
      });
    }
    seenCodes.add(code);
    if (!item.description.trim()) {
      problems.push({
        id: `item-${item.id}-description`,
        text: `Item ${code}: enter a check description.`,
        go: goToItem(idx, 'description')
      });
    }
    if (!item.requires_measurement) return;
    if (!item.measurement_id) {
      problems.push({
        id: `item-${item.id}-unit`,
        text: `Item ${code}: select a measurement unit.`,
        go: goToItem(idx, 'measurement_id')
      });
    }
    if (
      hasNumericValue(item.minimum_value) &&
      hasNumericValue(item.maximum_value) &&
      Number(item.maximum_value) < Number(item.minimum_value)
    ) {
      problems.push({
        id: `item-${item.id}-range`,
        text: `Item ${code}: maximum passing value must not be below the minimum passing value.`,
        go: openItemField(idx, 'item-maximum_value')
      });
    }
  });
  return problems;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(collectProblems);

// An inline error goes away once its field is fixed.
watch(
  () => collectErrors(),
  (live) => {
    Object.keys(fieldErrors.value).forEach((key) => {
      if (!live[key]) delete fieldErrors.value[key];
    });
  }
);

const validateForm = (): boolean => {
  syncChecklistItems(itemsList.value);
  fieldErrors.value = collectErrors();
  return checkProblems();
};

const handleSave = () => {
  if (isLockedInUse.value) {
    toast.error('This version is already used on inspections. Clone it as a new version instead.');
    return;
  }
  if (!validateForm()) return;

  const categoryLabel =
    categoryScopeOptions.value.find(
      (c) => c.value !== '' && c.value === form.value.procurement_category_id
    )?.label || null;
  const cleanDescription = stripRichHtml(form.value.description);
  const nextId = existingChecklist.value
    ? existingChecklist.value.id
    : Math.max(0, ...inspectionChecklistsStore.value.map((c) => c.id)) + 1;

  const normalizedItems: InspectionChecklistItemRecord[] = itemsList.value.map((item, idx) => {
    const isMeasured = Boolean(item.requires_measurement);
    const measObj =
      isMeasured && item.measurement_id
        ? getInspectionMeasurementById(Number(item.measurement_id))
        : undefined;
    return {
      id: Number(item.id) || Date.now() + idx,
      inspection_checklist_id: nextId,
      line_number: idx + 1,
      item_code: (item.item_code || formatChecklistItemCode(idx)).trim().toUpperCase(),
      description: item.description.trim(),
      inspection_method: item.inspection_method.trim() || null,
      expected_result: item.expected_result.trim() || null,
      is_mandatory: item.is_mandatory !== false,
      measurement_id: isMeasured && item.measurement_id ? Number(item.measurement_id) : null,
      requires_measurement: isMeasured,
      minimum_value:
        isMeasured && hasNumericValue(item.minimum_value) ? Number(item.minimum_value) : null,
      maximum_value:
        isMeasured && hasNumericValue(item.maximum_value) ? Number(item.maximum_value) : null,
      allowed_result:
        !isMeasured && item.allowed_result ? (item.allowed_result as InspectionResult) : null,
      measurement_unit: isMeasured ? measObj?.symbol || item.measurement_unit || null : null,
      state: 'active'
    };
  });

  if (existingChecklist.value) {
    existingChecklist.value.name = form.value.name.trim();
    existingChecklist.value.description = cleanDescription || null;
    existingChecklist.value.inspection_type = form.value.inspection_type
      ? (form.value.inspection_type as InspectionType)
      : null;
    existingChecklist.value.procurement_category_id = form.value.procurement_category_id
      ? Number(form.value.procurement_category_id)
      : null;
    existingChecklist.value.procurement_category_name = categoryLabel;
    existingChecklist.value.is_mandatory = form.value.is_mandatory;
    existingChecklist.value.effective_from = form.value.effective_from || todayIso();
    existingChecklist.value.effective_to = form.value.effective_to || null;
    existingChecklist.value.items = normalizedItems;

    isSaved.value = true;
    toast.success(
      `Updated ${existingChecklist.value.code} v${existingChecklist.value.version_number}.`
    );
    router.push('/procurement/inspections?tab=checklists');
    return;
  }

  const assignedCode =
    form.value.code &&
    !inspectionChecklistsStore.value.some(
      (c) => c.code.toUpperCase() === form.value.code.toUpperCase() && c.version_number === 1
    )
      ? form.value.code.toUpperCase()
      : generateNextChecklistCode();

  const created: InspectionChecklistRecord = {
    id: nextId,
    uuid: `chk-uuid-${nextId}`,
    entity_id: 2,
    code: assignedCode,
    name: form.value.name.trim(),
    description: cleanDescription || null,
    is_mandatory: form.value.is_mandatory,
    version_number: 1,
    effective_from: form.value.effective_from || todayIso(),
    effective_to: form.value.effective_to || null,
    inspection_type: form.value.inspection_type
      ? (form.value.inspection_type as InspectionType)
      : null,
    procurement_category_id: form.value.procurement_category_id
      ? Number(form.value.procurement_category_id)
      : null,
    procurement_category_name: categoryLabel,
    items: normalizedItems,
    state: 'active'
  };

  inspectionChecklistsStore.value.unshift(created);
  isSaved.value = true;
  toast.success(`Created checklist ${created.code} v${created.version_number}.`);
  router.push('/procurement/inspections?tab=checklists');
};
</script>

<template>
  <div class="create-page">
    <!-- Transparent Top Header Bar -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="false" />
        </template>
      </AppBreadcrumb>

      <div class="header-actions">
        <AppButton
          v-if="isLockedInUse"
          variant="primary"
          size="md"
          @click="handleCloneAsNewVersion"
        >
          <template #icon-left><Copy :size="15" /></template>
          Create Version
        </AppButton>
        <template v-else>
          <FormClearUndoButton
            :is-undo="canUndo"
            size="md"
            @clear="clearForm"
            @undo="undoChanges"
          />
          <AppButton variant="primary" size="md" @click="handleSave">Save</AppButton>
        </template>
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

    <!-- Primary Capsule Tabs -->
    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="tabOptions" type="rounded" />
    </div>

    <!-- TAB 1: TEMPLATE DETAILS (Zero Section Titles/Descriptions on Create Card) -->
    <template v-if="activeTab === 'template'">
      <section class="form-card">
        <BaseAlert
          v-if="isLockedInUse && existingChecklist"
          type="subtle"
          status="warning"
          :title="`${existingChecklist.code} v${existingChecklist.version_number} Is Locked`"
          description="This template version is already used by existing Goods Inspections and cannot be modified in place. Clone it to create an editable successor version."
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">In Use</BaseBadge>
          </template>
          <template #button>
            <AppButton variant="secondary-gray" size="md" @click="handleCloneAsNewVersion">
              Create Version
            </AppButton>
          </template>
        </BaseAlert>

        <div class="form-grid-3">
          <FormInput
            v-model="form.name"
            label="Checklist Name"
            :error="fieldErrors.name"
            data-problem="name"
            :disabled="isLockedInUse"
            required
            @update:model-value="clearError('name')"
          />
          <FormSelect
            v-model="form.procurement_category_id"
            label="Category Scope"
            placeholder="All Categories"
            :options="categoryScopeOptions"
            searchable
            :disabled="isLockedInUse"
            :teleport="true"
          />
          <FormSelect
            v-model="form.inspection_type"
            label="Default Methodology"
            placeholder="Any Methodology"
            :options="nullableInspectionTypeOptions"
            :disabled="isLockedInUse"
            :teleport="true"
          />
          <FormInput
            v-model="form.effective_from"
            label="Effective From"
            type="date"
            :error="fieldErrors.effective_from"
            data-problem="effective_from"
            :disabled="isLockedInUse"
            required
            @update:model-value="clearError('effective_from')"
          />
          <FormInput
            v-model="form.effective_to"
            label="Effective Until (Optional)"
            type="date"
            :error="effectiveToError"
            data-problem="effective_to"
            hint="Leave blank to keep active indefinitely."
            :disabled="isLockedInUse"
          />
          <FormInput
            v-if="isEditMode"
            :model-value="`${form.code} (v${form.version_number})`"
            label="Template Code & Version"
            disabled
          />
        </div>

        <!-- Standalone Real SQL Boolean (`InspectionChecklist.is_mandatory`) -->
        <div class="checkbox-row">
          <FormCheckbox
            v-model="form.is_mandatory"
            label="Mandatory Quality Gate"
            description="Receipts in this category must pass this checklist before stock release."
            :disabled="isLockedInUse"
          />
        </div>
      </section>

      <BaseCollapsible
        v-model="isDescriptionOpen"
        title="Template Description"
        :default-open="false"
        radius="lg"
      >
        <FormRichText
          v-model="form.description"
          placeholder=""
          :disabled="isLockedInUse"
          :max-length="5000"
        />
      </BaseCollapsible>
    </template>

    <!-- TAB 2: 1:N CHECKLIST ITEMS (`DynamicSubTable`, + Add Row Only) -->
    <section v-else class="form-card" data-problem="items">
      <div class="dynamic-head-row">
        <div class="dynamic-head">
          <h2 class="dynamic-title">Checklist Verification Items</h2>
          <p class="dynamic-subtitle">
            Define each check criterion, method, and pass threshold. Expand any row for measurement units, min/max bounds, and expected results.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Checklist Items</span>
          <span class="subtable-stat-value tabular-nums">{{ itemsList.length }}</span>
        </div>
      </div>

      <DynamicSubTable
        ref="itemsTable"
        v-model="itemsList"
        :columns="itemColumns"
        entity-name="Checklist Item"

        :new-row-factory="() => makeNewItemRow(itemsList.length)"
        :can-add-row="!isLockedInUse"
        :can-delete="!isLockedInUse"
        :can-duplicate="!isLockedInUse"
      >
        <template #expand-modal="{ row }">
          <div class="expand-grid-2">
            <FormInput :model-value="(row as ChecklistItemDraft).item_code" label="Item Code" disabled />
            <FormInput
              v-model="(row as ChecklistItemDraft).description"
              label="Check Description"
              :disabled="isLockedInUse"
              required
            />
            <FormSelect
              v-model="(row as ChecklistItemDraft).inspection_method"
              label="Inspection Method"
              :options="checklistInspectionMethodOptions"
              searchable
              :disabled="isLockedInUse"
              :teleport="true"
            />
            <FormSelect
              v-model="(row as ChecklistItemDraft).check_mode"
              label="Check Mode"
              :options="checkModeOptions"
              :disabled="isLockedInUse"
              :teleport="true"
            />
            <FormSelect
              v-if="(row as ChecklistItemDraft).check_mode === 'measured'"
              v-model="(row as ChecklistItemDraft).measurement_id"
              label="Measurement Unit"
              :options="inspectionMeasurementSelectOptions"
              searchable
              :disabled="isLockedInUse"
              :teleport="true"
              required
            />
            <FormInput
              v-if="(row as ChecklistItemDraft).check_mode === 'measured'"
              v-model="(row as ChecklistItemDraft).minimum_value"
              label="Minimum Passing Value"
              type="number"
              step="0.01"
              :disabled="isLockedInUse"
            />
            <FormInput
              v-if="(row as ChecklistItemDraft).check_mode === 'measured'"
              v-model="(row as ChecklistItemDraft).maximum_value"
              data-problem="item-maximum_value"
              label="Maximum Passing Value"
              type="number"
              step="0.01"
              :error="getMinMaxRangeError(row as ChecklistItemDraft)"
              :disabled="isLockedInUse"
            />
            <FormSelect
              v-if="(row as ChecklistItemDraft).check_mode === 'visual'"
              v-model="(row as ChecklistItemDraft).allowed_result"
              label="Allowed Pass Result"
              :options="allowedInspectionResultOptions"
              :disabled="isLockedInUse"
              :teleport="true"
            />
            <FormInput
              v-model="(row as ChecklistItemDraft).expected_result"
              label="Expected Passing Result"
              :disabled="isLockedInUse"
            />
          </div>
          <div class="checkbox-row">
            <FormCheckbox
              v-model="(row as ChecklistItemDraft).is_mandatory"
              label="Mandatory Criterion"
              description="Failing this check automatically fails the inspected line."
              :disabled="isLockedInUse"
            />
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
  gap: 8px;
}

.tabs-row {
  display: flex;
  align-items: center;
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

.expand-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.checkbox-row {
  display: flex;
  align-items: center;
}

.dynamic-head-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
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
}

.dynamic-head {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.dynamic-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.dynamic-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

@media (max-width: 1024px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3,
  .expand-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
