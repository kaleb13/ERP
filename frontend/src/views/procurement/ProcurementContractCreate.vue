<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  MoreVertical,
  Save,
  FileText,
  List,
  Flag,
  BookOpen,
  PenTool,
  RotateCcw
} from 'lucide-vue-next';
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
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormClearUndoButton from '../../components/common/forms/FormClearUndoButton.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormCheckboxCard from '../../components/common/forms/FormCheckboxCard.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import {
  procurementContractsStore,
  procurementClausesStore,
  type ProcurementContractRecord,
  type ProcurementContractLineRecord,
  type ContractMilestoneRecord,
  type ProcurementContractClauseRecord,
  type ProcurementContractSignatoryRecord,
  type ContractType,
  type SignatorySide,
  contractTypeOptions,
  signatorySideOptions,
  supplierContactPartyOptions,
  getSupplierContactsForSupplier,
  getLiveProcurementUnitOptions,
  getLiveProcurementCategoryOptions,
  getLiveSupplierOptions,
  getLiveCurrencyOptions,
  getLivePaymentTermOptions,
  getLiveMeasurementOptions,
  getLiveTaxRateOptions,
  getLiveProductOptions,
  getLiveAwardRecommendationOptions,
  getAwardRecommendationPrefill,
  getMatchingMandatoryClauses,
  resolveClausePlaceholders,
  extractUnresolvedPlaceholders,
  getSupplierProfile,
  businessContractOwnerOptions,
  currencyCatalogue,
  paymentTermCatalogue,
  measurementCatalogue,
  taxRateCatalogue,
  productCatalogue,
  todayIso,
  addDaysIso,
  formatCurrency,
  formatDisplayDate
} from './contractGuaranteeClaimData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const editingId = computed(() => (route.params.id ? Number(route.params.id) : null));
const existingContract = computed(() =>
  editingId.value
    ? procurementContractsStore.value.find((c) => c.id === editingId.value) ?? null
    : null
);
const isEditMode = computed(() => Boolean(existingContract.value));
const isLockedNonDraft = computed(() =>
  Boolean(existingContract.value && existingContract.value.status !== 'draft')
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Procurement Contracts', to: '/procurement/contracts' },
  ...(existingContract.value
    ? [
        {
          label: existingContract.value.contract_number,
          to: `/procurement/contracts/${existingContract.value.id}`
        },
        { label: 'Edit' }
      ]
    : [{ label: 'Create Contract' }])
]);

type ContractCreateTab = 'details' | 'lines' | 'milestones' | 'clauses' | 'signatories';
const activeTab = ref<ContractCreateTab>('details');
const fieldErrors = ref<Record<string, string>>({});
const isSaved = ref(Boolean(existingContract.value));
const isDraftState = ref(Boolean(existingContract.value && existingContract.value.status === 'draft'));

const clearError = (key: string) => {
  if (fieldErrors.value[key]) delete fieldErrors.value[key];
};

// ─── Form State (100% SQL ProcurementContract Columns — Zero Phantom Booleans) ──
const createDefaultForm = () => ({
  title: '',
  contract_type: 'supply' as ContractType,
  award_recommendation_id: '',
  parent_contract_id: '',
  procurement_unit_id: '',
  procurement_category_id: '',
  supplier_id: '',
  supplier_contact_party_id: '',
  contract_owner_employee_id: '',
  currency_id: '1',
  payment_term_id: '',
  effective_from: todayIso(),
  effective_to: '',
  contract_value: 0,
  advance_percent: 0,
  advance_amount: 0,
  retention_percent: 0,
  defect_liability_days: 0,
  auto_renew: false,
  renewal_notice_days: 0,
  termination_notice_days: 0
});

const form = ref(createDefaultForm());

// ─── Child Draft Interfaces & Default Row Factories ─────────────────────────
interface ContractLineDraft {
  id: number;
  line_number: number;
  product_id: string;
  description: string;
  contracted_quantity: number;
  measurement_id: string;
  measurement_unit: string;
  unit_price: number;
  line_value: number;
  tax_rate_id: string;
  lead_time_days: number | null;
  procurement_category_id: string;
}

interface MilestoneDraft {
  id: number;
  milestone_number: number;
  name: string;
  deliverable: string;
  description: string;
  planned_date: string;
  milestone_percent: number;
  milestone_value: number;
  is_payment_trigger: boolean;
  procurement_contract_line_id: string;
}

interface ClauseDraft {
  id: number;
  clause_number: string;
  procurement_clause_id: string;
  title: string;
  body: string;
  is_modified: boolean;
  is_auto_mandatory?: boolean;
}

interface SignatoryDraft {
  id: number;
  signing_order: number;
  side: SignatorySide;
  signer_name: string;
  signer_title: string;
  is_required: boolean;
}

const makeDefaultLine = (num = 1): ContractLineDraft => ({
  id: Date.now() + num + Math.floor(Math.random() * 1000),
  line_number: num,
  product_id: '',
  description: '',
  contracted_quantity: 1,
  measurement_id: '1',
  measurement_unit: 'PCS',
  unit_price: 0,
  line_value: 0,
  tax_rate_id: '1',
  lead_time_days: null,
  procurement_category_id: ''
});

const makeDefaultMilestone = (num = 1): MilestoneDraft => ({
  id: Date.now() + 100 + num + Math.floor(Math.random() * 1000),
  milestone_number: num,
  name: '',
  deliverable: '',
  description: '',
  planned_date: '',
  milestone_percent: 0,
  milestone_value: 0,
  is_payment_trigger: true,
  procurement_contract_line_id: ''
});

const computeNextClauseNumber = (existingRows: ClauseDraft[] = []): string => {
  const maxMajor = existingRows.reduce((max, cl) => {
    const match = String(cl.clause_number || '')
      .trim()
      .match(/^(\d+)/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `${maxMajor + 1}.1`;
};

const makeDefaultClause = (numOrLabel: number | string = 1): ClauseDraft => ({
  id: Date.now() + 200 + Math.floor(Math.random() * 1000),
  clause_number: typeof numOrLabel === 'string' ? numOrLabel : `${numOrLabel}.1`,
  procurement_clause_id: '',
  title: '',
  body: '',
  is_modified: false
});

const makeDefaultSignatory = (num = 1): SignatoryDraft => ({
  id: Date.now() + 300 + num + Math.floor(Math.random() * 1000),
  signing_order: num,
  side: 'supplier',
  signer_name: '',
  signer_title: '',
  is_required: true
});

const getCurrentPlaceholderContext = () => ({
  supplier_name: form.value.supplier_id ? getSupplierProfile(form.value.supplier_id).name : '',
  contract_value: form.value.contract_value,
  currency:
    currencyCatalogue.find((c) => String(c.id) === String(form.value.currency_id))?.code || 'ETB',
  effective_from: form.value.effective_from,
  effective_to: form.value.effective_to,
  retention_percent: form.value.retention_percent,
  defect_liability_days: form.value.defect_liability_days,
  termination_notice_days: form.value.termination_notice_days
});

const makeMandatoryClauses = (
  contractType: ContractType = form.value.contract_type,
  categoryId: string = form.value.procurement_category_id
): ClauseDraft[] => {
  const ctx = getCurrentPlaceholderContext();
  const mandatory = getMatchingMandatoryClauses(contractType, categoryId).map((c, idx) => ({
    id: Date.now() + 400 + idx,
    clause_number: `${idx + 1}.1`,
    procurement_clause_id: String(c.id),
    title: c.title,
    body: resolveClausePlaceholders(c.body, ctx),
    is_modified: false,
    is_auto_mandatory: true
  }));
  return mandatory.length > 0 ? mandatory : [];
};

// Tables open empty; mandatory clauses are added once a category or contract type is picked
const lines = ref<ContractLineDraft[]>([]);
const milestones = ref<MilestoneDraft[]>([]);
const clauses = ref<ClauseDraft[]>([]);
const signatories = ref<SignatoryDraft[]>([]);

let hadPricedLines = false;
let syncingMilestones = false;
const isHydratingEdit = ref(false);
const lastAutoTitle = ref('');
const lastAutoSignerName = ref('');
const lastProductIdByRowId = new Map<number, string>();
const lastAutoProductNameByRowId = new Map<number, string>();
const lastAutoProductPriceByRowId = new Map<number, number>();

const seedLineProductTrackers = (rows: ContractLineDraft[]) => {
  lastProductIdByRowId.clear();
  lastAutoProductNameByRowId.clear();
  lastAutoProductPriceByRowId.clear();
  rows.forEach((r) => {
    lastProductIdByRowId.set(r.id, String(r.product_id || ''));
  });
};

const { canUndo, captureBaseline, undoChanges } = useEditUndo({
  isEditMode,
  isSaved,
  isDraft: isDraftState,
  isHydrating: isHydratingEdit,
  captureState: () => ({
    form: form.value,
    lines: lines.value,
    milestones: milestones.value,
    clauses: clauses.value,
    signatories: signatories.value,
    lastAutoTitle: lastAutoTitle.value,
    lastAutoSignerName: lastAutoSignerName.value
  }),
  restoreState: (snap) => {
    form.value = snap.form;
    lines.value = snap.lines;
    milestones.value = snap.milestones;
    clauses.value = snap.clauses;
    signatories.value = snap.signatories;
    lastAutoTitle.value = snap.lastAutoTitle;
    lastAutoSignerName.value = snap.lastAutoSignerName;
    seedLineProductTrackers(lines.value);
  },
  onAfterUndo: () => {
    fieldErrors.value = {};
  }
});

watch(
  [form, lines, milestones, clauses, signatories],
  () => {
    if (!isHydratingEdit.value) isSaved.value = false;
  },
  { deep: true }
);

const tabOptions = computed<BaseTabItem<ContractCreateTab>[]>(() => [
  { id: 'details', label: 'Contract Details', icon: FileText },
  { id: 'lines', label: 'Lines', icon: List, count: lines.value.length },
  { id: 'milestones', label: 'Milestones', icon: Flag, count: milestones.value.length },
  { id: 'clauses', label: 'Clauses', icon: BookOpen, count: clauses.value.length },
  { id: 'signatories', label: 'Signatories', icon: PenTool, count: signatories.value.length }
]);

// ─── Live Select Options ────────────────────────────────────────────────────
const unitOptions = computed(() => getLiveProcurementUnitOptions());
const categoryOptions = computed(() => getLiveProcurementCategoryOptions());
const supplierOptions = computed(() => getLiveSupplierOptions());
const currencyOptions = computed(() => getLiveCurrencyOptions());
const paymentTermOptions = computed(() => getLivePaymentTermOptions());
const measurementOptions = computed(() => getLiveMeasurementOptions());
const taxRateOptions = computed(() => getLiveTaxRateOptions());
const productOptions = computed(() => getLiveProductOptions());
const awardOptions = computed(() => getLiveAwardRecommendationOptions());
const parentContractOptions = computed(() =>
  procurementContractsStore.value
    .filter((c) => c.id !== editingId.value && c.state === 'active')
    .map((c) => ({
      value: String(c.id),
      label: `${c.contract_number} — ${c.title} (${c.supplier_name})`
    }))
);

const clauseLibraryOptions = computed(() => [
  { value: '', label: 'Special Condition (Custom)' },
  ...procurementClausesStore.value
    .filter((c) => c.state === 'active')
    .map((c) => ({
      value: String(c.id),
      label: `${c.code} v${c.version_number} — ${c.title}${c.is_mandatory ? ' (Mandatory)' : ''}`
    }))
]);

const filteredSupplierContactOptions = computed(() =>
  getSupplierContactsForSupplier(form.value.supplier_id)
);

const applicableMandatoryClauses = computed(() =>
  getMatchingMandatoryClauses(form.value.contract_type, form.value.procurement_category_id)
);

const missingMandatoryClauses = computed(() => {
  const presentIds = new Set(clauses.value.map((cl) => String(cl.procurement_clause_id || '')));
  return applicableMandatoryClauses.value.filter((req) => !presentIds.has(String(req.id)));
});

const restoreMissingMandatoryClauses = () => {
  const missing = missingMandatoryClauses.value;
  if (missing.length === 0) return;
  const ctx = getCurrentPlaceholderContext();
  const nonEmpty = clauses.value.filter(
    (cl) => cl.title.trim() || cl.body.trim() || cl.procurement_clause_id
  );
  const working = [...nonEmpty];
  const additions: ClauseDraft[] = missing.map((c, idx) => {
    const nextNum = computeNextClauseNumber(working);
    const added: ClauseDraft = {
      id: Date.now() + 700 + idx,
      clause_number: nextNum,
      procurement_clause_id: String(c.id),
      title: c.title,
      body: resolveClausePlaceholders(c.body, ctx),
      is_modified: false,
      is_auto_mandatory: true
    };
    working.push(added);
    return added;
  });
  clauses.value = [...additions, ...nonEmpty];
  toast.success(`Restored ${missing.length} mandatory clause(s).`);
};

const isClauseRowMandatory = (row: Record<string, unknown>): boolean => {
  const libId = String(row.procurement_clause_id || '');
  if (!libId) return false;
  return applicableMandatoryClauses.value.some((req) => String(req.id) === libId);
};

const getClauseLibraryOptionsForRow = (row: Record<string, unknown>) => {
  const currentId = String(row.procurement_clause_id || '');
  const usedByOthers = new Set(
    clauses.value
      .filter((cl) => cl.id !== row.id && Boolean(cl.procurement_clause_id))
      .map((cl) => String(cl.procurement_clause_id))
  );
  return clauseLibraryOptions.value.filter(
    (opt) => opt.value === '' || opt.value === currentId || !usedByOthers.has(opt.value)
  );
};

const handleClausesModelUpdate = (nextRows: ClauseDraft[]) => {
  if (isLockedNonDraft.value) return;
  const nextIds = new Set(nextRows.map((r) => String(r.procurement_clause_id || '')));
  const removedMandatory = clauses.value.filter((prev) => {
    if (!prev.procurement_clause_id) return false;
    const isRequired = applicableMandatoryClauses.value.some(
      (req) => String(req.id) === String(prev.procurement_clause_id)
    );
    return isRequired && !nextIds.has(String(prev.procurement_clause_id));
  });
  if (removedMandatory.length > 0) {
    clauses.value = [...removedMandatory, ...nextRows];
    toast.warning(
      `Mandatory clause(s) cannot be removed: ${removedMandatory.map((c) => c.title).join(', ')}.`
    );
    return;
  }

  const isRowAddition = nextRows.length > clauses.value.length;
  const seenLibIds = new Set<string>();
  const seenClauseNumbers = new Set<string>();
  const normalized: ClauseDraft[] = [];

  for (const row of nextRows) {
    const libId = String(row.procurement_clause_id || '');
    const rawNum = String(row.clause_number || '').trim();
    const isDuplicateNum = isRowAddition && Boolean(rawNum) && seenClauseNumbers.has(rawNum);
    if (libId && seenLibIds.has(libId)) {
      const nextNum = computeNextClauseNumber(normalized);
      seenClauseNumbers.add(nextNum);
      normalized.push({
        ...row,
        clause_number: nextNum,
        procurement_clause_id: '',
        is_modified: false,
        is_auto_mandatory: false
      });
    } else if (isDuplicateNum) {
      const nextNum = computeNextClauseNumber(normalized);
      if (libId) seenLibIds.add(libId);
      seenClauseNumbers.add(nextNum);
      normalized.push({ ...row, clause_number: nextNum });
    } else {
      if (libId) seenLibIds.add(libId);
      if (rawNum) seenClauseNumbers.add(rawNum);
      normalized.push(row);
    }
  }
  clauses.value = normalized.length > 0 ? normalized : [];
};

const unresolvedClausePlaceholders = computed(() => {
  const allTokens = new Set<string>();
  for (const cl of clauses.value) {
    for (const token of extractUnresolvedPlaceholders(cl.body)) {
      allTokens.add(token);
    }
  }
  return Array.from(allTokens);
});

const contractLineSelectOptions = computed(() => [
  { value: '', label: 'None (Contract-Wide Milestone)' },
  ...lines.value.map((l) => ({
    value: String(l.id),
    label: `Line #${l.line_number} — ${l.description || 'Untitled Line'}`
  }))
]);

const isAwardLinked = computed(() => Boolean(form.value.award_recommendation_id));
const isParentLinked = computed(() => Boolean(form.value.parent_contract_id));
const isUpstreamLocked = computed(() => isAwardLinked.value || isParentLinked.value);
const isAwardLinesLocked = computed(() => isLockedNonDraft.value || isAwardLinked.value);

const activeCurrencyCode = computed(
  () => currencyCatalogue.find((c) => String(c.id) === String(form.value.currency_id))?.code || 'ETB'
);

const linesTotalValue = computed(() =>
  Number(lines.value.reduce((sum, l) => sum + Number(l.line_value || 0), 0).toFixed(2))
);

const milestonesTotalValue = computed(() =>
  Number(milestones.value.reduce((sum, m) => sum + Number(m.milestone_value || 0), 0).toFixed(2))
);

const milestonesTotalPercent = computed(() =>
  form.value.contract_value > 0
    ? Number(((milestonesTotalValue.value / form.value.contract_value) * 100).toFixed(1))
    : 0
);

const computedDefectLiabilityEnd = computed(() => {
  if (
    !form.value.effective_to ||
    !form.value.defect_liability_days ||
    form.value.defect_liability_days <= 0
  ) {
    return '';
  }
  return addDaysIso(form.value.effective_to, Number(form.value.defect_liability_days));
});

// ─── Reactive Rollups & Watchers ────────────────────────────────────────────
watch(
  lines,
  (rows) => {
    const activeLineIds = new Set<string>();
    rows.forEach((r, idx) => {
      r.line_number = idx + 1;
      activeLineIds.add(String(r.id));

      const currProdId = String(r.product_id || '');
      const prevProdId = lastProductIdByRowId.get(r.id);
      if (
        !isHydratingEdit.value &&
        !isAwardLinesLocked.value &&
        prevProdId !== undefined &&
        currProdId !== prevProdId
      ) {
        lastProductIdByRowId.set(r.id, currProdId);
        const prod = productCatalogue.find((p) => String(p.id) === currProdId);
        if (prod) {
          const prevAutoName = lastAutoProductNameByRowId.get(r.id) || '';
          const prevAutoPrice = lastAutoProductPriceByRowId.get(r.id);
          if (!r.description.trim() || r.description === prevAutoName) {
            r.description = prod.name;
            lastAutoProductNameByRowId.set(r.id, prod.name);
          }
          r.measurement_id = String(prod.default_measurement_id);
          r.tax_rate_id = String(prod.default_tax_rate_id);
          if (
            !Number(r.unit_price) ||
            (prevAutoPrice !== undefined && Number(r.unit_price) === prevAutoPrice)
          ) {
            r.unit_price = prod.default_unit_price;
            lastAutoProductPriceByRowId.set(r.id, prod.default_unit_price);
          }
        }
      } else if (prevProdId === undefined) {
        lastProductIdByRowId.set(r.id, currProdId);
      }

      const qty = Number(r.contracted_quantity || 0);
      const price = Number(r.unit_price || 0);
      r.line_value = Number((qty * price).toFixed(2));
      const m = measurementCatalogue.find((x) => String(x.id) === String(r.measurement_id));
      if (m) r.measurement_unit = m.code;
    });

    milestones.value.forEach((m) => {
      if (
        m.procurement_contract_line_id &&
        !activeLineIds.has(String(m.procurement_contract_line_id))
      ) {
        m.procurement_contract_line_id = '';
      }
    });

    if (isLockedNonDraft.value || isHydratingEdit.value) return;
    if (linesTotalValue.value > 0) {
      hadPricedLines = true;
      form.value.contract_value = linesTotalValue.value;
    } else if (hadPricedLines) {
      hadPricedLines = false;
      form.value.contract_value = 0;
    }
  },
  { deep: true }
);

watch(
  signatories,
  (rows) => {
    rows.forEach((s, idx) => {
      s.signing_order = idx + 1;
    });
  },
  { deep: true }
);

watch(
  milestones,
  (rows) => {
    if (syncingMilestones) return;
    syncingMilestones = true;
    const cv = Number(form.value.contract_value || 0);
    rows.forEach((m, idx) => {
      m.milestone_number = idx + 1;
      const val = Number(m.milestone_value || 0);
      const computedPct = cv > 0 ? Number(((val / cv) * 100).toFixed(2)) : 0;
      if (Math.abs(Number(m.milestone_percent || 0) - computedPct) > 0.01) {
        m.milestone_percent = computedPct;
      }
    });
    syncingMilestones = false;
  },
  { deep: true }
);

const handleAdvancePercentInput = (val: string | number) => {
  const pct = Math.max(0, Math.min(100, Number(val || 0)));
  form.value.advance_percent = pct;
  form.value.advance_amount = Number(((form.value.contract_value * pct) / 100).toFixed(2));
};

const handleAdvanceAmountInput = (val: string | number) => {
  const raw = Math.max(0, Number(val || 0));
  const capped = form.value.contract_value > 0 ? Math.min(form.value.contract_value, raw) : raw;
  form.value.advance_amount = Number(capped.toFixed(2));
  form.value.advance_percent =
    form.value.contract_value > 0
      ? Number(((capped / form.value.contract_value) * 100).toFixed(2))
      : 0;
};

watch(
  () => form.value.auto_renew,
  (enabled) => {
    if (!enabled) {
      form.value.renewal_notice_days = 0;
      clearError('renewal_notice_days');
    }
  }
);

watch(
  [
    () => form.value.supplier_id,
    () => form.value.contract_value,
    () => form.value.currency_id,
    () => form.value.effective_from,
    () => form.value.effective_to,
    () => form.value.retention_percent,
    () => form.value.defect_liability_days,
    () => form.value.termination_notice_days
  ],
  () => {
    if (isLockedNonDraft.value || isHydratingEdit.value) return;
    const ctx = getCurrentPlaceholderContext();
    clauses.value.forEach((cl) => {
      if (!cl.procurement_clause_id || cl.is_modified) return;
      const lib = procurementClausesStore.value.find(
        (x) => String(x.id) === String(cl.procurement_clause_id)
      );
      if (lib) {
        cl.body = resolveClausePlaceholders(lib.body, ctx);
      }
    });
  }
);

watch(
  () => form.value.contract_value,
  (val) => {
    const numVal = Number(val || 0);
    if (form.value.advance_percent > 0) {
      form.value.advance_amount = Number(((numVal * form.value.advance_percent) / 100).toFixed(2));
    }
    if (isHydratingEdit.value) return;
    syncingMilestones = true;
    milestones.value.forEach((m) => {
      if (m.milestone_percent > 0 && numVal > 0) {
        m.milestone_value = Number(((numVal * m.milestone_percent) / 100).toFixed(2));
      } else if (m.milestone_value > 0) {
        m.milestone_percent =
          numVal > 0 ? Number(((m.milestone_value / numVal) * 100).toFixed(2)) : 0;
      } else if (numVal === 0) {
        m.milestone_value = 0;
      }
    });
    syncingMilestones = false;
  }
);

watch(
  [() => form.value.contract_type, () => form.value.procurement_category_id],
  ([newType, newCat]) => {
    if (isLockedNonDraft.value || isHydratingEdit.value) return;
    const required = getMatchingMandatoryClauses(newType, newCat);
    const requiredIds = new Set(required.map((c) => String(c.id)));

    const retained = clauses.value.filter((cl) => {
      if (!cl.procurement_clause_id) return true;
      const lib = procurementClausesStore.value.find(
        (x) => String(x.id) === String(cl.procurement_clause_id)
      );
      if (!lib || !lib.is_mandatory || cl.is_modified) return true;
      return requiredIds.has(String(cl.procurement_clause_id));
    });

    const ctx = getCurrentPlaceholderContext();
    const retainedIds = new Set(retained.map((cl) => String(cl.procurement_clause_id || '')));
    const cleanedRetained = retained.filter(
      (cl) => cl.title.trim() || cl.body.trim() || cl.procurement_clause_id
    );
    const workingRows = [...cleanedRetained];
    const toAdd: ClauseDraft[] = required
      .filter((req) => !retainedIds.has(String(req.id)))
      .map((req, idx) => {
        const nextNum = computeNextClauseNumber(workingRows);
        const created: ClauseDraft = {
          id: Date.now() + 500 + idx,
          clause_number: nextNum,
          procurement_clause_id: String(req.id),
          title: req.title,
          body: resolveClausePlaceholders(req.body, ctx),
          is_modified: false,
          is_auto_mandatory: true
        };
        workingRows.push(created);
        return created;
      });

    const merged = toAdd.length > 0 ? [...toAdd, ...cleanedRetained] : retained;
    clauses.value = merged.length > 0 ? merged : [];
  }
);

const syncPrimarySupplierSignatory = () => {
  if (isLockedNonDraft.value || isHydratingEdit.value || !form.value.supplier_id) return;
  const selectedContact = supplierContactPartyOptions.find(
    (c) =>
      c.value === form.value.supplier_contact_party_id &&
      c.supplier_id === Number(form.value.supplier_id)
  );
  const supProfile = getSupplierProfile(form.value.supplier_id);
  const targetName = selectedContact?.contact_name || `${supProfile.name} Representative`;
  const targetTitle = selectedContact?.contact_title || 'Authorized Supplier Signatory';

  const existingSupplierRow = signatories.value.find((s) => s.side === 'supplier');
  if (existingSupplierRow) {
    const canOverwrite =
      !existingSupplierRow.signer_name.trim() ||
      existingSupplierRow.signer_name === lastAutoSignerName.value;
    if (canOverwrite) {
      existingSupplierRow.signer_name = targetName;
      existingSupplierRow.signer_title = targetTitle;
      lastAutoSignerName.value = targetName;
    }
  } else {
    signatories.value.unshift({
      id: Date.now() + 800,
      signing_order: 1,
      side: 'supplier',
      signer_name: targetName,
      signer_title: targetTitle,
      is_required: true
    });
    lastAutoSignerName.value = targetName;
  }
};

watch(
  () => form.value.supplier_id,
  (newSupId) => {
    if (isLockedNonDraft.value || isHydratingEdit.value) return;
    if (!newSupId) {
      form.value.supplier_contact_party_id = '';
      const existing = signatories.value.find(
        (s) => s.side === 'supplier' && s.signer_name === lastAutoSignerName.value
      );
      if (existing) {
        existing.signer_name = '';
        existing.signer_title = '';
      }
      lastAutoSignerName.value = '';
      return;
    }
    const matchingContacts = getSupplierContactsForSupplier(newSupId);
    const currentStillValid = matchingContacts.some(
      (c) => c.value === form.value.supplier_contact_party_id
    );
    if (!currentStillValid) {
      form.value.supplier_contact_party_id = matchingContacts[0]?.value || '';
    }
    syncPrimarySupplierSignatory();
  }
);

watch(
  () => form.value.supplier_contact_party_id,
  () => {
    syncPrimarySupplierSignatory();
  }
);

// ─── Upstream Prefill Handlers (Award & Renewal) ────────────────────────────
const resetUpstreamInheritedFields = () => {
  if (form.value.title === lastAutoTitle.value) form.value.title = '';
  lastAutoTitle.value = '';
  form.value.contract_type = 'supply';
  form.value.supplier_id = '';
  form.value.supplier_contact_party_id = '';
  form.value.procurement_unit_id = '';
  form.value.procurement_category_id = '';
  form.value.currency_id = '1';
  form.value.payment_term_id = '';
  form.value.contract_owner_employee_id = '';
  form.value.effective_from = todayIso();
  form.value.contract_value = 0;
  hadPricedLines = false;
  const blank: ContractLineDraft[] = [];
  seedLineProductTrackers(blank);
  lines.value = blank;
};

const handleAwardChange = (val: string | number | (string | number)[]) => {
  const awardIdStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  form.value.award_recommendation_id = awardIdStr;
  if (!awardIdStr) {
    resetUpstreamInheritedFields();
    return;
  }
  form.value.parent_contract_id = '';
  const prefill = getAwardRecommendationPrefill(awardIdStr);
  if (!prefill) return;
  if (!form.value.title.trim() || form.value.title === lastAutoTitle.value) {
    form.value.title = prefill.title;
    lastAutoTitle.value = prefill.title;
  }
  form.value.contract_type = prefill.contract_type;
  form.value.supplier_id = prefill.supplier_id;
  form.value.procurement_unit_id = prefill.procurement_unit_id;
  form.value.procurement_category_id = prefill.procurement_category_id;
  form.value.currency_id = prefill.currency_id;

  if (prefill.lines.length > 0) {
    const seeded = prefill.lines.map((l, idx) => ({
      id: Date.now() + idx + 1,
      line_number: idx + 1,
      product_id: l.product_id,
      description: l.description,
      contracted_quantity: l.contracted_quantity,
      measurement_id: l.measurement_id,
      measurement_unit: l.measurement_unit,
      unit_price: l.unit_price,
      line_value: l.line_value,
      tax_rate_id: l.tax_rate_id,
      lead_time_days: l.lead_time_days,
      procurement_category_id: ''
    }));
    seedLineProductTrackers(seeded);
    lines.value = seeded;
    hadPricedLines = true;
  } else {
    hadPricedLines = false;
    const blank: ContractLineDraft[] = [];
    seedLineProductTrackers(blank);
    lines.value = blank;
  }
};

const handleParentContractChange = (val: string | number | (string | number)[]) => {
  const parentIdStr = String(Array.isArray(val) ? val[0] ?? '' : val || '');
  form.value.parent_contract_id = parentIdStr;
  if (!parentIdStr) {
    resetUpstreamInheritedFields();
    return;
  }
  form.value.award_recommendation_id = '';
  const parent = procurementContractsStore.value.find((c) => c.id === Number(parentIdStr));
  if (!parent) return;
  const renewalTitle = `${parent.title} (Renewal)`;
  form.value.title = renewalTitle;
  lastAutoTitle.value = renewalTitle;
  form.value.contract_type = parent.contract_type;
  form.value.supplier_id = String(parent.supplier_id);
  form.value.procurement_unit_id = String(parent.procurement_unit_id);
  form.value.procurement_category_id = String(parent.procurement_category_id);
  form.value.currency_id = String(parent.currency_id);
  form.value.payment_term_id = parent.payment_term_id ? String(parent.payment_term_id) : '';
  form.value.contract_owner_employee_id = String(parent.contract_owner_employee_id);
  form.value.effective_from = addDaysIso(parent.effective_to, 1) || todayIso();
  form.value.contract_value = parent.contract_value;

  if (parent.lines.length > 0) {
    const seeded = parent.lines.map((l, idx) => ({
      id: Date.now() + idx + 1,
      line_number: idx + 1,
      product_id: l.product_id ? String(l.product_id) : '',
      description: l.description,
      contracted_quantity: Number(l.contracted_quantity || 1),
      measurement_id: l.measurement_id ? String(l.measurement_id) : '1',
      measurement_unit: l.measurement_unit || 'PCS',
      unit_price: Number(l.unit_price || 0),
      line_value: Number(l.line_value || 0),
      tax_rate_id: l.tax_rate_id ? String(l.tax_rate_id) : '1',
      lead_time_days: l.lead_time_days,
      procurement_category_id:
        l.procurement_category_id && l.procurement_category_id !== parent.procurement_category_id
          ? String(l.procurement_category_id)
          : ''
    }));
    seedLineProductTrackers(seeded);
    lines.value = seeded;
    hadPricedLines = true;
  } else {
    hadPricedLines = false;
    const blank: ContractLineDraft[] = [];
    seedLineProductTrackers(blank);
    lines.value = blank;
  }
};

// ─── DynamicSubTable Column Definitions (3–5 Scanning Columns Each) ─────────
const lineColumns = computed<DynamicTableColumn[]>(() => [
  {
    key: 'product_id',
    label: 'Item / Product',
    type: 'select',
    options: productOptions.value,
    placeholder: 'Select Product',
    searchable: true,
    minWidth: '210px',
    disabled: isAwardLinesLocked.value
  },
  {
    key: 'description',
    label: 'Line Description',
    type: 'text',
    minWidth: '200px',
    disabled: isAwardLinesLocked.value
  },
  {
    key: 'contracted_quantity',
    label: 'Quantity',
    type: 'number',
    min: 0,
    width: '110px',
    disabled: isAwardLinesLocked.value
  },
  {
    key: 'unit_price',
    label: `Unit Price (${activeCurrencyCode.value})`,
    type: 'number',
    min: 0,
    width: '135px',
    disabled: isAwardLinesLocked.value
  },
  {
    key: 'line_value',
    label: `Line Value (${activeCurrencyCode.value})`,
    type: 'readonly',
    width: '150px'
  }
]);

const milestoneColumns = computed<DynamicTableColumn[]>(() => [
  { key: 'name', label: 'Milestone Name', type: 'text', minWidth: '180px', disabled: isLockedNonDraft.value },
  { key: 'deliverable', label: 'Deliverable', type: 'text', minWidth: '190px', disabled: isLockedNonDraft.value },
  { key: 'planned_date', label: 'Planned Date', type: 'date', width: '145px', disabled: isLockedNonDraft.value },
  {
    key: 'milestone_value',
    label: `Value (${activeCurrencyCode.value})`,
    type: 'number',
    min: 0,
    width: '140px',
    disabled: isLockedNonDraft.value
  },
  {
    key: 'is_payment_trigger',
    label: 'Payment Trigger',
    type: 'checkbox',
    width: '135px',
    disabled: isLockedNonDraft.value
  }
]);

const clauseColumns = computed<DynamicTableColumn[]>(() => [
  { key: 'clause_number', label: 'Clause #', type: 'text', width: '95px', disabled: isLockedNonDraft.value },
  { key: 'procurement_clause_id', label: 'Library Clause', type: 'custom', minWidth: '230px', disabled: isLockedNonDraft.value },
  {
    key: 'title',
    label: 'Clause Name',
    type: 'text',
    minWidth: '210px',
    disabled: (row) => isLockedNonDraft.value || isClauseRowMandatory(row)
  },
  { key: 'is_modified', label: 'Modified', type: 'checkbox', width: '115px', disabled: true }
]);

const signatoryColumns = computed<DynamicTableColumn[]>(() => [
  { key: 'signer_name', label: 'Signer Name', type: 'text', disabled: isLockedNonDraft.value },
  { key: 'signer_title', label: 'Title / Role', type: 'text', disabled: isLockedNonDraft.value },
  { key: 'side', label: 'Side', type: 'select', options: signatorySideOptions, disabled: isLockedNonDraft.value },
  { key: 'is_required', label: 'Required', type: 'checkbox', width: '115px', disabled: isLockedNonDraft.value }
]);

// ─── Inline & Expand-Modal Sync Helpers ─────────────────────────────────────
const handleInlineClauseSelect = (row: ClauseDraft, clauseIdStr: string) => {
  if (isLockedNonDraft.value || isClauseRowMandatory(row as unknown as Record<string, unknown>))
    return;
  if (
    clauseIdStr &&
    clauses.value.some((cl) => cl.id !== row.id && String(cl.procurement_clause_id) === clauseIdStr)
  ) {
    toast.error('This library clause is already attached.');
    return;
  }
  row.procurement_clause_id = clauseIdStr;
  if (!clauseIdStr) {
    row.is_modified = false;
    return;
  }
  const lib = procurementClausesStore.value.find((c) => String(c.id) === clauseIdStr);
  if (lib) {
    row.title = lib.title;
    row.body = resolveClausePlaceholders(lib.body, getCurrentPlaceholderContext());
    row.is_modified = false;
  }
};

const handleModalProductSelect = (
  row: Record<string, unknown>,
  productIdStr: string,
  onChange: (k: string, v: unknown) => void
) => {
  const rowId = Number(row.id || 0);
  if (rowId) lastProductIdByRowId.set(rowId, productIdStr);
  onChange('product_id', productIdStr);
  const prod = productCatalogue.find((p) => String(p.id) === productIdStr);
  if (prod) {
    const prevAutoName = rowId ? lastAutoProductNameByRowId.get(rowId) || '' : '';
    const prevAutoPrice = rowId ? lastAutoProductPriceByRowId.get(rowId) : undefined;
    if (!String(row.description || '').trim() || String(row.description) === prevAutoName) {
      onChange('description', prod.name);
      if (rowId) lastAutoProductNameByRowId.set(rowId, prod.name);
    }
    onChange('measurement_id', String(prod.default_measurement_id));
    onChange('tax_rate_id', String(prod.default_tax_rate_id));
    if (
      !Number(row.unit_price) ||
      (prevAutoPrice !== undefined && Number(row.unit_price) === prevAutoPrice)
    ) {
      onChange('unit_price', prod.default_unit_price);
      if (rowId) lastAutoProductPriceByRowId.set(rowId, prod.default_unit_price);
    }
  }
};

const handleModalMilestonePercent = (
  val: string | number,
  onChange: (k: string, v: unknown) => void
) => {
  const pct = Math.max(0, Math.min(100, Number(val || 0)));
  onChange('milestone_percent', pct);
  onChange('milestone_value', Number(((form.value.contract_value * pct) / 100).toFixed(2)));
};

const handleModalMilestoneValue = (
  val: string | number,
  onChange: (k: string, v: unknown) => void
) => {
  const amt = Math.max(0, Number(val || 0));
  onChange('milestone_value', amt);
  onChange(
    'milestone_percent',
    form.value.contract_value > 0
      ? Number(((amt / form.value.contract_value) * 100).toFixed(2))
      : 0
  );
};

const handleModalClauseSelect = (
  row: Record<string, unknown>,
  clauseIdStr: string,
  onChange: (k: string, v: unknown) => void
) => {
  if (
    clauseIdStr &&
    clauses.value.some((cl) => cl.id !== row.id && String(cl.procurement_clause_id) === clauseIdStr)
  ) {
    toast.error('This library clause is already attached.');
    return;
  }
  onChange('procurement_clause_id', clauseIdStr);
  if (!clauseIdStr) {
    onChange('is_modified', false);
    return;
  }
  const lib = procurementClausesStore.value.find((c) => String(c.id) === clauseIdStr);
  if (lib) {
    onChange('title', lib.title);
    onChange('body', resolveClausePlaceholders(lib.body, getCurrentPlaceholderContext()));
    onChange('is_modified', false);
  }
};

const handleModalClauseBodyChange = (
  row: Record<string, unknown>,
  nextBody: string,
  onChange: (k: string, v: unknown) => void
) => {
  onChange('body', nextBody);
  const libId = String(row.procurement_clause_id || '');
  if (!libId) {
    onChange('is_modified', false);
    return;
  }
  const lib = procurementClausesStore.value.find((c) => String(c.id) === libId);
  if (!lib) {
    onChange('is_modified', true);
    return;
  }
  const baseline = resolveClausePlaceholders(lib.body, getCurrentPlaceholderContext()).trim();
  onChange('is_modified', nextBody.trim() !== baseline);
};

// ─── Edit & Renewal Hydration (Preserving ≥1 Row on Every DynamicSubTable) ──
const hydrateFromExisting = () => {
  const c = existingContract.value;
  if (!c) return;
  isHydratingEdit.value = true;
  form.value = {
    title: c.title,
    contract_type: c.contract_type,
    award_recommendation_id: c.award_recommendation_id ? String(c.award_recommendation_id) : '',
    parent_contract_id: c.parent_contract_id ? String(c.parent_contract_id) : '',
    procurement_unit_id: String(c.procurement_unit_id),
    procurement_category_id: String(c.procurement_category_id),
    supplier_id: String(c.supplier_id),
    supplier_contact_party_id: c.supplier_contact_party_id
      ? String(c.supplier_contact_party_id)
      : '',
    contract_owner_employee_id: String(c.contract_owner_employee_id),
    currency_id: String(c.currency_id),
    payment_term_id: c.payment_term_id ? String(c.payment_term_id) : '',
    effective_from: c.effective_from,
    effective_to: c.effective_to,
    contract_value: c.contract_value,
    advance_percent: Number(c.advance_percent || 0),
    advance_amount: Number(c.advance_amount || 0),
    retention_percent: Number(c.retention_percent || 0),
    defect_liability_days: Number(c.defect_liability_days || 0),
    auto_renew: Boolean(c.auto_renew),
    renewal_notice_days: Number(c.renewal_notice_days || 0),
    termination_notice_days: Number(c.termination_notice_days || 0)
  };

  lines.value =
    c.lines.length > 0
      ? c.lines.map((l) => ({
          id: l.id,
          line_number: l.line_number,
          product_id: l.product_id ? String(l.product_id) : '',
          description: l.description,
          contracted_quantity: Number(l.contracted_quantity || 1),
          measurement_id: l.measurement_id ? String(l.measurement_id) : '1',
          measurement_unit: l.measurement_unit || 'PCS',
          unit_price: Number(l.unit_price || 0),
          line_value: Number(l.line_value || 0),
          tax_rate_id: l.tax_rate_id ? String(l.tax_rate_id) : '1',
          lead_time_days: l.lead_time_days,
          procurement_category_id:
            l.procurement_category_id && l.procurement_category_id !== c.procurement_category_id
              ? String(l.procurement_category_id)
              : ''
        }))
      : [];
  seedLineProductTrackers(lines.value);

  milestones.value =
    c.milestones.length > 0
      ? c.milestones.map((m) => ({
          id: m.id,
          milestone_number: m.milestone_number,
          name: m.name,
          deliverable: m.deliverable,
          description: m.description || '',
          planned_date: m.planned_date,
          milestone_percent:
            c.contract_value > 0
              ? Number(((m.milestone_value / c.contract_value) * 100).toFixed(2))
              : 0,
          milestone_value: m.milestone_value,
          is_payment_trigger: m.is_payment_trigger,
          procurement_contract_line_id: m.procurement_contract_line_id
            ? String(m.procurement_contract_line_id)
            : ''
        }))
      : [];

  clauses.value =
    c.clauses.length > 0
      ? c.clauses.map((cl) => ({
          id: cl.id,
          clause_number: cl.clause_number,
          procurement_clause_id: cl.procurement_clause_id ? String(cl.procurement_clause_id) : '',
          title: cl.title,
          body: cl.body,
          is_modified: cl.is_modified
        }))
      : makeMandatoryClauses(c.contract_type, String(c.procurement_category_id));

  signatories.value =
    c.signatories.length > 0
      ? c.signatories.map((s) => ({
          id: s.id,
          signing_order: s.signing_order,
          side: s.side,
          signer_name: s.signer_name,
          signer_title: s.signer_title || '',
          is_required: s.is_required
        }))
      : [];

  isSaved.value = true;
  captureBaseline();
  isHydratingEdit.value = false;
};

onMounted(() => {
  if (existingContract.value) {
    hydrateFromExisting();
  } else if (route.query.renewFrom) {
    handleParentContractChange(String(route.query.renewFrom));
  }
});

// ─── Clear Form & Save Persistence ──────────────────────────────────────────
const clearForm = () => {
  if (isLockedNonDraft.value) return;
  isHydratingEdit.value = true;
  form.value = createDefaultForm();
  lines.value = [];
  seedLineProductTrackers(lines.value);
  milestones.value = [];
  clauses.value = [];
  signatories.value = [];
  hadPricedLines = false;
  lastAutoTitle.value = '';
  lastAutoSignerName.value = '';
  fieldErrors.value = {};
  clearProblems();
  isSaved.value = false;
  isHydratingEdit.value = false;
  toast.info('Form reset to default values.');
};

/** Reads the form only, so the checklist can run it on every edit. */
const collectErrors = (isDraftOnly: boolean): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.value.title.trim()) errors.title = 'Contract name is required.';
  if (!isDraftOnly && !form.value.contract_type) errors.contract_type = 'Select a contract type.';
  if (!form.value.supplier_id) errors.supplier_id = 'Select a supplier.';
  if (!form.value.procurement_unit_id) errors.procurement_unit_id = 'Select a unit.';
  if (!form.value.procurement_category_id)
    errors.procurement_category_id = 'Select a category.';
  if (!form.value.contract_owner_employee_id)
    errors.contract_owner_employee_id = 'Select a contract owner.';
  if (!isDraftOnly && !form.value.currency_id) errors.currency_id = 'Select a currency.';
  if (!form.value.effective_from)
    errors.effective_from = 'Effective From date is required.';
  if (!form.value.effective_to) {
    errors.effective_to = 'Effective To date is required.';
  } else if (form.value.effective_from && form.value.effective_to < form.value.effective_from) {
    errors.effective_to = 'Effective To must be on or after Effective From.';
  }
  if (!Number.isFinite(Number(form.value.contract_value)) || Number(form.value.contract_value) <= 0) {
    errors.contract_value = 'Contract value must be greater than 0.';
  }
  if (form.value.auto_renew && Number(form.value.renewal_notice_days || 0) <= 0) {
    errors.renewal_notice_days = 'Enter renewal notice days when Auto-Renew is enabled.';
  }
  return errors;
};

const goToLine = (index: number, key?: string) => () => {
  activeTab.value = 'lines';
  focusProblemTarget(...rowTargets('lines', index, key));
};

const collectProblems = (isDraftOnly: boolean): ChecklistProblem[] => {
  const problems = fieldProblems(collectErrors(isDraftOnly), () => {
    activeTab.value = 'details';
  });
  if (isDraftOnly) return problems;

  if (lines.value.length === 0) {
    problems.push({ id: 'lines', text: 'Add at least one contract line.', go: goToLine(0) });
  }
  lines.value.forEach((l, idx) => {
    // Award lines are read-only here, so only a row with nothing in it is a problem there.
    if (l.description.trim() || (isAwardLinesLocked.value && l.product_id)) return;
    problems.push({
      id: `line-${l.id}-description`,
      text: `Line ${idx + 1}: enter a line description.`,
      go: goToLine(idx, 'description')
    });
  });

  missingMandatoryClauses.value.forEach((clause) => {
    problems.push({
      id: `clause-${clause.id}`,
      text: `Restore the mandatory clause ${clause.title}.`,
      go: () => {
        activeTab.value = 'clauses';
        focusProblemTarget('[data-problem="clauses"]');
      }
    });
  });
  return problems;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  asDraft: problemsAsDraft,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(collectProblems);

// An inline error goes away once its field is fixed.
watch(
  () => collectErrors(problemsAsDraft.value),
  (live) => {
    Object.keys(fieldErrors.value).forEach((key) => {
      if (!live[key]) delete fieldErrors.value[key];
    });
  }
);

const validateForm = (isDraftOnly: boolean): boolean => {
  fieldErrors.value = collectErrors(isDraftOnly);
  return checkProblems(isDraftOnly);
};

const persistContract = (saveAsDraft: boolean) => {
  if (isLockedNonDraft.value) {
    toast.error('Only Draft contracts can be edited directly.');
    return;
  }
  if (!validateForm(saveAsDraft)) return;

  const supProfile = getSupplierProfile(form.value.supplier_id);
  const unitName =
    unitOptions.value.find((u) => u.value === form.value.procurement_unit_id)?.label ||
    'Procurement Unit';
  const catName =
    categoryOptions.value.find((c) => c.value === form.value.procurement_category_id)?.label ||
    'General';
  const ownerOpt = businessContractOwnerOptions.find(
    (o) => o.value === form.value.contract_owner_employee_id
  );
  const ownerName = ownerOpt ? ownerOpt.label.split(' (')[0].trim() : 'Dawit Bekele';
  const currObj = currencyCatalogue.find((c) => String(c.id) === String(form.value.currency_id));
  const termObj = paymentTermCatalogue.find(
    (t) => String(t.id) === String(form.value.payment_term_id)
  );
  const contactObj = supplierContactPartyOptions.find(
    (c) => c.value === form.value.supplier_contact_party_id
  );
  const parentObj = form.value.parent_contract_id
    ? procurementContractsStore.value.find((c) => String(c.id) === form.value.parent_contract_id)
    : null;
  const awardOpt = awardOptions.value.find((a) => a.value === form.value.award_recommendation_id);

  // Filter untouched blank placeholder rows cleanly
  const builtLines: ProcurementContractLineRecord[] = lines.value
    .filter((l) => l.description.trim() || l.product_id || Number(l.unit_price || 0) > 0)
    .map((l, idx) => {
      const taxObj = taxRateCatalogue.find((t) => String(t.id) === String(l.tax_rate_id));
      return {
        id: l.id,
        line_number: idx + 1,
        description: l.description.trim() || `Contract Line #${idx + 1}`,
        contracted_quantity: Number(l.contracted_quantity || 0) || null,
        unit_price: Number(l.unit_price || 0) || null,
        line_value: Number(l.line_value || 0),
        consumed_quantity: 0,
        consumed_value: 0,
        lead_time_days: l.lead_time_days ? Number(l.lead_time_days) : null,
        procurement_category_id: l.procurement_category_id
          ? Number(l.procurement_category_id)
          : Number(form.value.procurement_category_id),
        product_id: l.product_id ? Number(l.product_id) : null,
        measurement_id: l.measurement_id ? Number(l.measurement_id) : null,
        measurement_unit: l.measurement_unit || 'PCS',
        tax_rate_id: l.tax_rate_id ? Number(l.tax_rate_id) : null,
        tax_rate_percent: taxObj?.percent ?? 0,
        state: 'active'
      };
    });

  const builtMilestones: ContractMilestoneRecord[] = milestones.value
    .filter((m) => m.name.trim() || m.deliverable.trim() || Number(m.milestone_value || 0) > 0)
    .map((m, idx) => ({
      id: m.id,
      milestone_number: idx + 1,
      name: m.name.trim() || `Milestone #${idx + 1}`,
      description: m.description.trim() || null,
      deliverable: m.deliverable.trim() || m.name.trim() || 'Scheduled deliverable',
      planned_date: m.planned_date || form.value.effective_to || todayIso(),
      revised_date: null,
      actual_date: null,
      milestone_value: Number(m.milestone_value || 0),
      accepted_value: 0,
      invoiced_value: 0,
      penalty_applied: 0,
      is_payment_trigger: Boolean(m.is_payment_trigger),
      procurement_contract_line_id: m.procurement_contract_line_id
        ? Number(m.procurement_contract_line_id)
        : null,
      status: 'pending',
      state: 'active'
    }));

  const builtClauses: ProcurementContractClauseRecord[] = clauses.value
    .filter((cl) => cl.title.trim() || cl.body.trim() || cl.procurement_clause_id)
    .map((cl, idx) => {
      const lib = cl.procurement_clause_id
        ? procurementClausesStore.value.find((x) => String(x.id) === String(cl.procurement_clause_id))
        : null;
      return {
        id: cl.id,
        clause_number: cl.clause_number.trim() || `${idx + 1}.1`,
        title: cl.title.trim() || lib?.title || `Clause #${idx + 1}`,
        body: cl.body.trim() || lib?.body || '',
        is_modified: Boolean(cl.is_modified),
        display_order: idx + 1,
        procurement_clause_id: lib ? lib.id : null,
        procurement_clause_code: lib ? lib.code : null,
        contract_amendment_id: null,
        state: 'active'
      };
    });

  const builtSignatories: ProcurementContractSignatoryRecord[] = signatories.value
    .filter((s) => s.signer_name.trim())
    .map((s, idx) => ({
      id: s.id,
      signing_order: idx + 1,
      signer_name: s.signer_name.trim(),
      signer_title: s.signer_title.trim() || null,
      is_required: Boolean(s.is_required),
      signed_at: null,
      signature_reference: null,
      side: s.side,
      signature_method: null,
      contract_amendment_id: null,
      supplier_user_id: s.side === 'supplier' ? Number(form.value.supplier_id) : null,
      document_attachment_id: null,
      state: 'active'
    }));

  const targetStatus = saveAsDraft ? 'draft' : 'under_negotiation';

  if (existingContract.value) {
    const rec = existingContract.value;
    rec.title = form.value.title.trim();
    rec.contract_type = form.value.contract_type;
    rec.award_recommendation_id = form.value.award_recommendation_id
      ? Number(form.value.award_recommendation_id)
      : null;
    rec.award_recommendation_number = awardOpt ? awardOpt.label.split(' — ')[0].trim() : null;
    rec.parent_contract_id = parentObj ? parentObj.id : null;
    rec.parent_contract_number = parentObj ? parentObj.contract_number : null;
    rec.procurement_unit_id = Number(form.value.procurement_unit_id);
    rec.procurement_unit_name = unitName;
    rec.procurement_category_id = Number(form.value.procurement_category_id);
    rec.procurement_category_name = catName;
    rec.supplier_id = Number(form.value.supplier_id);
    rec.supplier_name = supProfile.name;
    rec.supplier_contact_party_id = contactObj ? Number(contactObj.value) : null;
    rec.supplier_contact_name = contactObj?.contact_name || null;
    rec.contract_owner_employee_id = Number(form.value.contract_owner_employee_id);
    rec.contract_owner_name = ownerName;
    rec.currency_id = Number(form.value.currency_id);
    rec.currency_code = currObj?.code || 'ETB';
    rec.payment_term_id = termObj ? termObj.id : null;
    rec.payment_term_name = termObj?.label || null;
    rec.effective_from = form.value.effective_from;
    rec.effective_to = form.value.effective_to;
    rec.contract_value = Number(form.value.contract_value);
    rec.advance_percent = Number(form.value.advance_percent || 0) || null;
    rec.advance_amount = Number(form.value.advance_amount || 0);
    rec.retention_percent = Number(form.value.retention_percent || 0) || null;
    rec.defect_liability_days = Number(form.value.defect_liability_days || 0) || null;
    rec.defect_liability_ends_at = computedDefectLiabilityEnd.value || null;
    rec.auto_renew = Boolean(form.value.auto_renew);
    rec.renewal_notice_days = form.value.auto_renew
      ? Number(form.value.renewal_notice_days || 0) || null
      : null;
    rec.termination_notice_days = Number(form.value.termination_notice_days || 0) || null;
    rec.status = targetStatus;
    rec.lines = builtLines;
    rec.milestones = builtMilestones;
    rec.clauses = builtClauses;
    rec.signatories = builtSignatories;

    isDraftState.value = saveAsDraft;
    isSaved.value = true;
    toast.success(`Saved changes to ${rec.contract_number}.`);
    router.push('/procurement/contracts');
    return;
  }

  const nextId = Math.max(902, ...procurementContractsStore.value.map((c) => c.id)) + 1;
  const newContract: ProcurementContractRecord = {
    id: nextId,
    uuid: `ct-uuid-${nextId}`,
    contract_number: `CT-2026-${String(nextId - 888).padStart(3, '0')}`,
    title: form.value.title.trim(),
    signed_at: null,
    effective_from: form.value.effective_from,
    effective_to: form.value.effective_to,
    contract_value: Number(form.value.contract_value),
    advance_percent: Number(form.value.advance_percent || 0) || null,
    advance_amount: Number(form.value.advance_amount || 0),
    retention_percent: Number(form.value.retention_percent || 0) || null,
    defect_liability_days: Number(form.value.defect_liability_days || 0) || null,
    defect_liability_ends_at: computedDefectLiabilityEnd.value || null,
    auto_renew: Boolean(form.value.auto_renew),
    renewal_notice_days: form.value.auto_renew
      ? Number(form.value.renewal_notice_days || 0) || null
      : null,
    renewal_notified_at: null,
    termination_notice_days: Number(form.value.termination_notice_days || 0) || null,
    terminated_at: null,
    termination_reason: null,
    closed_at: null,
    contract_type: form.value.contract_type,
    termination_reason_lookup_value_id: null,
    procurement_unit_id: Number(form.value.procurement_unit_id),
    procurement_unit_name: unitName,
    procurement_category_id: Number(form.value.procurement_category_id),
    procurement_category_name: catName,
    award_recommendation_id: form.value.award_recommendation_id
      ? Number(form.value.award_recommendation_id)
      : null,
    award_recommendation_number: awardOpt ? awardOpt.label.split(' — ')[0].trim() : null,
    parent_contract_id: parentObj ? parentObj.id : null,
    parent_contract_number: parentObj ? parentObj.contract_number : null,
    entity_id: 2,
    supplier_id: Number(form.value.supplier_id),
    supplier_name: supProfile.name,
    supplier_contact_party_id: contactObj ? Number(contactObj.value) : null,
    supplier_contact_name: contactObj?.contact_name || null,
    currency_id: Number(form.value.currency_id),
    currency_code: currObj?.code || 'ETB',
    payment_term_id: termObj ? termObj.id : null,
    payment_term_name: termObj?.label || null,
    contract_owner_employee_id: Number(form.value.contract_owner_employee_id),
    contract_owner_name: ownerName,
    document_id: 9600 + nextId,
    status: targetStatus,
    state: 'active',
    lines: builtLines,
    milestones: builtMilestones,
    amendments: [],
    clauses: builtClauses,
    signatories: builtSignatories,
    approvals: [
      {
        step_order: 1,
        step_name: 'Legal & Commercial Clause Review',
        approver_name: 'Hanna Tesfaye',
        approver_role: 'Legal Counsel',
        status: 'pending'
      },
      {
        step_order: 2,
        step_name: 'Procurement Director Execution Sign-Off',
        approver_name: 'Dawit Bekele',
        approver_role: 'Procurement Director',
        status: 'pending'
      }
    ]
  };

  procurementContractsStore.value.unshift(newContract);
  isDraftState.value = saveAsDraft;
  isSaved.value = true;
  toast.success(
    saveAsDraft
      ? `Saved ${newContract.contract_number} as Draft.`
      : `Created ${newContract.contract_number} and queued for legal review.`
  );
  router.push('/procurement/contracts');
};

const topBarMenuItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'save-draft',
    label: 'Save as Draft',
    icon: Save,
    disabled: isLockedNonDraft.value,
    onClick: () => persistContract(true)
  }
]);
</script>

<template>
  <div class="create-page">
    <!-- Transparent Breadcrumb & Actions Row -->
    <div class="create-header-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <SaveStateBadge :is-saved="isSaved" :is-draft="isDraftState" />
        </template>
      </AppBreadcrumb>

      <div class="top-bar-actions">
        <BaseDropdownMenu :items="topBarMenuItems" align="right" minWidth="180px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="More options"
              :disabled="isLockedNonDraft"
              @click.stop="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <FormClearUndoButton
          :is-undo="canUndo"
          size="md"
          :disabled="isLockedNonDraft"
          @clear="clearForm"
          @undo="undoChanges"
        />

        <AppButton
          variant="primary"
          size="md"
          :disabled="isLockedNonDraft"
          @click="persistContract(false)"
        >
          Submit
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      :action-label="problemsAsDraft ? 'Save as Draft' : 'Submit'"
      @select="goToProblem"
      @action="persistContract(problemsAsDraft)"
      @close="clearProblems"
    />

    <!-- Primary Rounded Capsule Tabs -->
    <div class="tabs-row">
      <BaseTabs v-model="activeTab" :tabs="tabOptions" type="rounded" />
    </div>

    <!-- TAB 1: CONTRACT DETAILS (Zero Section Titles/Descriptions Inside Form Card) -->
    <div v-show="activeTab === 'details'" class="tab-stack">
      <div class="form-card">
        <BaseAlert
          v-if="isLockedNonDraft"
          type="subtle"
          status="warning"
          title="Contract Locked After Drafting"
          description="Only Draft contracts can be edited directly. Use Contract Amendments on the detail page for post-signature changes."
        />

        <div class="form-grid-3">
          <FormInput
            v-model="form.title"
            label="Contract Name"
            :error="fieldErrors.title"
            data-problem="title"
            :required="true"
            :disabled="isLockedNonDraft"
            @update:model-value="clearError('title')"
          />

          <FormSelect
            v-model="form.contract_type"
            :error="fieldErrors.contract_type"
            data-problem="contract_type"
            @update:model-value="clearError('contract_type')"
            label="Contract Type"
            placeholder="Select Contract Type"
            :options="contractTypeOptions"
            :required="true"
            :disabled="isLockedNonDraft || isUpstreamLocked"
            :teleport="true"
          />

          <FormSelect
            :model-value="form.award_recommendation_id"
            label="Award Recommendation"
            placeholder="Select Award (Optional)"
            :options="awardOptions"
            :clearable="true"
            :searchable="true"
            :disabled="isLockedNonDraft || isParentLinked"
            :teleport="true"
            @update:model-value="handleAwardChange"
          />

          <FormSelect
            :model-value="form.parent_contract_id"
            label="Renewing Parent Contract"
            placeholder="Select Parent Contract"
            :options="parentContractOptions"
            :clearable="true"
            :searchable="true"
            :disabled="isLockedNonDraft || isAwardLinked"
            :teleport="true"
            @update:model-value="handleParentContractChange"
          />

          <FormSelect
            v-model="form.supplier_id"
            label="Supplier"
            placeholder="Select Supplier"
            :options="supplierOptions"
            :searchable="true"
            :error="fieldErrors.supplier_id"
            data-problem="supplier_id"
            :required="true"
            :disabled="isLockedNonDraft || isUpstreamLocked"
            :teleport="true"
            @update:model-value="clearError('supplier_id')"
          />

          <FormSelect
            v-model="form.supplier_contact_party_id"
            label="Supplier Contact"
            placeholder="Select Contact"
            :options="filteredSupplierContactOptions"
            :clearable="true"
            :disabled="isLockedNonDraft || !form.supplier_id"
            :teleport="true"
          />

          <FormSelect
            v-model="form.procurement_unit_id"
            label="Procurement Unit"
            placeholder="Select Unit"
            :options="unitOptions"
            :error="fieldErrors.procurement_unit_id"
            data-problem="procurement_unit_id"
            :required="true"
            :disabled="isLockedNonDraft || isUpstreamLocked"
            :teleport="true"
            @update:model-value="clearError('procurement_unit_id')"
          />

          <FormSelect
            v-model="form.procurement_category_id"
            label="Procurement Category"
            placeholder="Select Category"
            :options="categoryOptions"
            :error="fieldErrors.procurement_category_id"
            data-problem="procurement_category_id"
            :required="true"
            :disabled="isLockedNonDraft || isUpstreamLocked"
            :teleport="true"
            @update:model-value="clearError('procurement_category_id')"
          />

          <FormSelect
            v-model="form.contract_owner_employee_id"
            label="Contract Business Owner"
            placeholder="Select Owner"
            :options="businessContractOwnerOptions"
            :error="fieldErrors.contract_owner_employee_id"
            data-problem="contract_owner_employee_id"
            :required="true"
            :disabled="isLockedNonDraft"
            :teleport="true"
            @update:model-value="clearError('contract_owner_employee_id')"
          />
        </div>
      </div>

      <!-- Card 2: Important Commercial Terms, Contract Value & Schedule (3-Per-Row) -->
      <div class="form-card">
        <div class="form-grid-3">
          <FormSelect
            v-model="form.currency_id"
            :error="fieldErrors.currency_id"
            data-problem="currency_id"
            @update:model-value="clearError('currency_id')"
            label="Currency"
            placeholder="Select Currency"
            :options="currencyOptions"
            :required="true"
            :disabled="isLockedNonDraft || isUpstreamLocked"
            :teleport="true"
          />

          <FormSelect
            v-model="form.payment_term_id"
            label="Payment Term"
            placeholder="Select Payment Term"
            :options="paymentTermOptions"
            :clearable="true"
            :disabled="isLockedNonDraft"
            :teleport="true"
          />

          <FormInput
            :model-value="form.contract_value"
            type="number"
            :min="0"
            :label="`Contract Value (${activeCurrencyCode})`"
            :error="fieldErrors.contract_value"
            data-problem="contract_value"
            :required="true"
            :disabled="isLockedNonDraft || linesTotalValue > 0"
            @update:model-value="
              (v) => {
                form.contract_value = v === '' ? 0 : Number(v);
                clearError('contract_value');
              }
            "
          />

          <FormInput
            v-model="form.effective_from"
            type="date"
            label="Effective From"
            :error="fieldErrors.effective_from"
            data-problem="effective_from"
            :required="true"
            :disabled="isLockedNonDraft"
            @update:model-value="clearError('effective_from')"
          />

          <FormInput
            v-model="form.effective_to"
            type="date"
            label="Effective To"
            :error="fieldErrors.effective_to"
            data-problem="effective_to"
            :required="true"
            :disabled="isLockedNonDraft"
            @update:model-value="clearError('effective_to')"
          />

          <FormInput
            :model-value="form.termination_notice_days || ''"
            type="number"
            :min="0"
            label="Termination Notice (Days)"
            :disabled="isLockedNonDraft"
            @update:model-value="(v) => (form.termination_notice_days = v === '' ? 0 : Number(v))"
          />
        </div>

        <FormCheckboxCard
          v-model="form.auto_renew"
          :expand-when-checked="true"
          label="Auto-Renew Contract"
          description="Automatically renews at term expiry unless prior written notice is issued."
          :disabled="isLockedNonDraft"
        >
          <FormInput
            :model-value="form.renewal_notice_days"
            type="number"
            :min="1"
            label="Renewal Notice Window (Days)"
            :error="fieldErrors.renewal_notice_days"
            data-problem="renewal_notice_days"
            :required="form.auto_renew"
            :disabled="isLockedNonDraft"
            @update:model-value="
              (v) => {
                form.renewal_notice_days = v === '' ? 0 : Number(v);
                clearError('renewal_notice_days');
              }
            "
          />
        </FormCheckboxCard>
      </div>

      <!-- Collapsed by Default: Optional Advance, Retention & Defect Liability -->
      <BaseCollapsible title="Advance Payment, Retention & Defect Liability" :default-open="false" radius="lg">
        <div class="form-grid-3">
          <FormInput
            :model-value="form.advance_percent"
            type="number"
            :min="0"
            :max="100"
            label="Advance Payment (%)"
            :disabled="isLockedNonDraft"
            @update:model-value="handleAdvancePercentInput"
          />

          <FormInput
            :model-value="form.advance_amount"
            type="number"
            :min="0"
            :label="`Advance Amount (${activeCurrencyCode})`"
            :disabled="isLockedNonDraft"
            @update:model-value="handleAdvanceAmountInput"
          />

          <FormInput
            :model-value="form.retention_percent"
            type="number"
            :min="0"
            :max="100"
            label="Retention (%)"
            :disabled="isLockedNonDraft"
            @update:model-value="(v) => (form.retention_percent = v === '' ? 0 : Number(v))"
          />

          <FormInput
            :model-value="form.defect_liability_days"
            type="number"
            :min="0"
            label="Defect Liability (Days)"
            :disabled="isLockedNonDraft"
            @update:model-value="(v) => (form.defect_liability_days = v === '' ? 0 : Number(v))"
          />

          <FormInput
            :model-value="
              computedDefectLiabilityEnd ? formatDisplayDate(computedDefectLiabilityEnd) : '—'
            "
            label="Defect Liability Ends"
            :disabled="true"
          />
        </div>
      </BaseCollapsible>
    </div>

    <!-- TAB 2: CONTRACT LINES (Always ≥1 Default Row) -->
    <div v-show="activeTab === 'lines'" class="tab-stack">
      <div class="subtable-card" data-problem="lines">
        <div class="subtable-summary-bar">
          <div class="subtable-heading">
            <h2 class="subtable-title">Contract Line Items</h2>
            <p class="subtable-desc">
              {{
                isAwardLinked
                  ? 'Lines inherited from Award Recommendation with agreed unit prices and schedules.'
                  : 'Define contracted items, agreed unit rates, tax treatment, and delivery lead times.'
              }}
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Lines Total</span>
            <span class="subtable-stat-value tabular-nums">
              <MoneyValue :value="formatCurrency(linesTotalValue, activeCurrencyCode)" />
            </span>
          </div>
        </div>

        <DynamicSubTable
          v-model="lines"
          :columns="lineColumns"
          entity-name="Contract Line"

          :new-row-factory="() => makeDefaultLine(lines.length + 1)"
          :can-add-row="!isAwardLinesLocked"
          :can-delete="!isAwardLinesLocked"
          :can-duplicate="!isAwardLinesLocked"
        >
          <template #cell-line_value="{ row }">
            <span class="cell-readonly-amount tabular-nums">
              <MoneyValue :value="formatCurrency(Number(row.line_value || 0), activeCurrencyCode)" />
            </span>
          </template>

          <template #expand-modal="{ row, onChange }">
            <div class="expand-modal-stack">
              <div class="modal-grid-2">
                <FormSelect
                  :model-value="row.product_id"
                  label="Item / Product"
                  placeholder="Select Product"
                  :options="productOptions"
                  :searchable="true"
                  :disabled="isAwardLinesLocked"
                  :teleport="true"
                  @update:model-value="(v) => handleModalProductSelect(row, String(v || ''), onChange)"
                />
                <FormInput
                  :model-value="row.description"
                  label="Line Description"
                  :required="true"
                  :disabled="isAwardLinesLocked"
                  @update:model-value="(v) => onChange('description', String(v))"
                />
                <FormInput
                  :model-value="row.contracted_quantity"
                  type="number"
                  :min="0"
                  label="Contracted Quantity"
                  :disabled="isAwardLinesLocked"
                  @update:model-value="
                    (v) => onChange('contracted_quantity', v === '' ? 0 : Number(v))
                  "
                />
                <FormSelect
                  :model-value="row.measurement_id"
                  label="Unit of Measure"
                  placeholder="Select Unit"
                  :options="measurementOptions"
                  :disabled="isAwardLinesLocked"
                  :teleport="true"
                  @update:model-value="(v) => onChange('measurement_id', String(v || ''))"
                />
                <FormInput
                  :model-value="row.unit_price"
                  type="number"
                  :min="0"
                  :label="`Unit Price (${activeCurrencyCode})`"
                  :disabled="isAwardLinesLocked"
                  @update:model-value="(v) => onChange('unit_price', v === '' ? 0 : Number(v))"
                />
                <FormInput
                  :model-value="formatCurrency(Number(row.line_value || 0), activeCurrencyCode)"
                  label="Computed Line Value"
                  :disabled="true"
                />
                <FormSelect
                  :model-value="row.tax_rate_id"
                  label="Tax Rate"
                  placeholder="Select Tax"
                  :options="taxRateOptions"
                  :disabled="isAwardLinesLocked"
                  :teleport="true"
                  @update:model-value="(v) => onChange('tax_rate_id', String(v || ''))"
                />
                <FormInput
                  :model-value="row.lead_time_days ?? ''"
                  type="number"
                  :min="0"
                  label="Lead Time (Days)"
                  :disabled="isAwardLinesLocked"
                  @update:model-value="
                    (v) => onChange('lead_time_days', v === '' ? null : Number(v))
                  "
                />
                <FormSelect
                  :model-value="row.procurement_category_id"
                  label="Category Override"
                  placeholder="Use Contract Category"
                  :options="categoryOptions"
                  :clearable="true"
                  :disabled="isAwardLinesLocked"
                  :teleport="true"
                  @update:model-value="(v) => onChange('procurement_category_id', String(v || ''))"
                />
              </div>
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>

    <!-- TAB 3: MILESTONES (Always ≥1 Default Row) -->
    <div v-show="activeTab === 'milestones'" class="tab-stack">
      <div class="subtable-card">
        <div class="subtable-summary-bar">
          <div class="subtable-heading">
            <h2 class="subtable-title">Payment &amp; Delivery Milestones</h2>
            <p class="subtable-desc">
              Define deliverable milestones, target completion dates, and payment-trigger percentages.
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Scheduled</span>
            <span class="subtable-stat-value tabular-nums">
              <MoneyValue :value="formatCurrency(milestonesTotalValue, activeCurrencyCode)" /> ({{ milestonesTotalPercent }}%)
            </span>
          </div>
        </div>

        <DynamicSubTable
          v-model="milestones"
          :columns="milestoneColumns"
          entity-name="Milestone"

          :new-row-factory="() => makeDefaultMilestone(milestones.length + 1)"
          :can-add-row="!isLockedNonDraft"
          :can-delete="!isLockedNonDraft"
          :can-duplicate="!isLockedNonDraft"
        >
          <template #expand-modal="{ row, onChange }">
            <div class="expand-modal-stack">
              <div class="modal-grid-2">
                <FormInput
                  :model-value="row.name"
                  label="Milestone Name"
                  :disabled="isLockedNonDraft"
                  @update:model-value="(v) => onChange('name', String(v))"
                />
                <FormInput
                  :model-value="row.deliverable"
                  label="Deliverable"
                  :disabled="isLockedNonDraft"
                  @update:model-value="(v) => onChange('deliverable', String(v))"
                />
                <FormInput
                  :model-value="row.planned_date"
                  type="date"
                  label="Planned Date"
                  :disabled="isLockedNonDraft"
                  @update:model-value="(v) => onChange('planned_date', String(v))"
                />
                <FormSelect
                  :model-value="row.procurement_contract_line_id"
                  label="Linked Contract Line"
                  placeholder="Select Contract Line"
                  :options="contractLineSelectOptions"
                  :disabled="isLockedNonDraft"
                  :teleport="true"
                  @update:model-value="
                    (v) => onChange('procurement_contract_line_id', String(v || ''))
                  "
                />
                <FormInput
                  :model-value="row.milestone_percent"
                  type="number"
                  :min="0"
                  :max="100"
                  label="Share of Contract (%)"
                  :disabled="isLockedNonDraft"
                  @update:model-value="(v) => handleModalMilestonePercent(v, onChange)"
                />
                <FormInput
                  :model-value="row.milestone_value"
                  type="number"
                  :min="0"
                  :label="`Milestone Value (${activeCurrencyCode})`"
                  :disabled="isLockedNonDraft"
                  @update:model-value="(v) => handleModalMilestoneValue(v, onChange)"
                />
              </div>

              <FormCheckbox
                :model-value="Boolean(row.is_payment_trigger)"
                label="Payment Trigger"
                description="Milestone acceptance permits supplier invoicing against this contract."
                :disabled="isLockedNonDraft"
                @update:model-value="(v) => onChange('is_payment_trigger', Boolean(v))"
              />

              <FormTextarea
                :model-value="row.description"
                label="Milestone Description"
                :rows="3"
                :disabled="isLockedNonDraft"
                @update:model-value="(v) => onChange('description', String(v))"
              />
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>

    <!-- TAB 4: CLAUSES (Always ≥1 Default / Mandatory Row) -->
    <div v-show="activeTab === 'clauses'" class="tab-stack">
      <div class="subtable-card" data-problem="clauses">
        <div class="subtable-summary-bar">
          <div class="subtable-heading">
            <h2 class="subtable-title">Contract Clauses</h2>
            <p class="subtable-desc">
              Standard legal library clauses and negotiated deviations governing this agreement.
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Clauses</span>
            <span class="subtable-stat-value tabular-nums">{{ clauses.length }}</span>
          </div>
        </div>

        <BaseAlert
          v-if="clauses.length > 0 && missingMandatoryClauses.length > 0"
          type="subtle"
          status="warning"
          :title="`${missingMandatoryClauses.length} Mandatory Clause(s) Missing`"
          :description="`Required for this contract scope: ${missingMandatoryClauses.map((c) => c.title).join(', ')}.`"
        >
          <template #title-badge>
            <BaseBadge color="warning" size="sm">Required</BaseBadge>
          </template>
          <template #button>
            <AppButton variant="secondary-gray" size="md" @click="restoreMissingMandatoryClauses">
              <template #icon-left><RotateCcw :size="14" /></template>
              Restore Clauses
            </AppButton>
          </template>
        </BaseAlert>

        <BaseAlert
          v-if="unresolvedClausePlaceholders.length > 0"
          type="subtle"
          status="info"
          title="Unresolved Clause Placeholders"
          :description="`Complete Tab 1 fields to auto-fill: ${unresolvedClausePlaceholders.join(', ')}.`"
        >
          <template #title-badge>
            <BaseBadge color="blue" size="sm">Auto-Fill</BaseBadge>
          </template>
        </BaseAlert>

        <DynamicSubTable
          :model-value="clauses"
          :columns="clauseColumns"
          entity-name="Clause"

          :new-row-factory="() => makeDefaultClause(computeNextClauseNumber(clauses))"
          :can-add-row="!isLockedNonDraft"
          :can-delete="!isLockedNonDraft"
          :can-duplicate="!isLockedNonDraft"
          @update:model-value="(rows) => handleClausesModelUpdate(rows as ClauseDraft[])"
        >
          <template #cell-procurement_clause_id="{ row }">
            <FormSelect
              :model-value="row.procurement_clause_id"
              placeholder="Select Library Clause"
              :options="getClauseLibraryOptionsForRow(row)"
              :disabled="isLockedNonDraft || isClauseRowMandatory(row)"
              :teleport="true"
              @update:model-value="(v) => handleInlineClauseSelect(row as ClauseDraft, String(v || ''))"
            />
          </template>

          <template #expand-modal="{ row, onChange }">
            <div class="expand-modal-stack">
              <div class="modal-grid-2">
                <FormInput
                  :model-value="row.clause_number"
                  label="Clause Number"
                  :disabled="isLockedNonDraft"
                  @update:model-value="(v) => onChange('clause_number', String(v))"
                />
                <FormSelect
                  :model-value="row.procurement_clause_id"
                  label="Library Clause Template"
                  placeholder="Select Library Clause"
                  :options="getClauseLibraryOptionsForRow(row)"
                  :disabled="isLockedNonDraft || isClauseRowMandatory(row)"
                  :teleport="true"
                  @update:model-value="(v) => handleModalClauseSelect(row, String(v || ''), onChange)"
                />
                <FormInput
                  :model-value="row.title"
                  label="Clause Name"
                  :disabled="isLockedNonDraft || isClauseRowMandatory(row)"
                  @update:model-value="(v) => onChange('title', String(v))"
                />
                <FormInput
                  :model-value="row.is_modified ? 'Modified from Library' : 'Standard / Custom'"
                  label="Deviation Status"
                  :disabled="true"
                />
              </div>

              <FormTextarea
                :model-value="row.body"
                label="Agreed Clause Text"
                :rows="5"
                :disabled="isLockedNonDraft"
                @update:model-value="(v) => handleModalClauseBodyChange(row, String(v), onChange)"
              />
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>

    <!-- TAB 5: SIGNATORIES (Always ≥1 Default Row) -->
    <div v-show="activeTab === 'signatories'" class="tab-stack">
      <div class="subtable-card">
        <div class="subtable-summary-bar">
          <div class="subtable-heading">
            <h2 class="subtable-title">Contract Signatories</h2>
            <p class="subtable-desc">
              Authorized buyer and supplier representatives required to execute this contract.
            </p>
          </div>
          <div class="subtable-stat-outline">
            <span class="subtable-stat-label">Signatories</span>
            <span class="subtable-stat-value tabular-nums">{{ signatories.length }}</span>
          </div>
        </div>

        <DynamicSubTable
          v-model="signatories"
          :columns="signatoryColumns"
          entity-name="Signatory"

          :new-row-factory="() => makeDefaultSignatory(signatories.length + 1)"
          :can-add-row="!isLockedNonDraft"
          :can-delete="!isLockedNonDraft"
          :can-duplicate="!isLockedNonDraft"
        >
          <template #expand-modal="{ row, onChange }">
            <div class="expand-modal-stack">
              <div class="modal-grid-2">
                <FormInput
                  :model-value="row.signer_name"
                  label="Signer Full Name"
                  :disabled="isLockedNonDraft"
                  @update:model-value="(v) => onChange('signer_name', String(v))"
                />
                <FormInput
                  :model-value="row.signer_title"
                  label="Title / Role"
                  :disabled="isLockedNonDraft"
                  @update:model-value="(v) => onChange('signer_title', String(v))"
                />
                <FormSelect
                  :model-value="row.side"
                  label="Signatory Side"
                  placeholder="Select Side"
                  :options="signatorySideOptions"
                  :disabled="isLockedNonDraft"
                  :teleport="true"
                  @update:model-value="(v) => onChange('side', String(v || 'supplier'))"
                />
              </div>
              <FormCheckbox
                :model-value="Boolean(row.is_required)"
                label="Required Signatory"
                description="Signatory must execute the contract before it can activate."
                :disabled="isLockedNonDraft"
                @update:model-value="(v) => onChange('is_required', Boolean(v))"
              />
            </div>
          </template>
        </DynamicSubTable>
      </div>
    </div>
  </div>
</template>

<style scoped>
.create-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  font-family: var(--qmt-font-family-sans);
}

.create-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  background: transparent;
}

.top-bar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tabs-row {
  display: flex;
  align-items: center;
}

.tab-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
}

.form-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 1024px) {
  .form-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .form-grid-3 {
    grid-template-columns: 1fr;
  }
}

.subtable-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
}

.subtable-summary-bar {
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

.subtable-desc {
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
}

.cell-readonly-amount {
  display: inline-block;
  padding: 0 12px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.expand-modal-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 640px) {
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}
</style>
