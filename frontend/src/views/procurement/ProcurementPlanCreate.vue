<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { X, ClipboardList, Layers, ChevronDown, ChevronRight, MoreVertical, Save, ArrowDownToLine } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/BaseTabs.vue';
import BaseAlert from '../../components/BaseAlert.vue';
import BaseBadge from '../../components/BaseBadge.vue';
import SaveStateBadge from '../../components/SaveStateBadge.vue';
import FormInput from '../../components/FormInput.vue';
import FormSelect from '../../components/FormSelect.vue';
import FormTextarea from '../../components/FormTextarea.vue';
import FormCheckbox from '../../components/FormCheckbox.vue';
import FormRichText from '../../components/FormRichText.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/DynamicSubTable.vue';
import PullPlanningNeedsModal from './PullPlanningNeedsModal.vue';
import { useToast } from '../../composables/useToast';
import { purchaseRequisitionsStore } from './purchaseRequisitionData';
import {
  getEligiblePlanningNeedLines,
  mapPlanningNeedToPlanLine,
  mapPrEntityToPlanEntityId,
  markPlanningNeedLinesLinkedToPlan,
  type ImportedPlanLinePayload
} from './planningNeedBridge';

import {
  procurementPlansStore,
  procurementPlanVersionsStore,
  procurementPlanLinesStore,
  type PlanPeriodType,
  type PlanStatus,
  planPeriodTypeOptions,
  fiscalYearOptions,
  currencyOptions,
  budgetOptions,
  unitOptions,
  entityOptions,
  productOptions,
  measurementOptions,
  categoryOptions,
  purchaseMethodOptions,
  organizationUnitOptions,
  locationOptions,
  budgetLineOptions,
  getBudgetCeiling,
  getBudgetLineCeiling,
  costCenterOptions,
  generatePlanNumber,
  getCurrentPlanVersion,
  getVersionLines,
  formatCurrencyETB
} from './procurementPlanData';

const router = useRouter();
const route = useRoute();
const { toast } = useToast();

const editingId = computed(() => (route.params.id ? Number(route.params.id) : null));
const revisingId = computed(() => (route.query.reviseId ? Number(route.query.reviseId) : null));
const isReviseMode = computed(() => Boolean(revisingId.value));
const isSaved = ref(false);
const isNotesOpen = ref(true);

const topMoreMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    onClick: () => handleSave('draft')
  }
]);

type TabId = 'details' | 'lines';
const activeTab = ref<TabId>('details');
const tabs = computed<BaseTabItem<TabId>[]>(() => [
  { id: 'details', label: 'Plan Details', icon: ClipboardList },
  { id: 'lines', label: 'Planned Items', icon: Layers, count: planLines.value.length }
]);

const fieldErrors = ref<{
  plan_number?: string;
  name?: string;
  period_start?: string;
  period_end?: string;
  revision_reason?: string;
}>({});

const form = ref({
  plan_number: generatePlanNumber(procurementPlansStore.value.map((p) => p.plan_number)),
  name: '',
  period_type_lookup_value_id: 'annual' as PlanPeriodType,
  fiscal_year_id: 'FY-2026',
  period_start: '2026-07-01',
  period_end: '2027-06-30',
  procurement_unit_id: '',
  entity_id: '2',
  currency_id: 'ETB',
  budget_id: '',
  plan_status_lookup_value_id: 'draft' as PlanStatus,
  notes: '',
  revision_reason: ''
});

interface PlanLineDraft {
  id?: number;
  carried_from_line_id: number | null;
  source_planning_need_line_id?: number | null;
  product_id: string;
  description: string;
  procurement_category_id: string;
  planned_quantity: number;
  estimated_unit_price: number;
  measurement_id: string;
  purchase_method_id: string;
  required_from: string;
  required_to: string;
  is_recurring: boolean;
  entity_id: string;
  organization_unit_id: string;
  location_id: string;
  budget_line_id: string;
  cost_center_dimension_id: string;
}

const createDefaultLine = (): PlanLineDraft => ({
  carried_from_line_id: null,
  source_planning_need_line_id: null,
  product_id: 'PROD-101',
  description: 'Fresh Roma Tomato — Grade A kitchen supply',
  procurement_category_id: '11',
  planned_quantity: 100,
  estimated_unit_price: 62,
  measurement_id: 'KG',
  purchase_method_id: '',
  required_from: form.value.period_start || '2026-07-01',
  required_to: form.value.period_end || '2027-06-30',
  is_recurring: false,
  entity_id: form.value.entity_id || '2',
  organization_unit_id: '12',
  location_id: 'LOC-MAIN',
  budget_line_id: 'BL-5100',
  cost_center_dimension_id: 'CC-FB-01'
});

const planLines = ref<PlanLineDraft[]>([createDefaultLine()]);
const hasTouchedDefaultLine = ref(false);
const showPullNeedsModal = ref(false);

const alreadyImportedNeedLineIds = computed(() =>
  planLines.value
    .map((l) => l.source_planning_need_line_id)
    .filter((id): id is number => typeof id === 'number')
);

const eligibleNeedCount = computed(
  () =>
    getEligiblePlanningNeedLines({
      planEntityId: form.value.entity_id,
      fiscalYearId: form.value.fiscal_year_id,
      excludeLineIds: alreadyImportedNeedLineIds.value
    }).length
);

const handleImportPlanningNeeds = (imported: ImportedPlanLinePayload[]) => {
  if (imported.length === 0) return;
  const mappedDrafts: PlanLineDraft[] = imported.map((item) => ({
    carried_from_line_id: null,
    source_planning_need_line_id: item.source_planning_need_line_id,
    product_id: item.product_id,
    description: item.description,
    procurement_category_id: item.procurement_category_id,
    planned_quantity: item.planned_quantity,
    estimated_unit_price: item.estimated_unit_price,
    measurement_id: item.measurement_id,
    purchase_method_id: item.purchase_method_id,
    required_from: item.required_from,
    required_to: item.required_to,
    is_recurring: item.is_recurring,
    entity_id: item.entity_id,
    organization_unit_id: item.organization_unit_id,
    location_id: item.location_id,
    budget_line_id: item.budget_line_id,
    cost_center_dimension_id: item.cost_center_dimension_id
  }));

  // Replace the single untouched placeholder row when importing the first batch
  if (
    !hasTouchedDefaultLine.value &&
    planLines.value.length === 1 &&
    !planLines.value[0].id &&
    !planLines.value[0].source_planning_need_line_id &&
    planLines.value[0].product_id === 'PROD-101' &&
    planLines.value[0].planned_quantity === 100
  ) {
    planLines.value = mappedDrafts;
  } else {
    planLines.value = [...planLines.value, ...mappedDrafts];
  }
  hasTouchedDefaultLine.value = true;
  toast.success(
    `Imported ${imported.length} line${imported.length === 1 ? '' : 's'} from approved Annual Planning Needs.`
  );
};

const lineColumns: DynamicTableColumn[] = [
  {
    key: 'product_id',
    label: 'Item / Product',
    type: 'select',
    options: productOptions,
    placeholder: 'Select Product',
    minWidth: '220px',
    tooltipTitle: 'Catalogued Product',
    tooltipDesc: 'Select a product from the catalog or choose Free-Text and enter a description in the row modal.'
  },
  {
    key: 'organization_unit_id',
    label: 'Department',
    type: 'select',
    options: organizationUnitOptions,
    placeholder: 'Select Department',
    minWidth: '190px',
    tooltipTitle: 'Department Planned For',
    tooltipDesc: 'Select the requesting department or leave Entity-Wide for shared corporate spend.'
  },
  {
    key: 'procurement_category_id',
    label: 'Category',
    type: 'select',
    options: categoryOptions,
    placeholder: 'Select Category',
    minWidth: '185px'
  },
  {
    key: 'planned_quantity',
    label: 'Planned Qty',
    type: 'number',
    min: 1,
    step: 1,
    minWidth: '120px'
  },
  {
    key: 'estimated_unit_price',
    label: 'Est. Unit Price',
    type: 'number',
    min: 0,
    step: 1,
    minWidth: '135px'
  }
];

const totalPlannedAmount = computed(() =>
  planLines.value.reduce(
    (sum, l) => sum + (Number(l.planned_quantity) || 0) * (Number(l.estimated_unit_price) || 0),
    0
  )
);

// ─── Live Pre-Submit Budget & Threshold Checks ──────────────────────────────
const budgetSelectOptions = computed(() =>
  budgetOptions.map((o) => {
    const cap = getBudgetCeiling(o.value);
    return cap !== null
      ? { value: o.value, label: `${o.label} (Limit: ${formatCurrencyETB(cap, form.value.currency_id)})` }
      : o;
  })
);

const budgetLineSelectOptions = computed(() =>
  budgetLineOptions.map((o) => {
    const cap = getBudgetLineCeiling(o.value);
    return cap !== null
      ? { value: o.value, label: `${o.label} (Avail: ${formatCurrencyETB(cap, form.value.currency_id)})` }
      : o;
  })
);

const linkedBudgetCeiling = computed(() => getBudgetCeiling(form.value.budget_id));

const isOverLinkedBudget = computed(
  () => linkedBudgetCeiling.value !== null && totalPlannedAmount.value > linkedBudgetCeiling.value
);

const linkedBudgetExcess = computed(() =>
  linkedBudgetCeiling.value !== null ? Math.max(0, totalPlannedAmount.value - linkedBudgetCeiling.value) : 0
);

const budgetLineBreaches = computed(() => {
  const totals = new Map<string, number>();
  for (const l of planLines.value) {
    if (!l.budget_line_id) continue;
    const amt = (Number(l.planned_quantity) || 0) * (Number(l.estimated_unit_price) || 0);
    totals.set(l.budget_line_id, (totals.get(l.budget_line_id) || 0) + amt);
  }
  const breaches: { budgetLineId: string; label: string; planned: number; ceiling: number; excess: number }[] = [];
  for (const [blId, planned] of totals.entries()) {
    const ceiling = getBudgetLineCeiling(blId);
    if (ceiling !== null && planned > ceiling) {
      const label = budgetLineOptions.find((o) => o.value === blId)?.label ?? blId;
      breaches.push({ budgetLineId: blId, label, planned, ceiling, excess: planned - ceiling });
    }
  }
  return breaches;
});

const getRowBudgetAlert = (row: PlanLineDraft): { status: 'warning' | 'info'; title: string; badge: string; desc: string } | null => {
  const rowAmt = (Number(row.planned_quantity) || 0) * (Number(row.estimated_unit_price) || 0);
  if (row.budget_line_id) {
    const ceiling = getBudgetLineCeiling(row.budget_line_id);
    if (ceiling !== null) {
      const totalForBl = planLines.value
        .filter((l) => l.budget_line_id === row.budget_line_id)
        .reduce((s, l) => s + (Number(l.planned_quantity) || 0) * (Number(l.estimated_unit_price) || 0), 0);
      if (totalForBl > ceiling) {
        return {
          status: 'warning',
          title: 'Budget Line Ceiling Exceeded',
          badge: `+${formatCurrencyETB(totalForBl - ceiling, form.value.currency_id)} Over`,
          desc: `Planned spend charged to ${row.budget_line_id} totals ${formatCurrencyETB(totalForBl, form.value.currency_id)} against available allocation ${formatCurrencyETB(ceiling, form.value.currency_id)} (this line: ${formatCurrencyETB(rowAmt, form.value.currency_id)}).`
        };
      }
    }
  }
  return null;
};

const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  const label = isReviseMode.value
    ? `Raise Revision (${form.value.plan_number})`
    : editingId.value
      ? `Edit ${form.value.plan_number}`
      : 'Create Procurement Plan';
  return [
    { label: 'Procurement Plans', to: '/procurement/plans' },
    { label }
  ];
});

watch(
  [form, planLines],
  () => {
    isSaved.value = false;
  },
  { deep: true }
);

const isDraftState = computed(() => form.value.plan_status_lookup_value_id === 'draft');

const loadPlanIntoForm = (planId: number, asRevision: boolean) => {
  const existing = procurementPlansStore.value.find((p) => p.id === planId);
  if (!existing) return;

  form.value = {
    plan_number: existing.plan_number,
    name: existing.name,
    period_type_lookup_value_id: existing.period_type_lookup_value_id,
    fiscal_year_id: existing.fiscal_year_id,
    period_start: existing.period_start,
    period_end: existing.period_end,
    procurement_unit_id: existing.procurement_unit_id ? String(existing.procurement_unit_id) : '',
    entity_id: String(existing.entity_id),
    currency_id: existing.currency_id,
    budget_id: existing.budget_id || '',
    plan_status_lookup_value_id: asRevision ? 'revised' : existing.plan_status_lookup_value_id,
    notes: existing.notes || '',
    revision_reason: ''
  };

  const currentVer = getCurrentPlanVersion(existing.id);
  if (currentVer) {
    const existingLines = getVersionLines(currentVer.id);
    if (existingLines.length > 0) {
      planLines.value = existingLines.map((l) => ({
        id: asRevision ? undefined : l.id,
        carried_from_line_id: asRevision ? l.id : l.carried_from_line_id,
        product_id: l.product_id || '',
        description: l.description,
        procurement_category_id: String(l.procurement_category_id),
        planned_quantity: l.planned_quantity,
        estimated_unit_price: l.estimated_unit_price,
        measurement_id: l.measurement_id || 'PCS',
        purchase_method_id: l.purchase_method_id ? String(l.purchase_method_id) : '',
        required_from: l.required_from,
        required_to: l.required_to,
        is_recurring: l.is_recurring,
        entity_id: String(l.entity_id || existing.entity_id),
        organization_unit_id: l.organization_unit_id || '',
        location_id: l.location_id || '',
        budget_line_id: l.budget_line_id || '',
        cost_center_dimension_id: l.cost_center_dimension_id || ''
      }));
    }
  }
  nextTick(() => {
    isSaved.value = !asRevision;
  });
};

onMounted(() => {
  if (revisingId.value) {
    loadPlanIntoForm(revisingId.value, true);
  } else if (editingId.value) {
    const existing = procurementPlansStore.value.find((p) => p.id === editingId.value);
    if (existing && !['draft', 'returned'].includes(existing.plan_status_lookup_value_id)) {
      toast.info(`${existing.plan_number} cannot be edited in place — switched to Raise Revision.`);
      router.replace({ path: '/procurement/plans/create', query: { reviseId: String(existing.id) } });
      loadPlanIntoForm(existing.id, true);
      return;
    }
    loadPlanIntoForm(editingId.value, false);
  } else {
    if (typeof route.query.name === 'string') {
      form.value.name = route.query.name;
    }
    if (typeof route.query.period_type === 'string') {
      form.value.period_type_lookup_value_id = route.query.period_type as PlanPeriodType;
    }
    if (typeof route.query.fiscal_year_id === 'string') {
      form.value.fiscal_year_id = route.query.fiscal_year_id;
    }
    if (typeof route.query.period_start === 'string') {
      form.value.period_start = route.query.period_start;
    }
    if (typeof route.query.period_end === 'string') {
      form.value.period_end = route.query.period_end;
    }
    if (route.query.fromPlanningNeedId) {
      const prId = Number(route.query.fromPlanningNeedId);
      const sourcePr = purchaseRequisitionsStore.value.find((r) => r.id === prId);
      if (sourcePr) {
        form.value.entity_id = mapPrEntityToPlanEntityId(sourcePr.entity_id);
        form.value.fiscal_year_id = sourcePr.fiscal_year_id;
        form.value.currency_id = sourcePr.currency_id || 'ETB';
        const candidates = getEligiblePlanningNeedLines({ onlyPrId: prId });
        if (candidates.length > 0) {
          const imported = candidates.map((c) =>
            mapPlanningNeedToPlanLine(c, {
              periodStart: form.value.period_start,
              periodEnd: form.value.period_end,
              fallbackEntityId: form.value.entity_id
            })
          );
          handleImportPlanningNeeds(imported);
        }
      }
    }
  }
});

const clearForm = () => {
  form.value = {
    plan_number: generatePlanNumber(procurementPlansStore.value.map((p) => p.plan_number)),
    name: '',
    period_type_lookup_value_id: 'annual',
    fiscal_year_id: 'FY-2026',
    period_start: '2026-07-01',
    period_end: '2027-06-30',
    procurement_unit_id: '',
    entity_id: '2',
    currency_id: 'ETB',
    budget_id: '',
    plan_status_lookup_value_id: 'draft',
    notes: '',
    revision_reason: ''
  };
  planLines.value = [createDefaultLine()];
  fieldErrors.value = {};
  isSaved.value = false;
  toast.info('Form cleared.');
};

const validateForm = (): boolean => {
  fieldErrors.value = {};
  if (!form.value.name.trim()) {
    fieldErrors.value.name = 'Plan name is required.';
  }
  if (!form.value.period_start) {
    fieldErrors.value.period_start = 'Period start date is required.';
  }
  if (!form.value.period_end) {
    fieldErrors.value.period_end = 'Period end date is required.';
  } else if (form.value.period_start && form.value.period_end < form.value.period_start) {
    fieldErrors.value.period_end = 'Period end must be on or after period start.';
  }
  if (isReviseMode.value && !form.value.revision_reason.trim()) {
    fieldErrors.value.revision_reason = 'Revision reason is required when raising a new version.';
  }
  if (Object.keys(fieldErrors.value).length > 0) {
    activeTab.value = 'details';
    toast.error('Please resolve the highlighted required fields.');
    return false;
  }
  if (planLines.value.length === 0) {
    activeTab.value = 'lines';
    toast.error('At least one planned item line is required.');
    return false;
  }
  const missingFreeText = planLines.value.some((l) => !l.product_id && !l.description.trim());
  if (missingFreeText) {
    activeTab.value = 'lines';
    toast.error('Free-text items without a catalogued product require a description.');
    return false;
  }
  return true;
};

const persistLinesForVersion = (versionId: number) => {
  const existingStoreSnapshot = procurementPlanLinesStore.value.slice();
  procurementPlanLinesStore.value = procurementPlanLinesStore.value.filter(
    (l) => l.procurement_plan_version_id !== versionId
  );

  let nextLineId = Math.max(0, ...existingStoreSnapshot.map((l) => l.id)) + 1;
  const linkedNeedUpdates: Array<{ prLineId: number; planLineRef: string }> = [];

  planLines.value.forEach((line, idx) => {
    const priorLine = line.carried_from_line_id
      ? existingStoreSnapshot.find((l) => l.id === line.carried_from_line_id)
      : line.id
        ? existingStoreSnapshot.find((l) => l.id === line.id)
        : undefined;
    const qty = Number(line.planned_quantity) || 0;
    const price = Number(line.estimated_unit_price) || 0;
    const prodLabel =
      productOptions.find((p) => p.value === line.product_id)?.label.split(' (')[0] ||
      'Free-Text Item';
    const catLabel =
      categoryOptions.find((c) => c.value === line.procurement_category_id)?.label.split(' (')[0] ||
      'General';
    const methodLabel =
      purchaseMethodOptions.find((m) => m.value === line.purchase_method_id)?.label.split(' (')[0] ||
      'Decide Later';
    const orgLabel =
      organizationUnitOptions.find((o) => o.value === line.organization_unit_id)?.label ||
      'Entity-Wide';
    const locLabel =
      locationOptions.find((loc) => loc.value === line.location_id)?.label ||
      'Default Receiving Store';

    procurementPlanLinesStore.value.push({
      id: nextLineId,
      uuid: `ppl-${nextLineId}-${Date.now()}`,
      procurement_plan_version_id: versionId,
      line_number: idx + 1,
      description: line.description || prodLabel,
      planned_quantity: qty,
      estimated_unit_price: price,
      estimated_amount: qty * price,
      requisitioned_quantity: priorLine ? priorLine.requisitioned_quantity : 0,
      ordered_quantity: priorLine ? priorLine.ordered_quantity : 0,
      received_quantity: priorLine ? priorLine.received_quantity : 0,
      actual_amount: priorLine ? priorLine.actual_amount : 0,
      required_from: line.required_from || form.value.period_start,
      required_to: line.required_to || form.value.period_end,
      is_recurring: Boolean(line.is_recurring),
      decision_note: '',
      carried_from_line_id: line.carried_from_line_id,
      procurement_category_id: Number(line.procurement_category_id) || 10,
      category_name: catLabel,
      purchase_method_id: line.purchase_method_id ? Number(line.purchase_method_id) : null,
      purchase_method_name: methodLabel,
      tenant_id: 1,
      entity_id: Number(line.entity_id) || Number(form.value.entity_id) || 2,
      organization_unit_id: line.organization_unit_id || null,
      organization_unit_name: orgLabel,
      product_id: line.product_id || null,
      product_name: prodLabel,
      measurement_id: line.measurement_id || 'PCS',
      location_id: line.location_id || null,
      location_name: locLabel,
      budget_line_id: line.budget_line_id || null,
      cost_center_dimension_id: line.cost_center_dimension_id || null,
      plan_line_status_lookup_value_id: 'pending',
      user_id: 10,
      state: 'active'
    });
    if (line.source_planning_need_line_id) {
      linkedNeedUpdates.push({
        prLineId: line.source_planning_need_line_id,
        planLineRef: `${form.value.plan_number} · L${idx + 1}`
      });
    }
    nextLineId += 1;
  });

  markPlanningNeedLinesLinkedToPlan(linkedNeedUpdates);
};

const handleSave = (targetStatus: PlanStatus = 'submitted') => {
  if (!validateForm()) return;
  form.value.plan_status_lookup_value_id = isReviseMode.value ? 'revised' : targetStatus;

  const unitLabel =
    unitOptions.find((u) => u.value === form.value.procurement_unit_id)?.label.split(' (')[0] ||
    'Whole Entity (Shared)';
  const entityLabel =
    entityOptions.find((e) => e.value === form.value.entity_id)?.label || 'Sheraton Ethiopia';
  const budgetLabel =
    budgetOptions.find((b) => b.value === form.value.budget_id)?.label || 'No Linked Budget';
  const today = new Date().toISOString().split('T')[0];

  if (isReviseMode.value && revisingId.value) {
    const plan = procurementPlansStore.value.find((p) => p.id === revisingId.value);
    if (plan) {
      plan.plan_status_lookup_value_id = 'revised';
      plan.notes = form.value.notes;

      const currentVer = getCurrentPlanVersion(plan.id);
      if (currentVer) {
        currentVer.superseded_at = today;
      }
      const nextVerNum = currentVer ? currentVer.version_number + 1 : 0;
      const nextVerId = Math.max(0, ...procurementPlanVersionsStore.value.map((v) => v.id)) + 1;

      procurementPlanVersionsStore.value.push({
        id: nextVerId,
        uuid: `ppv-${nextVerId}-rev`,
        procurement_plan_id: plan.id,
        version_number: nextVerNum,
        reason: form.value.revision_reason,
        revised_at: today,
        superseded_at: null,
        document_id: `DOC-PP-${plan.id}-V${nextVerNum}`,
        revised_by: 'Marta Tadesse',
        plan_version_status_lookup_value_id: 'submitted',
        user_id: 10,
        state: 'active'
      });

      persistLinesForVersion(nextVerId);
      isSaved.value = true;
      toast.success(`Revision v${nextVerNum} raised for ${plan.plan_number}.`);
      router.push(`/procurement/plans/${plan.id}`);
      return;
    }
  } else if (editingId.value) {
    const plan = procurementPlansStore.value.find((p) => p.id === editingId.value);
    if (plan) {
      plan.plan_number = form.value.plan_number;
      plan.name = form.value.name;
      plan.period_type_lookup_value_id = form.value.period_type_lookup_value_id;
      plan.fiscal_year_id = form.value.fiscal_year_id;
      plan.period_start = form.value.period_start;
      plan.period_end = form.value.period_end;
      plan.procurement_unit_id = form.value.procurement_unit_id
        ? Number(form.value.procurement_unit_id)
        : null;
      plan.procurement_unit_name = unitLabel;
      plan.entity_id = Number(form.value.entity_id) || 2;
      plan.entity_name = entityLabel;
      plan.currency_id = form.value.currency_id;
      plan.budget_id = form.value.budget_id || null;
      plan.budget_name = budgetLabel;
      plan.plan_status_lookup_value_id = targetStatus;
      plan.notes = form.value.notes;

      const currentVer = getCurrentPlanVersion(plan.id);
      if (currentVer) {
        persistLinesForVersion(currentVer.id);
      }
      isSaved.value = true;
      toast.success(
        targetStatus === 'draft'
          ? `Procurement plan ${plan.plan_number} saved as draft.`
          : `Procurement plan ${plan.plan_number} submitted for approval.`
      );
      router.push(`/procurement/plans/${plan.id}`);
      return;
    }
  } else {
    const nextPlanId = Math.max(0, ...procurementPlansStore.value.map((p) => p.id)) + 1;
    procurementPlansStore.value.unshift({
      id: nextPlanId,
      uuid: `pp-${nextPlanId}-created`,
      plan_number: form.value.plan_number,
      name: form.value.name,
      period_start: form.value.period_start,
      period_end: form.value.period_end,
      approved_at: null,
      notes: form.value.notes,
      period_type_lookup_value_id: form.value.period_type_lookup_value_id,
      procurement_unit_id: form.value.procurement_unit_id
        ? Number(form.value.procurement_unit_id)
        : null,
      procurement_unit_name: unitLabel,
      tenant_id: 1,
      entity_id: Number(form.value.entity_id) || 2,
      entity_name: entityLabel,
      currency_id: form.value.currency_id,
      fiscal_year_id: form.value.fiscal_year_id,
      budget_id: form.value.budget_id || null,
      budget_name: budgetLabel,
      document_id: `DOC-PP-${nextPlanId}`,
      plan_status_lookup_value_id: targetStatus,
      user_id: 10,
      state: 'active'
    });

    const nextVerId = Math.max(0, ...procurementPlanVersionsStore.value.map((v) => v.id)) + 1;
    procurementPlanVersionsStore.value.push({
      id: nextVerId,
      uuid: `ppv-${nextVerId}-v0`,
      procurement_plan_id: nextPlanId,
      version_number: 0,
      reason: null,
      revised_at: today,
      superseded_at: null,
      document_id: `DOC-PP-${nextPlanId}-V0`,
      revised_by: 'Marta Tadesse',
      plan_version_status_lookup_value_id: 'submitted',
      user_id: 10,
      state: 'active'
    });

    persistLinesForVersion(nextVerId);
    isSaved.value = true;
    toast.success(
      targetStatus === 'draft'
        ? `Procurement plan ${form.value.plan_number} saved as draft.`
        : `Procurement plan ${form.value.plan_number} submitted for approval.`
    );
    router.push(`/procurement/plans/${nextPlanId}`);
    return;
  }

  router.push('/procurement/plans');
};
</script>

<template>
  <div class="plan-create-page">
    <!-- Top Bar directly on transparent canvas -->
    <div class="create-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraftState" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <BaseDropdownMenu v-if="!isReviseMode" :items="topMoreMenuItems" minWidth="180px">
          <template #trigger="{ isOpen, toggle }">
            <AppButton
              variant="secondary-gray"
              size="sm"
              :iconOnly="true"
              :active="isOpen"
              title="More actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <AppButton variant="secondary-gray" size="sm" @click="clearForm">
          <template #icon-left><X :size="14" /></template>
          Clear Form
        </AppButton>
        <AppButton variant="primary" size="sm" data-tour="plan-submit" @click="handleSave('submitted')">
          Submit
        </AppButton>
      </div>
    </div>

    <!-- Primary Pill Capsule Tabs -->
    <div class="tabs-header-wrap" data-tour="plan-tabs">
      <BaseTabs v-model="activeTab" :tabs="tabs" />
    </div>

    <!-- TAB 1: PLAN DETAILS -->
    <div v-show="activeTab === 'details'" class="tab-panel-stack">
      <!-- Revision Reason Card (Only when raising a new ProcurementPlanVersion) -->
      <div v-if="isReviseMode" class="clean-card form-card-body">
        <div class="form-grid-3">
          <FormInput
            v-model="form.revision_reason"
            label="Revision Reason"
            :error="fieldErrors.revision_reason"
            required
          />
        </div>
      </div>

      <!-- Master Plan Parameters Card -->
      <div class="clean-card form-card-body" data-tour="plan-master">
        <div class="form-grid-3">
          <FormInput
            v-model="form.name"
            label="Plan Name"
            :error="fieldErrors.name"
            required
          />
          <FormSelect
            v-model="form.entity_id"
            label="Owning Entity"
            :options="entityOptions"
            placeholder="Select Entity"
            required
          />
          <FormSelect
            v-model="form.procurement_unit_id"
            label="Owning Procurement Unit"
            :options="unitOptions"
            placeholder="Select Unit"
          />
        </div>

        <div class="card-row-divider"></div>

        <div class="form-grid-3">
          <FormSelect
            v-model="form.fiscal_year_id"
            label="Fiscal Year"
            :options="fiscalYearOptions"
            placeholder="Select Year"
            required
          />
          <FormSelect
            v-model="form.budget_id"
            label="Accounting Budget"
            :options="budgetSelectOptions"
            placeholder="Select Budget"
          />
          <FormSelect
            v-model="form.currency_id"
            label="Currency"
            :options="currencyOptions"
            placeholder="Select Currency"
            required
          />
        </div>

        <div class="card-row-divider"></div>

        <div class="form-grid-3">
          <FormSelect
            v-model="form.period_type_lookup_value_id"
            label="Period Type"
            :options="planPeriodTypeOptions"
            placeholder="Select Type"
            required
          />
          <FormInput
            v-model="form.period_start"
            type="date"
            label="Effective Period Start"
            :error="fieldErrors.period_start"
            required
          />
          <FormInput
            v-model="form.period_end"
            type="date"
            label="Effective Period End"
            :error="fieldErrors.period_end"
            required
          />
        </div>

        <BaseAlert
          v-if="isOverLinkedBudget"
          type="subtle"
          status="warning"
          title="Planned Spend Exceeds Linked Accounting Budget"
          :description="`Total planned items (${formatCurrencyETB(totalPlannedAmount, form.value.currency_id)}) exceed ${form.budget_id}'s fiscal ceiling (${formatCurrencyETB(linkedBudgetCeiling!, form.value.currency_id)}). You can still submit for budget review, or trim lines on Planned Items.`"
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">
              +{{ formatCurrencyETB(linkedBudgetExcess, form.value.currency_id) }} Over
            </BaseBadge>
          </template>
        </BaseAlert>
      </div>

      <!-- Dedicated Collapsible Notes Card (4px icon gap + header bottom border) -->
      <div class="clean-card accordion-card">
        <div
          class="card-accordion-header"
          :class="{ 'is-collapsed': !isNotesOpen }"
          @click="isNotesOpen = !isNotesOpen"
        >
          <span class="card-accordion-title">Planning Notes & Guidelines</span>
          <ChevronDown v-if="isNotesOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>

        <div v-show="isNotesOpen" class="card-accordion-body">
          <FormRichText
            v-model="form.notes"
            :max-length="5000"
          />
        </div>
      </div>
    </div>

    <!-- TAB 2: PLANNED ITEMS (ProcurementPlanVersionLine) -->
    <div v-show="activeTab === 'lines'" class="tab-panel-stack">
      <div class="clean-card subtable-card-container">
        <div class="subtable-summary-bar">
          <div>
            <h3 class="subtable-heading">Planned Items</h3>
            <p class="subtable-subheading">
              Enter planned items by department below, pull approved annual planning needs, or expand any row for dates, location, and budget line.
            </p>
          </div>
          <div class="subtable-header-actions">
            <AppButton
              variant="secondary-gray"
              size="sm"
              data-tour="plan-pull-needs"
              @click="showPullNeedsModal = true"
            >
              <template #icon-left><ArrowDownToLine :size="14" /></template>
              Pull from Planning Needs{{ eligibleNeedCount > 0 ? ` (${eligibleNeedCount})` : '' }}
            </AppButton>
            <div class="total-badge-box">
              <span class="total-label">Estimated Total:</span>
              <span class="total-value">{{ formatCurrencyETB(totalPlannedAmount, form.currency_id) }}</span>
              <BaseBadge
                v-if="isOverLinkedBudget || budgetLineBreaches.length > 0"
                color="warning"
                size="sm"
              >
                Over Budget
              </BaseBadge>
              <BaseBadge
                v-else-if="linkedBudgetCeiling !== null && totalPlannedAmount > 0"
                color="success"
                size="sm"
              >
                Within Budget
              </BaseBadge>
            </div>
          </div>
        </div>

        <div
          v-if="isOverLinkedBudget || budgetLineBreaches.length > 0"
          class="live-alert-stack"
        >
          <BaseAlert
            v-if="isOverLinkedBudget"
            type="subtle"
            status="warning"
            title="Plan Total Exceeds Linked Accounting Budget"
            :description="`Planned items total ${formatCurrencyETB(totalPlannedAmount, form.currency_id)} against ${form.budget_id} ceiling of ${formatCurrencyETB(linkedBudgetCeiling!, form.currency_id)}. You may still submit for Finance budget review or adjust planned quantities.`"
          >
            <template #title-badge>
              <BaseBadge color="warning" size="sm">
                +{{ formatCurrencyETB(linkedBudgetExcess, form.currency_id) }} Over
              </BaseBadge>
            </template>
          </BaseAlert>

          <BaseAlert
            v-if="budgetLineBreaches.length > 0"
            type="subtle"
            status="warning"
            title="Budget Line Allocation Exceeded"
            :description="`${budgetLineBreaches[0].label}: planned ${formatCurrencyETB(budgetLineBreaches[0].planned, form.currency_id)} exceeds available allocation ${formatCurrencyETB(budgetLineBreaches[0].ceiling, form.currency_id)}${budgetLineBreaches.length > 1 ? ` (+${budgetLineBreaches.length - 1} more budget line${budgetLineBreaches.length > 2 ? 's' : ''})` : ''}.`"
          >
            <template #title-badge>
              <BaseBadge color="warning" size="sm">
                +{{ formatCurrencyETB(budgetLineBreaches[0].excess, form.currency_id) }} Over
              </BaseBadge>
            </template>
          </BaseAlert>
        </div>

        <DynamicSubTable
          data-tour="plan-lines"
          v-model="planLines"
          :columns="lineColumns"
          entityName="Planned Item"
          entityNamePlural="Planned Items"
          :defaultInitialRow="true"
          :newRowFactory="createDefaultLine"
        >
          <template #expand-modal="{ row }">
            <div class="modal-expand-grid">
              <div class="form-grid-2">
                <FormSelect
                  v-model="row.product_id"
                  label="Item / Product"
                  :options="productOptions"
                  placeholder="Select Product"
                  :searchable="true"
                />
                <FormSelect
                  v-model="row.procurement_category_id"
                  label="Category"
                  :options="categoryOptions"
                  placeholder="Select Category"
                  :searchable="true"
                  required
                />
              </div>

              <div class="form-grid-2">
                <FormInput
                  v-model.number="row.planned_quantity"
                  type="number"
                  label="Planned Qty"
                  required
                />
                <FormInput
                  v-model.number="row.estimated_unit_price"
                  type="number"
                  label="Est. Unit Price"
                  required
                />
              </div>

              <div class="form-grid-2">
                <FormSelect
                  v-model="row.entity_id"
                  label="Entity Planned For"
                  :options="entityOptions"
                  placeholder="Select Entity"
                  required
                />
                <FormSelect
                  v-model="row.organization_unit_id"
                  label="Department Planned For"
                  :options="organizationUnitOptions"
                  placeholder="Select Department"
                />
              </div>

              <div class="form-grid-2">
                <FormSelect
                  v-model="row.measurement_id"
                  label="Measurement Unit"
                  :options="measurementOptions"
                  placeholder="Select Unit"
                />
                <FormSelect
                  v-model="row.purchase_method_id"
                  label="Planned Purchase Method"
                  :options="purchaseMethodOptions"
                  placeholder="Select Method"
                />
              </div>

              <div class="form-grid-2">
                <FormInput
                  v-model="row.required_from"
                  type="date"
                  label="Required From"
                />
                <FormInput
                  v-model="row.required_to"
                  type="date"
                  label="Required To"
                />
              </div>

              <div class="form-grid-2">
                <FormSelect
                  v-model="row.location_id"
                  label="Delivery Location"
                  :options="locationOptions"
                  placeholder="Select Location"
                />
                <FormSelect
                  v-model="row.budget_line_id"
                  label="Budget Line"
                  :options="budgetLineSelectOptions"
                  placeholder="Select Budget Line"
                />
              </div>

              <BaseAlert
                v-if="getRowBudgetAlert(row)"
                type="subtle"
                :status="getRowBudgetAlert(row)!.status"
                :title="getRowBudgetAlert(row)!.title"
                :description="getRowBudgetAlert(row)!.desc"
              >
                <template #title-badge>
                  <BaseBadge :color="getRowBudgetAlert(row)!.status === 'warning' ? 'warning' : 'blue'" size="sm">
                    {{ getRowBudgetAlert(row)!.badge }}
                  </BaseBadge>
                </template>
              </BaseAlert>

              <div class="form-grid-2">
                <FormSelect
                  v-model="row.cost_center_dimension_id"
                  label="Cost Center"
                  :options="costCenterOptions"
                  placeholder="Select Cost Center"
                />
              </div>

              <div class="modal-checkbox-grid">
                <FormCheckbox
                  v-model="row.is_recurring"
                  label="Recurring Purchase"
                  description="Item is bought repeatedly throughout the plan coverage period."
                />
              </div>

              <FormTextarea
                v-model="row.description"
                label="Item Description"
                placeholder="Specification or free-text item description..."
                hint="Required when no catalogued product is selected."
                :rows="3"
                :required="!row.product_id"
              />
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>

    <PullPlanningNeedsModal
      v-model:show="showPullNeedsModal"
      :entityId="form.entity_id"
      :fiscalYearId="form.fiscal_year_id"
      :currencyId="form.currency_id"
      :periodStart="form.period_start"
      :periodEnd="form.period_end"
      :alreadyImportedLineIds="alreadyImportedNeedLineIds"
      @import="handleImportPlanningNeeds"
    />
  </div>
</template>

<style scoped>
.plan-create-page {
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

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tabs-header-wrap {
  display: flex;
  align-items: center;
}

.tab-panel-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.clean-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
}

.form-card-body {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.card-row-divider {
  height: 1px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  width: 100%;
}

/* Collapsible Accordion Card */
.accordion-card {
  overflow: hidden;
}

.card-accordion-header {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 4px;
  padding: 16px 24px;
  cursor: pointer;
  user-select: none;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  transition: background-color 0.15s ease;
}

.card-accordion-header.is-collapsed {
  border-bottom: none;
}

.card-accordion-header:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.card-accordion-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.header-chevron {
  color: var(--alias-color-text-tertiary, #737373);
  flex-shrink: 0;
}

.card-accordion-body {
  padding: 20px 24px 24px;
}

/* DynamicSubTable Container (24px inset padding) */
.subtable-card-container {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.live-alert-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.subtable-summary-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.subtable-heading {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.subtable-subheading {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.total-badge-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
}

.total-label {
  font-size: 12.5px;
  color: var(--alias-color-text-tertiary, #737373);
}

.total-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.modal-expand-grid {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.modal-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 16px;
  padding-top: 12px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

@media (max-width: 960px) {
  .form-grid-2,
  .form-grid-3,
  .modal-checkbox-grid {
    grid-template-columns: 1fr;
  }
}
</style>
