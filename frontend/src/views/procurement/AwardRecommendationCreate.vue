<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Award, ListChecks, MoreVertical, X, FileText, ChevronDown, ChevronRight } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/AppBreadcrumb.vue';
import AppButton from '../../components/AppButton.vue';
import BaseTabs, { type BaseTabItem } from '../../components/BaseTabs.vue';
import BaseAlert from '../../components/BaseAlert.vue';
import BaseBadge from '../../components/BaseBadge.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/BaseDropdownMenu.vue';
import SaveStateBadge from '../../components/SaveStateBadge.vue';
import FormInput from '../../components/FormInput.vue';
import FormSelect from '../../components/FormSelect.vue';
import FormRichText from '../../components/FormRichText.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/DynamicSubTable.vue';
import { useToast } from '../../composables/useToast';
import { entityOptions, currencyOptions, formatMoney } from './purchaseRequisitionData';
import {
  rfqsStore,
  supplierQuotationLinesStore,
  awardRecommendationsStore,
  awardRecommendationLinesStore,
  sourcingActivityLogsStore,
  awardBasisOptions,
  sourcingCommitteeOptions,
  type AwardBasis,
  type AwardStatus,
  getRfqById,
  getRfqLines,
  getRfqQuotations,
  getRfqEvaluations,
  getQuotationById,
  getQuotationLines,
  getAwardLines,
  getSupplierForRfqSupplier,
  generateAwardNumber
} from './sourcingData';
import { formatDisplayDate } from '../../utils/dateFormat';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const todayIso = () => new Date().toISOString().split('T')[0];

const editId = computed(() => (route.params.id ? Number(route.params.id) : null));
const isEditMode = computed(() => editId.value !== null);
const existing = computed(() =>
  editId.value ? awardRecommendationsStore.value.find((a) => a.id === editId.value) ?? null : null
);

const isSaved = ref(isEditMode.value);
const isDraftState = ref(
  Boolean(existing.value && existing.value.award_status_lookup_value_id === 'draft')
);
const activeTab = ref<'details' | 'lines'>('details');
const isJustificationOpen = ref(true);
const isNegotiationOpen = ref(!!existing.value?.negotiation_note);

const initialRfqId = route.query.rfqId ? String(route.query.rfqId) : '';
const initialEvalId = route.query.evalId ? String(route.query.evalId) : '';
const initialQuotationId = route.query.quotationId ? String(route.query.quotationId) : '';

const form = ref({
  rfq_id: existing.value ? String(existing.value.rfq_id) : initialRfqId,
  quotation_evaluation_id: existing.value ? String(existing.value.quotation_evaluation_id) : initialEvalId,
  award_basis_lookup_value_id: (existing.value?.award_basis_lookup_value_id ?? 'lowest_evaluated') as AwardBasis,
  entity_id: existing.value?.entity_id ?? 'ENT-SA',
  currency_id: existing.value?.currency_id ?? 'ETB',
  committee_id: existing.value?.committee_id ?? 'COM-33',
  negotiated_at: existing.value?.negotiated_at ?? '',
  negotiation_note: existing.value?.negotiation_note ?? '',
  justification: existing.value?.justification ?? ''
});

interface AwardLineDraft {
  id: number;
  supplier_quotation_line_id: string;
  _lastQlId?: string;
  awarded_quantity: number;
  awarded_unit_price: number;
  awarded_amount_display: string;
}

const lineRows = ref<AwardLineDraft[]>(
  editId.value
    ? getAwardLines(editId.value).map((l) => ({
        id: l.id,
        supplier_quotation_line_id: String(l.supplier_quotation_line_id),
        _lastQlId: String(l.supplier_quotation_line_id),
        awarded_quantity: l.awarded_quantity,
        awarded_unit_price: l.awarded_unit_price,
        awarded_amount_display: formatMoney(l.awarded_quantity * l.awarded_unit_price, existing.value?.currency_id ?? 'ETB')
      }))
    : []
);

const selectedRfqNum = computed(() => (form.value.rfq_id ? Number(form.value.rfq_id) : 0));
const selectedRfq = computed(() => (selectedRfqNum.value ? getRfqById(selectedRfqNum.value) : null));

const rfqOptions = computed(() =>
  rfqsStore.value.map((r) => ({ value: String(r.id), label: `${r.rfq_number} — ${r.title}` }))
);

const evaluationOptions = computed(() => {
  if (!selectedRfqNum.value) return [];
  return getRfqEvaluations(selectedRfqNum.value).map((e) => ({
    value: String(e.id),
    label: `${e.evaluation_number} (${e.stage_lookup_value_id} · ${e.evaluation_status_lookup_value_id})`
  }));
});

const selectedEvaluation = computed(() =>
  selectedRfqNum.value && form.value.quotation_evaluation_id
    ? getRfqEvaluations(selectedRfqNum.value).find(
        (e) => String(e.id) === String(form.value.quotation_evaluation_id)
      ) ?? null
    : null
);

const eligibleQuotationLines = computed(() => {
  if (!selectedRfqNum.value) return [];
  const rfqQuotes = getRfqQuotations(selectedRfqNum.value)
    .filter((q) => !['non_responsive', 'superseded', 'expired'].includes(q.quotation_status_lookup_value_id))
    .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));
  return rfqQuotes.flatMap((q) =>
    getQuotationLines(q.id).map((ql) => ({
      ql,
      quotation: q,
      supplier: getSupplierForRfqSupplier(q.rfq_supplier_id)
    }))
  );
});

const quotationLineOptions = computed(() =>
  eligibleQuotationLines.value.map(({ ql, quotation, supplier }) => ({
    value: String(ql.id),
    label: `${quotation.quotation_number} · ${supplier} — ${ql.description} (Qty ${ql.quoted_quantity} @ ${formatMoney(ql.unit_price, quotation.currency_id)})`
  }))
);

watch(
  () => form.value.rfq_id,
  (val) => {
    if (!isEditMode.value && val) {
      const idNum = Number(val);
      const rfqRec = getRfqById(idNum);
      if (rfqRec) {
        form.value.entity_id = rfqRec.entity_id;
        form.value.currency_id = rfqRec.currency_id;
      }
      const evals = getRfqEvaluations(idNum);
      const preferredEval =
        evals.find((e) => String(e.id) === initialEvalId) ??
        [...evals].reverse().find((e) => e.evaluation_status_lookup_value_id === 'approved') ??
        evals[evals.length - 1];
      form.value.quotation_evaluation_id = preferredEval ? String(preferredEval.id) : '';
      if (eligibleQuotationLines.value.length > 0 && lineRows.value.length === 0) {
        const matchedLines = initialQuotationId
          ? eligibleQuotationLines.value.filter((x) => String(x.quotation.id) === initialQuotationId)
          : [];
        const seedLines = matchedLines.length > 0 ? matchedLines : [eligibleQuotationLines.value[0]];
        form.value.currency_id = seedLines[0].quotation.currency_id;
        lineRows.value = seedLines.map((entry, idx) => ({
          id: Date.now() + idx,
          supplier_quotation_line_id: String(entry.ql.id),
          _lastQlId: String(entry.ql.id),
          awarded_quantity: entry.ql.quoted_quantity,
          awarded_unit_price: entry.ql.unit_price,
          awarded_amount_display: formatMoney(entry.ql.quoted_quantity * entry.ql.unit_price, entry.quotation.currency_id)
        }));
      }
    }
  },
  { immediate: !isEditMode.value && !!initialRfqId }
);

const onSelectQuotationLine = (row: AwardLineDraft) => {
  const ql = supplierQuotationLinesStore.value.find((x) => x.id === Number(row.supplier_quotation_line_id));
  if (ql) {
    row.awarded_quantity = ql.quoted_quantity;
    row.awarded_unit_price = ql.unit_price;
    const parentQuote = getQuotationById(ql.supplier_quotation_id);
    if (parentQuote) form.value.currency_id = parentQuote.currency_id;
  }
};

const totalAwardAmount = computed(() =>
  lineRows.value.reduce((sum, r) => sum + Number(r.awarded_quantity || 0) * Number(r.awarded_unit_price || 0), 0)
);

// Live comparison against RFQ internal estimate / budget ceiling
const awardEstimateExcess = computed(() => {
  const est = selectedRfq.value?.estimated_value ?? 0;
  if (est <= 0 || totalAwardAmount.value <= est) return null;
  const diff = totalAwardAmount.value - est;
  const pct = Number(((diff / est) * 100).toFixed(1));
  return { estimate: est, diff, pct };
});

// Schema check: SUM(awarded_quantity) per rfq_line_id <= RfqLine.quantity
const quantityCapViolations = computed(() => {
  if (!selectedRfqNum.value) return [];
  const totalsByRfqLine = new Map<number, number>();
  for (const r of lineRows.value) {
    const ql = supplierQuotationLinesStore.value.find((x) => x.id === Number(r.supplier_quotation_line_id));
    if (ql) {
      totalsByRfqLine.set(ql.rfq_line_id, (totalsByRfqLine.get(ql.rfq_line_id) || 0) + Number(r.awarded_quantity || 0));
    }
  }
  const issues: string[] = [];
  for (const rfqLine of getRfqLines(selectedRfqNum.value)) {
    const awarded = totalsByRfqLine.get(rfqLine.id) || 0;
    if (awarded > rfqLine.quantity) {
      issues.push(
        `RFQ Line #${rfqLine.line_number} (${rfqLine.description}): awarded ${awarded} exceeds requested quantity ${rfqLine.quantity}.`
      );
    }
  }
  return issues;
});

const isSplitAllocation = computed(() => {
  const suppliers = new Set<number>();
  for (const r of lineRows.value) {
    const ql = supplierQuotationLinesStore.value.find((x) => x.id === Number(r.supplier_quotation_line_id));
    const q = ql ? getQuotationById(ql.supplier_quotation_id) : null;
    if (q) suppliers.add(q.rfq_supplier_id);
  }
  return suppliers.size > 1;
});

const getRowAwardQtyError = (row: Record<string, any>): string | undefined => {
  if (!selectedRfqNum.value || !row.supplier_quotation_line_id) return undefined;
  const ql = supplierQuotationLinesStore.value.find((x) => x.id === Number(row.supplier_quotation_line_id));
  if (!ql) return undefined;
  const rfqLine = getRfqLines(selectedRfqNum.value).find((l) => l.id === ql.rfq_line_id);
  if (!rfqLine) return undefined;
  const totalForLine = lineRows.value.reduce((sum, r) => {
    const rQl = supplierQuotationLinesStore.value.find((x) => x.id === Number(r.supplier_quotation_line_id));
    return rQl && rQl.rfq_line_id === ql.rfq_line_id ? sum + Number(r.awarded_quantity || 0) : sum;
  }, 0);
  if (totalForLine > rfqLine.quantity) {
    return `Exceeds RFQ qty (${rfqLine.quantity})`;
  }
  return undefined;
};

const lineColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'supplier_quotation_line_id',
    label: 'Winning Quotation Line',
    type: 'select',
    options: quotationLineOptions.value,
    unique: true,
    placeholder: 'Select Quotation Line',
    searchable: true,
    minWidth: '300px'
  },
  {
    key: 'awarded_quantity',
    label: 'Awarded Qty',
    type: 'number',
    min: 0,
    error: getRowAwardQtyError,
    step: 1,
    minWidth: '120px'
  },
  { key: 'awarded_unit_price', label: 'Agreed Unit Price', type: 'number', min: 0, step: 1, minWidth: '140px' },
  { key: 'awarded_amount_display', label: 'Awarded Amount', type: 'readonly', minWidth: '140px' }
]);

const createDefaultLine = (): AwardLineDraft => ({
  id: Date.now() + Math.floor(Math.random() * 1000),
  supplier_quotation_line_id: '',
  _lastQlId: '',
  awarded_quantity: 1,
  awarded_unit_price: 0,
  awarded_amount_display: formatMoney(0, form.value.currency_id)
});

watch(
  [lineRows, () => form.value.currency_id],
  () => {
    lineRows.value.forEach((row) => {
      if (row.supplier_quotation_line_id !== row._lastQlId) {
        row._lastQlId = row.supplier_quotation_line_id;
        onSelectQuotationLine(row);
      }
      const amt = Number(row.awarded_quantity || 0) * Number(row.awarded_unit_price || 0);
      row.awarded_amount_display = formatMoney(amt, form.value.currency_id);
    });
  },
  { deep: true }
);

const formTabs = computed<BaseTabItem<'details' | 'lines'>[]>(() => [
  { id: 'details', label: 'Award Details', icon: Award },
  { id: 'lines', label: 'Awarded Lines', icon: ListChecks, count: lineRows.value.length }
]);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Award Recommendations', to: '/procurement/awards' },
  { label: isEditMode.value && existing.value ? `Edit ${existing.value.recommendation_number}` : 'Create Award Recommendation' }
]);

const errors = ref<Record<string, string>>({});

watch(
  [form, lineRows],
  () => {
    isSaved.value = false;
  },
  { deep: true }
);

const stripHtml = (val: string) =>
  (val || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

const persistAward = (targetStatus: AwardStatus) => {
  const e: Record<string, string> = {};
  if (!form.value.rfq_id) e.rfq_id = 'RFQ / Tender is required.';
  if (!form.value.quotation_evaluation_id) {
    e.quotation_evaluation_id = 'Quotation evaluation is required.';
  } else if (
    targetStatus !== 'draft' &&
    selectedEvaluation.value &&
    selectedEvaluation.value.evaluation_status_lookup_value_id !== 'approved'
  ) {
    e.quotation_evaluation_id = 'Finalise and approve the evaluation stage before submitting an award recommendation.';
  }
  if (
    targetStatus !== 'draft' &&
    form.value.award_basis_lookup_value_id !== 'lowest_evaluated' &&
    !stripHtml(form.value.justification)
  ) {
    e.justification = 'Justification is mandatory whenever the award basis is not Lowest Evaluated.';
  }
  errors.value = e;
  if (Object.keys(e).length > 0) {
    activeTab.value = 'details';
    isJustificationOpen.value = true;
    toast.error('Please fix the highlighted fields in Award Details.');
    return;
  }

  if (lineRows.value.length === 0 || lineRows.value.some((r) => !r.supplier_quotation_line_id)) {
    activeTab.value = 'lines';
    toast.error('Select at least one winning quotation line before saving.');
    return;
  }

  if (quantityCapViolations.value.length > 0) {
    activeTab.value = 'lines';
    toast.error(quantityCapViolations.value[0]);
    return;
  }

  const awId = editId.value ?? Date.now();
  const awNo = existing.value?.recommendation_number ?? generateAwardNumber();

  const payload = {
    id: awId,
    uuid: existing.value?.uuid ?? `awd-${awId}`,
    recommendation_number: awNo,
    justification: form.value.justification,
    negotiation_note: form.value.negotiation_note,
    negotiated_at: form.value.negotiated_at || null,
    recommended_at: existing.value?.recommended_at ?? todayIso(),
    approved_at: existing.value?.approved_at ?? null,
    award_basis_lookup_value_id: form.value.award_basis_lookup_value_id,
    rfq_id: Number(form.value.rfq_id),
    quotation_evaluation_id: Number(form.value.quotation_evaluation_id),
    entity_id: form.value.entity_id,
    currency_id: form.value.currency_id,
    committee_id: form.value.committee_id || null,
    document_id: existing.value?.document_id ?? `DOC-${awNo}`,
    award_status_lookup_value_id: targetStatus,
    state: existing.value?.state ?? ('active' as const)
  };

  if (isEditMode.value && existing.value) {
    const idx = awardRecommendationsStore.value.findIndex((a) => a.id === editId.value);
    if (idx !== -1) awardRecommendationsStore.value[idx] = payload;
  } else {
    awardRecommendationsStore.value.unshift(payload);
    const parentRfq = getRfqById(payload.rfq_id);
    sourcingActivityLogsStore.value.unshift({
      id: Date.now(),
      entityType: 'award',
      entityId: awId,
      actor: 'Hanna Girma',
      action:
        targetStatus === 'draft'
          ? `saved draft Award Recommendation ${awNo}.`
          : `submitted Award Recommendation ${awNo} for approval.`,
      timestamp: formatDisplayDate(todayIso()),
      linkLabel: parentRfq ? `Open ${parentRfq.rfq_number}` : undefined,
      linkTo: parentRfq ? `/procurement/rfqs/${parentRfq.id}` : undefined
    });
  }

  awardRecommendationLinesStore.value = awardRecommendationLinesStore.value.filter(
    (l) => l.award_recommendation_id !== awId
  );
  lineRows.value.forEach((r, idx) => {
    const qty = Number(r.awarded_quantity || 0);
    const price = Number(r.awarded_unit_price || 0);
    awardRecommendationLinesStore.value.push({
      id: r.id,
      uuid: `awdl-${awId}-${idx + 1}`,
      award_recommendation_id: awId,
      supplier_quotation_line_id: Number(r.supplier_quotation_line_id),
      awarded_quantity: qty,
      awarded_unit_price: price,
      awarded_amount: qty * price,
      converted_quantity: 0,
      state: 'active'
    });
  });

  isDraftState.value = targetStatus === 'draft';
  isSaved.value = true;
  toast.success(
    targetStatus === 'draft'
      ? `${awNo} saved as draft.`
      : `${awNo} submitted for award approval.`
  );
  router.push(`/procurement/awards/${awId}`);
};

const clearForm = () => {
  form.value = {
    rfq_id: '',
    quotation_evaluation_id: '',
    award_basis_lookup_value_id: 'lowest_evaluated',
    entity_id: 'ENT-SA',
    currency_id: 'ETB',
    committee_id: 'COM-33',
    negotiated_at: '',
    negotiation_note: '',
    justification: ''
  };
  lineRows.value = [];
  errors.value = {};
  isSaved.value = false;
  toast.info('Form cleared.');
};

const topMoreMenu: DropdownMenuItem[] = [
  {
    key: 'draft',
    label: 'Save as Draft',
    icon: FileText,
    onClick: () => persistAward('draft')
  }
];
</script>

<template>
  <div class="create-page">
    <!-- Transparent Canvas Top Bar WITH [⋮] Save as Draft (AWARD_STATUS includes draft) -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" :isDraft="isDraftState" />
        </template>
      </AppBreadcrumb>
      <div class="header-actions">
        <BaseDropdownMenu :items="topMoreMenu" minWidth="180px">
          <template #trigger="{ isOpen, toggle }">
            <AppButton variant="secondary-gray" size="md" :iconOnly="true" :active="isOpen" title="More Actions" @click.stop="toggle">
              <MoreVertical :size="18" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
        <AppButton variant="secondary-gray" size="sm" @click="clearForm">
          <template #icon-left><X :size="14" /></template>
          Clear Form
        </AppButton>
        <AppButton variant="primary" size="sm" @click="persistAward('submitted')">
          Submit
        </AppButton>
      </div>
    </div>

    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="formTabs" type="rounded" :showCount="true" />
    </div>

    <!-- TAB 1: Award Details -->
    <div v-if="activeTab === 'details'" class="form-stack">
      <div class="form-card">
        <div class="form-grid-3">
          <FormSelect v-model="form.entity_id" label="Entity" placeholder="Select Entity" :options="entityOptions" required />
          <FormSelect
            v-model="form.rfq_id"
            label="RFQ / Tender"
            placeholder="Select RFQ"
            :options="rfqOptions"
            :error="errors.rfq_id"
            required
          />
          <FormSelect
            v-model="form.quotation_evaluation_id"
            label="Quotation Evaluation"
            placeholder="Select Evaluation"
            :options="evaluationOptions"
            :error="errors.quotation_evaluation_id"
            required
          />
          <FormSelect
            v-model="form.award_basis_lookup_value_id"
            label="Award Basis"
            placeholder="Select Basis"
            :options="awardBasisOptions"
            required
          />
          <FormSelect
            v-model="form.committee_id"
            label="Review Committee"
            placeholder="Select Committee"
            :options="[{ value: '', label: 'Buyer Authority (No Committee)' }, ...sourcingCommitteeOptions]"
          />
          <FormSelect v-model="form.currency_id" label="Currency" placeholder="Select Currency" :options="currencyOptions" required />
          <FormInput v-model="form.negotiated_at" type="date" label="Negotiated Date" />
        </div>

        <BaseAlert
          v-if="awardEstimateExcess"
          type="subtle"
          status="warning"
          title="Award Value Exceeds RFQ Internal Estimate"
          :description="`Total recommended award (${formatMoney(totalAwardAmount, form.currency_id)}) exceeds ${selectedRfq?.rfq_number}'s internal estimate (${formatMoney(awardEstimateExcess.estimate, form.currency_id)}) by ${formatMoney(awardEstimateExcess.diff, form.currency_id)} (+${awardEstimateExcess.pct}%). Committee approval may require an Over Budget Policy Exception before PO commitment.`"
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">
              +<MoneyValue :value="formatMoney(awardEstimateExcess.diff, form.currency_id)" /> (+{{ awardEstimateExcess.pct }}%)
            </BaseBadge>
          </template>
        </BaseAlert>

        <BaseAlert
          v-if="form.award_basis_lookup_value_id !== 'lowest_evaluated'"
          type="subtle"
          status="info"
          title="Written Justification Mandatory"
          description="Because the selected award basis is not Lowest Evaluated, a comprehensive written justification is required below before committee submission."
        />
      </div>

      <!-- Collapsible Award Justification Accordion -->
      <div class="accordion-card">
        <div
          class="card-accordion-header"
          :class="{ 'is-collapsed': !isJustificationOpen }"
          @click="isJustificationOpen = !isJustificationOpen"
        >
          <span class="card-accordion-title">
            Award Justification
            <span v-if="form.award_basis_lookup_value_id !== 'lowest_evaluated'" class="req-star">*</span>
          </span>
          <ChevronDown v-if="isJustificationOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isJustificationOpen" class="card-accordion-body">
          <FormRichText
            v-model="form.justification"
            :max-length="5000"
            :error="errors.justification"
          />
        </div>
      </div>

      <!-- Collapsible Negotiation Summary Accordion -->
      <div class="accordion-card">
        <div
          class="card-accordion-header"
          :class="{ 'is-collapsed': !isNegotiationOpen }"
          @click="isNegotiationOpen = !isNegotiationOpen"
        >
          <span class="card-accordion-title">Negotiation Summary</span>
          <ChevronDown v-if="isNegotiationOpen" :size="16" class="header-chevron" />
          <ChevronRight v-else :size="16" class="header-chevron" />
        </div>
        <div v-show="isNegotiationOpen" class="card-accordion-body">
          <FormRichText v-model="form.negotiation_note" :max-length="5000" />
        </div>
      </div>
    </div>

    <!-- TAB 2: Awarded Lines (DynamicSubTable with Split-Award & Qty-Cap Guardrails) -->
    <div v-else-if="activeTab === 'lines'" class="subtable-card">
      <div class="subtable-header-row">
        <div class="subtable-heading">
          <h3 class="subtable-title">Awarded Line Items</h3>
          <p class="subtable-subtitle">
            Allocate winning supplier quantities and unit prices per RFQ line. Expand any row for tax and justification notes.
          </p>
        </div>
        <div class="subtable-stat-outline">
          <span class="subtable-stat-label">Award Total</span>
          <span class="subtable-stat-value tabular-nums">
            <MoneyValue :value="formatMoney(totalAwardAmount, form.currency_id)" />
          </span>
        </div>
      </div>

      <div
        v-if="awardEstimateExcess || isSplitAllocation"
        class="lines-alert-stack"
      >
        <BaseAlert
          v-if="awardEstimateExcess"
          type="subtle"
          status="warning"
          title="Award Value Exceeds RFQ Internal Estimate"
          :description="`Recommended award total (${formatMoney(totalAwardAmount, form.currency_id)}) exceeds ${selectedRfq?.rfq_number}'s internal estimate (${formatMoney(awardEstimateExcess.estimate, form.currency_id)}) by ${formatMoney(awardEstimateExcess.diff, form.currency_id)} (+${awardEstimateExcess.pct}%). An Over Budget Policy Exception may be required before PO commitment.`"
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">
              +<MoneyValue :value="formatMoney(awardEstimateExcess.diff, form.currency_id)" /> (+{{ awardEstimateExcess.pct }}%)
            </BaseBadge>
          </template>
        </BaseAlert>
        <BaseAlert
          v-if="isSplitAllocation && quantityCapViolations.length === 0"
          type="subtle"
          status="info"
          title="Split Award Detected"
          description="Multiple suppliers are allocated across this recommendation. Separate Purchase Orders will be generated per winning supplier upon approval."
        />
      </div>

      <DynamicSubTable
        v-model="lineRows"
        :columns="lineColumns"
        entityName="Awarded Line"
        entityNamePlural="Awarded Lines"
        :defaultInitialRow="true"
        :newRowFactory="createDefaultLine"
      >
        <template #expand-modal="{ row, getRowOptions }">
          <div class="modal-grid-2">
            <FormSelect
              v-model="row.supplier_quotation_line_id"
              label="Winning Quotation Line"
              placeholder="Select Quotation Line"
              :options="getRowOptions('supplier_quotation_line_id')"
              searchable
              required
              @update:modelValue="onSelectQuotationLine(row)"
            />
            <FormInput
              v-model.number="row.awarded_quantity"
              type="number"
              label="Awarded Quantity"
              :min="0"
              :error="getRowAwardQtyError(row)"
              required
            />
            <FormInput v-model.number="row.awarded_unit_price" type="number" label="Agreed Unit Price" :min="0" required />
            <FormInput
              :modelValue="formatMoney(Number(row.awarded_quantity || 0) * Number(row.awarded_unit_price || 0), form.currency_id)"
              label="Awarded Line Amount"
              disabled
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

.tabs-row {
  display: flex;
  align-items: center;
}

.form-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.subtable-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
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
  font-size: 16px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.subtable-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 14px);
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
  font-size: var(--qmt-font-size-xs, 12px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.subtable-stat-value {
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.lines-alert-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.card-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.card-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.card-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 14px);
  color: var(--alias-color-text-tertiary, #737373);
}

.form-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 20px;
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
}

.negotiation-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.rich-sub-label {
  margin: 0 0 8px;
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.accordion-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  overflow: hidden;
}

.card-accordion-header {
  padding: 18px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.card-accordion-header.is-collapsed {
  border-bottom: none;
}

.card-accordion-title {
  font-size: var(--qmt-font-size-md, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.req-star {
  color: var(--alias-color-icon-error, #e7000b);
}

.header-chevron {
  color: var(--alias-color-text-tertiary, #737373);
}

.card-accordion-body {
  padding: 20px 24px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

@media (max-width: 820px) {
  .form-grid-2,
  .form-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
