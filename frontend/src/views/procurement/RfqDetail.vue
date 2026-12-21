<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  ListChecks, Users, Megaphone, MessageSquare, Lock, Award, MoreVertical, Filter, RotateCcw, Copy, ExternalLink, Plus, CheckCircle2, XCircle, Send, ChevronRight, ChevronLeft, Ban, Check, Receipt, RefreshCw, Paperclip, BarChart3, FileText, ArrowRight, Edit2, Globe, X, CornerUpLeft, Eye, Upload, ShieldAlert
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge, { type BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseStepper, { type BaseStepperItem } from '../../components/common/workflow/BaseStepper.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import UnderlineTabs, { type UnderlineTabItem } from '../../components/common/navigation/UnderlineTabs.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormFileUpload from '../../components/common/forms/FormFileUpload.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import {
  getEntityLabel,
  getUnitLabel,
  getCategoryLabel,
  getMethodLabel,
  getBuyerLabel,
  getLocationLabel,
  getPlanLineLabel,
  currencyOptions,
  formatMoney
} from './purchaseRequisitionData';
import { demandConsolidationsStore } from './demandConsolidationData';
import {
  policyExceptionsStore,
  policyExceptionTypeOptions,
  type PolicyExceptionType,
  generateExceptionNumber,
  getExceptionTypeLabel,
  getExceptionStatusLabel,
  getPolicyExceptionForRfq
} from './policyExceptionData';
import { committeeMandatesStore } from './procurementCommitteeMandateData';
import {
  rfqSupplierDocumentsStore,
  rfqClarificationsStore,
  bidSubmissionsStore,
  bidOpeningsStore,
  committeeAttendancesStore,
  quotationEvaluationsStore,
  quotationEvaluationScoresStore,
  awardRecommendationsStore,
  awardRecommendationLinesStore,
  sourcingActivityLogsStore,
  activePortalSupplierId,
  sourcingCommitteeOptions,
  bidEnvelopeTypeOptions,
  evaluationStageOptions,
  type BidEnvelopeType,
  type DocumentReviewResult,
  type EvaluationStage,
  isTenderMethod,
  generateAwardNumber,
  getOpeningAttendances,
  createDefaultOpeningAttendance,
  getQuotationLines,
  getRfqById,
  getRfqTenderDetail,
  getRfqLines,
  getRfqSuppliers,
  getRfqCriteria,
  getCriterionById,
  getRfqRequiredDocs,
  getRfqPublications,
  getRfqClarifications,
  getRfqBidSubmissions,
  getRfqBidOpenings,
  getRfqQuotations,
  getRfqEvaluations,
  getEvaluationScores,
  getAwardsForRfq,
  getAwardLines,
  getAwardSupplierSummary,
  getAwardBasisLabel,
  getAwardBasisColor,
  getAwardStatusLabel,
  getAwardStatusColor,
  getRfqStatusLabel,
  getRfqStatusColor,
  getRfqLineStatusLabel,
  getRfqLineStatusColor,
  getRfqSupplierStatusLabel,
  getRfqSupplierStatusColor,
  getInvitationMethodLabel,
  getPublicationChannelLabel,
  getRequiredDocTypeLabel,
  getDocReviewLabel,
  getDocReviewColor,
  getBidEnvelopeLabel,
  getBidEnvelopeColor,
  getBidSubmissionStatusLabel,
  getBidSubmissionStatusColor,
  getBidOpeningStatusLabel,
  getBidOpeningStatusColor,
  getQuotationStatusLabel,
  getQuotationStatusColor,
  getEvaluationStageLabel,
  getEvaluationStageColor,
  getEvaluationStatusLabel,
  getEvaluationStatusColor,
  getSourcingSupplierLabel,
  getSourcingSupplierLogo,
  getSourcingSupplierEmail,
  getSupplierForRfqSupplier,
  getSupplierLogoForRfqSupplier,
  getSourcingCommitteeLabel,
  getPaymentTermLabel,
  getIncotermLabel,
  getScoringMethodLabel,
  releaseRfqRequisitionLines,
  syncKnockoutDocumentFail,
  computeAndFinaliseEvaluation,
  generateSubmissionNumber,
  generateOpeningNumber,
  generateEvaluationNumber,
  populateWalkthroughBiddingResponses,
  populateWalkthroughEvaluationDraft
} from './sourcingData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const rfqId = computed(() => Number(route.params.id));
const rfq = computed(() => getRfqById(rfqId.value));
const tenderDetail = computed(() => getRfqTenderDetail(rfqId.value));
const lines = computed(() => getRfqLines(rfqId.value));
const suppliers = computed(() => getRfqSuppliers(rfqId.value));
const criteria = computed(() => getRfqCriteria(rfqId.value));
const requiredDocs = computed(() => getRfqRequiredDocs(rfqId.value));
const publications = computed(() => getRfqPublications(rfqId.value));
const clarifications = computed(() => getRfqClarifications(rfqId.value));
const submissions = computed(() => getRfqBidSubmissions(rfqId.value));
const openings = computed(() => getRfqBidOpenings(rfqId.value));
const quotations = computed(() => getRfqQuotations(rfqId.value));
const evaluations = computed(() => getRfqEvaluations(rfqId.value));
const linkedAwards = computed(() => getAwardsForRfq(rfqId.value));
const linkedPolicyException = computed(() => getPolicyExceptionForRfq(rfqId.value));

const linkedConsolidation = computed(() =>
  rfq.value?.demand_consolidation_id
    ? demandConsolidationsStore.value.find((w) => w.id === rfq.value!.demand_consolidation_id) ?? null
    : null
);

const reissuedFromRfq = computed(() =>
  rfq.value?.reissued_from_rfq_id ? getRfqById(rfq.value.reissued_from_rfq_id) : null
);

const supplierDocuments = computed(() => {
  const sIds = new Set(suppliers.value.map((s) => s.id));
  return rfqSupplierDocumentsStore.value.filter((d) => sIds.has(d.rfq_supplier_id));
});

const knockoutFailures = computed(() => {
  const knockoutDocIds = new Set(requiredDocs.value.filter((d) => d.is_knockout).map((d) => d.id));
  return supplierDocuments.value.filter(
    (sd) => knockoutDocIds.has(sd.rfq_required_document_id) && sd.review_result_lookup_value_id === 'non_compliant'
  );
});

const responsiveQuotationCount = computed(
  () =>
    quotations.value.filter(
      (q) => !['superseded', 'expired'].includes(q.quotation_status_lookup_value_id)
    ).length
);

const belowMinimumQuotes = computed(() => {
  if (!rfq.value) return false;
  if (['draft', 'approved', 'issued', 'open'].includes(rfq.value.rfq_status_lookup_value_id)) return false;
  return responsiveQuotationCount.value < rfq.value.minimum_quotations;
});

const hasApprovedException = computed(
  () => linkedPolicyException.value?.policy_exception_status_lookup_value_id === 'approved'
);

const hasActiveException = computed(() => {
  const st = linkedPolicyException.value?.policy_exception_status_lookup_value_id;
  return st === 'draft' || st === 'submitted' || st === 'approved';
});

const missingBelowMinException = computed(
  () =>
    belowMinimumQuotes.value &&
    !hasActiveException.value &&
    !rfq.value?.below_minimum_reason.trim()
);

// ─── Policy Exception In-Page Bottom Drawer (Matches PurchaseRequisitionDetail) ─
const showExceptionDrawer = ref(false);
const exceptionDrawerError = ref('');
const exceptionForm = ref({
  exception_type_lookup_value_id: 'below_minimum_quotations' as PolicyExceptionType,
  requested_amount: 0,
  available_amount: '',
  budget_line_id: '',
  expires_at: '',
  justification: ''
});

const openExceptionDrawer = () => {
  if (!rfq.value) return;
  exceptionDrawerError.value = '';
  exceptionForm.value = {
    exception_type_lookup_value_id: 'below_minimum_quotations',
    requested_amount: rfq.value.estimated_value,
    available_amount: String(rfq.value.estimated_value),
    budget_line_id: '',
    expires_at: '',
    justification: rfq.value.below_minimum_reason.trim()
  };
  showExceptionDrawer.value = true;
};

const openFullExceptionForm = () => {
  if (!rfq.value) return;
  showExceptionDrawer.value = false;
  router.push({
    path: '/procurement/policy-exceptions/create',
    query: {
      rfqId: String(rfq.value.id),
      sourceKind: 'rfq',
      type: exceptionForm.value.exception_type_lookup_value_id
    }
  });
};

const saveExceptionFromDrawer = (submitNow: boolean) => {
  if (!rfq.value) return;
  if (!exceptionForm.value.justification.trim()) {
    exceptionDrawerError.value = 'Provide a clear justification for this policy exception.';
    return;
  }
  exceptionDrawerError.value = '';
  const newId = Math.max(0, ...policyExceptionsStore.value.map((p) => p.id)) + 1;
  const exNo = generateExceptionNumber();
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const buyerName = getBuyerLabel(rfq.value.buyer_employee_id);
  const availNum =
    exceptionForm.value.available_amount !== '' && !Number.isNaN(Number(exceptionForm.value.available_amount))
      ? Number(exceptionForm.value.available_amount)
      : null;

  policyExceptionsStore.value.unshift({
    id: newId,
    uuid: `pex-${newId}`,
    exception_number: exNo,
    exception_type_lookup_value_id: exceptionForm.value.exception_type_lookup_value_id,
    source_kind: 'rfq',
    purchase_requisition_id: null,
    rfq_id: rfq.value.id,
    purchase_order_id: null,
    source_document_number: rfq.value.rfq_number,
    source_document_title: rfq.value.title,
    requested_amount: Number(exceptionForm.value.requested_amount) || rfq.value.estimated_value,
    available_amount: availNum,
    currency_id: rfq.value.currency_id,
    justification: exceptionForm.value.justification.trim(),
    expires_at: exceptionForm.value.expires_at || null,
    supplier_id: null,
    budget_line_id: exceptionForm.value.budget_line_id.trim() || null,
    entity_id: rfq.value.entity_id,
    requester_name: buyerName,
    requester_role: 'Procurement Buyer',
    requester_avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=160&h=160&fit=crop&crop=faces',
    submitted_at: stamp,
    approved_at: null,
    decision_note: '',
    policy_exception_status_lookup_value_id: submitNow ? 'submitted' : 'draft',
    state: 'active'
  });

  sourcingActivityLogsStore.value.unshift({
    id: Date.now(),
    entityType: 'rfq',
    entityId: rfq.value.id,
    actor: buyerName,
    action: `${submitNow ? 'submitted' : 'drafted'} Policy Exception ${exNo} (${getExceptionTypeLabel(exceptionForm.value.exception_type_lookup_value_id)}).`,
    timestamp: formatDisplayDate(new Date().toISOString().split('T')[0]),
    linkLabel: `Open ${exNo}`,
    linkTo: `/procurement/policy-exceptions/${newId}`
  });

  showExceptionDrawer.value = false;
  toast.success(
    submitNow
      ? `Policy Exception ${exNo} submitted and linked to ${rfq.value.rfq_number}.`
      : `Policy Exception ${exNo} saved as draft.`
  );
};

const latestApprovedEvaluation = computed(
  () =>
    [...evaluations.value]
      .reverse()
      .find((e) => e.evaluation_status_lookup_value_id === 'approved' && !!e.finalised_at) ?? null
);

const technicalEvalApproved = computed(() =>
  evaluations.value.some(
    (e) =>
      e.stage_lookup_value_id === 'technical' &&
      e.evaluation_status_lookup_value_id === 'approved' &&
      !!e.finalised_at
  )
);

const unopenedEnvelopeCount = computed(
  () => submissions.value.filter((b) => b.bid_submission_status_lookup_value_id === 'received').length
);

const canRecordQuotationNow = computed(() => {
  if (!rfq.value) return false;
  return ['issued', 'open', 'closed'].includes(rfq.value.rfq_status_lookup_value_id);
});

// ─── 2-Tab Detail Architecture (Tab 1: Progress [Stepper] | Tab 2: RFQ Details) ─
type MainTabId = 'progress' | 'details';
const activeMainTab = ref<MainTabId>('progress');

const mainTabs = computed<BaseTabItem<MainTabId>[]>(() => [
  { id: 'progress', label: 'Progress', icon: BarChart3 },
  { id: 'details', label: 'RFQ Details', icon: FileText }
]);

type StageId = 'setup' | 'bidding' | 'opening' | 'evaluation' | 'award';
const stageOrder: StageId[] = ['setup', 'bidding', 'opening', 'evaluation', 'award'];

const liveStageId = computed<StageId>(() => {
  const s = rfq.value?.rfq_status_lookup_value_id ?? 'draft';
  if (s === 'draft' || s === 'approved') return 'setup';
  if (s === 'issued' || s === 'open') return 'bidding';
  if (s === 'closed') return 'opening';
  if (s === 'under_evaluation') return 'evaluation';
  return 'award';
});

const liveStageIndex = computed(() => stageOrder.indexOf(liveStageId.value));
const inspectedStage = ref<StageId>('setup');

watch(
  [rfqId, liveStageId],
  () => {
    inspectedStage.value = liveStageId.value;
  },
  { immediate: true }
);

const isInspectingCompletedStage = computed(() => {
  const inspIdx = stageOrder.indexOf(inspectedStage.value);
  return inspIdx < liveStageIndex.value;
});

const isScopeOpen = ref(false);
const isComplianceMatrixOpen = ref(false);

const respondedSupplierCount = computed(
  () =>
    suppliers.value.filter((s) =>
      ['responded', 'awarded', 'evaluated'].includes(s.rfq_supplier_status_lookup_value_id) || Boolean(s.responded_at)
    ).length
);

const biddingCountdown = computed<{ label: string; color: 'success' | 'error' | 'blue' }>(() => {
  if (!rfq.value) return { label: '—', color: 'blue' };
  const st = rfq.value.rfq_status_lookup_value_id;
  if (!['issued', 'open'].includes(st) || rfq.value.quotations_finalized_at) {
    return { label: 'Bidding Closed', color: 'blue' };
  }
  const closingMs = new Date(rfq.value.closing_at).getTime();
  if (Number.isNaN(closingMs)) return { label: 'Open', color: 'success' };
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((closingMs - todayStart.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) {
    return { label: diffDays === 0 ? 'Closes Today' : 'Past Closing', color: 'error' };
  }
  if (diffDays <= 10) {
    return { label: `${diffDays} Day${diffDays === 1 ? '' : 's'} Left`, color: 'error' };
  }
  return { label: `${diffDays} Days Left`, color: 'success' };
});

// Secondary Underline Tabs inside Stage 1 & Stage 2
type Stage1SubTab = 'rubric' | 'docs' | 'suppliers' | 'publications';
const stage1SubTab = ref<Stage1SubTab>('rubric');
const stage1SubTabs = computed<UnderlineTabItem<Stage1SubTab>[]>(() => {
  const list: UnderlineTabItem<Stage1SubTab>[] = [
    { id: 'rubric', label: 'Evaluation Criteria', count: criteria.value.length },
    { id: 'docs', label: 'Required Documents', count: requiredDocs.value.length },
    { id: 'suppliers', label: 'Suppliers', count: suppliers.value.length }
  ];
  if (rfq.value?.is_public || publications.value.length > 0) {
    list.push({ id: 'publications', label: 'Publications', count: publications.value.length });
  }
  return list;
});

type Stage2SubTab = 'suppliers' | 'clarifications' | 'publications';
const stage2SubTab = ref<Stage2SubTab>('suppliers');
const unansweredClarificationCount = computed(
  () => clarifications.value.filter((c) => !c.is_addendum && !c.answer.trim()).length
);
const stage2SubTabs = computed<UnderlineTabItem<Stage2SubTab>[]>(() => {
  const list: UnderlineTabItem<Stage2SubTab>[] = [
    {
      id: 'suppliers',
      label: 'Suppliers',
      count: `${respondedSupplierCount.value}/${suppliers.value.length} Responded`
    },
    {
      id: 'clarifications',
      label: 'Clarifications',
      count: clarifications.value.length,
      countColor: unansweredClarificationCount.value > 0 ? 'warning' : undefined
    }
  ];
  if (rfq.value?.is_public || publications.value.length > 0) {
    list.push({ id: 'publications', label: 'Publications', count: publications.value.length });
  }
  return list;
});

type Stage3SubTab = 'envelopes' | 'sessions';
const stage3SubTab = ref<Stage3SubTab>('envelopes');

// Mandated Bid Opening Committee resolved automatically from ProcurementCommitteeMandate (procurement-v4.sql Lines 516–542)
const resolvedOpeningMandate = computed(() => {
  const est = rfq.value?.estimated_value ?? 0;
  const active = committeeMandatesStore.value.filter(
    (m) => m.purpose === 'bid_opening' && m.state === 'active'
  );
  const matched = active.find(
    (m) =>
      (m.minimum_amount === null || est >= m.minimum_amount) &&
      (m.maximum_amount === null || est <= m.maximum_amount)
  );
  return matched ?? active[0] ?? null;
});
const mandatedOpeningCommitteeId = computed(() =>
  resolvedOpeningMandate.value ? `COM-${resolvedOpeningMandate.value.committee_id}` : 'COM-31'
);
const mandatedOpeningQuorum = computed(() => resolvedOpeningMandate.value?.quorum ?? 3);
const mandatedOpeningLabel = computed(() => {
  const m = resolvedOpeningMandate.value;
  if (!m) return 'Tender Committee (COM-31) · Quorum 3';
  return `${m.committee_name} (${m.committee_code}) · Quorum ${m.quorum} signed`;
});

// Linear Envelope Control: Stage 3 always opens Single (single-envelope) OR Technical (two-envelope); Financial opens inside Stage 4 after Technical Eval passes!
const stage3TargetEnvelope = computed<BidEnvelopeType>(() =>
  tenderDetail.value?.is_two_envelope ? 'technical' : 'single'
);
const allowedPhysicalEnvelopeOptions = computed(() => {
  if (tenderDetail.value?.is_two_envelope) {
    return bidEnvelopeTypeOptions.filter((o) => o.value !== 'single');
  }
  return bidEnvelopeTypeOptions.filter((o) => o.value === 'single');
});
const stage3TargetEnvelopes = computed(() =>
  submissions.value.filter((b) => b.envelope_type_lookup_value_id === stage3TargetEnvelope.value)
);
const stage3OpenedCount = computed(
  () => stage3TargetEnvelopes.value.filter((b) => b.bid_submission_status_lookup_value_id === 'opened').length
);
const stage3SealedCount = computed(
  () => stage3TargetEnvelopes.value.filter((b) => b.bid_submission_status_lookup_value_id === 'received').length
);
const stage3DraftOpening = computed(
  () =>
    openings.value.find(
      (o) => !o.finalised_at && o.envelope_type_lookup_value_id === stage3TargetEnvelope.value
    ) ?? null
);
const stage3FinalisedOpening = computed(
  () =>
    openings.value.find(
      (o) => Boolean(o.finalised_at) && o.envelope_type_lookup_value_id === stage3TargetEnvelope.value
    ) ?? null
);
const sortedStage3Submissions = computed(() => {
  if (!tenderDetail.value?.is_two_envelope) return submissions.value;
  return [...submissions.value].sort((a, b) => {
    const order = (t: BidEnvelopeType) => (t === 'technical' ? 0 : t === 'single' ? 1 : 2);
    return order(a.envelope_type_lookup_value_id) - order(b.envelope_type_lookup_value_id);
  });
});

// Stage 4 Linear Financial Opening helpers (Two-Envelope tenders open Financial inside Stage 4 without returning to Stage 3)
const unopenedFinancialCount = computed(
  () =>
    submissions.value.filter(
      (b) =>
        b.envelope_type_lookup_value_id === 'financial' &&
        b.bid_submission_status_lookup_value_id === 'received'
    ).length
);
const draftFinancialOpening = computed(
  () => openings.value.find((o) => !o.finalised_at && o.envelope_type_lookup_value_id === 'financial') ?? null
);

const draftOpeningCount = computed(() => openings.value.filter((o) => !o.finalised_at).length);
const finalisedOpeningCount = computed(() => openings.value.filter((o) => Boolean(o.finalised_at)).length);
const canStartEvaluation = computed(() => {
  if (missingBelowMinException.value) return false;
  if (!tenderDetail.value?.is_sealed) return true;
  return Boolean(stage3FinalisedOpening.value) && stage3OpenedCount.value > 0;
});
const startEvaluationLockHint = computed(() => {
  if (canStartEvaluation.value) return '';
  const evalLabel = tenderDetail.value?.is_two_envelope ? 'Technical Evaluation' : 'Evaluation';
  if (missingBelowMinException.value) {
    return `Create a Policy Exception for below-minimum quotations (${responsiveQuotationCount.value} of ${rfq.value?.minimum_quotations}) before starting ${evalLabel}`;
  }
  if (stage3DraftOpening.value) {
    return `Sign committee quorum and finalise ${stage3DraftOpening.value.opening_number} before starting ${evalLabel}`;
  }
  const openAction = tenderDetail.value?.is_two_envelope
    ? 'Open Technical Envelopes'
    : 'Open Sealed Envelopes';
  return `${openAction} and finalise minutes before starting ${evalLabel}`;
});
const stage3HeaderBadge = computed<{ label: string; color: BadgeColor }>(() => {
  if (tenderDetail.value?.is_sealed) {
    if (stage3DraftOpening.value) return { label: 'Draft Minutes Open', color: 'warning' };
    if (stage3SealedCount.value > 0) {
      return {
        label: tenderDetail.value.is_two_envelope
          ? `${stage3SealedCount.value} Technical Sealed`
          : `${stage3SealedCount.value} Sealed`,
        color: 'warning'
      };
    }
    if (stage3FinalisedOpening.value) {
      return {
        label: tenderDetail.value.is_two_envelope ? 'Technical Opened' : 'All Opened',
        color: 'success'
      };
    }
    return { label: 'No Envelopes', color: 'gray' };
  }
  const minReq = rfq.value?.minimum_quotations ?? 1;
  if (responsiveQuotationCount.value >= minReq) {
    return { label: `${responsiveQuotationCount.value}/${minReq} Ready`, color: 'success' };
  }
  return { label: `Below Min (${responsiveQuotationCount.value}/${minReq})`, color: 'warning' };
});
const stage3SubTabs = computed<UnderlineTabItem<Stage3SubTab>[]>(() => [
  {
    id: 'envelopes',
    label: 'Envelopes',
    count: tenderDetail.value?.is_two_envelope
      ? `${stage3OpenedCount.value}/${stage3TargetEnvelopes.value.length} Technical Opened`
      : `${stage3OpenedCount.value}/${stage3TargetEnvelopes.value.length} Opened`,
    countColor: stage3SealedCount.value > 0 ? 'warning' : undefined
  },
  {
    id: 'sessions',
    label: 'Opening Sessions',
    count: openings.value.length,
    countColor: draftOpeningCount.value > 0 ? 'warning' : undefined
  }
]);

// ─── Stage 4: Linear Evaluation & Scoring State (QuotationEvaluation + Score 1:1) ─
type Stage4SubTab = 'bidders' | 'reports';
const stage4SubTab = ref<Stage4SubTab>('bidders');

const financialOpeningFinalised = computed(() =>
  openings.value.some(
    (o) => o.envelope_type_lookup_value_id === 'financial' && Boolean(o.finalised_at)
  )
);

// Strict Two-Envelope Price Wall: prices stay sealed everywhere in Stage 4 until Financial Opening is finalised
const arePricesUnsealedInStage4 = computed(
  () => !tenderDetail.value?.is_two_envelope || financialOpeningFinalised.value
);

const financialEvalApproved = computed(() =>
  evaluations.value.some(
    (e) =>
      e.stage_lookup_value_id === 'financial' &&
      e.evaluation_status_lookup_value_id === 'approved' &&
      Boolean(e.finalised_at)
  )
);

const combinedEvalApproved = computed(() =>
  evaluations.value.some(
    (e) =>
      e.stage_lookup_value_id === 'combined' &&
      e.evaluation_status_lookup_value_id === 'approved' &&
      Boolean(e.finalised_at)
  )
);

const isFinalEvaluationApproved = computed(() => {
  if (tenderDetail.value?.is_two_envelope) {
    return financialEvalApproved.value || combinedEvalApproved.value;
  }
  return Boolean(latestApprovedEvaluation.value);
});

const activeDraftEvaluation = computed(
  () =>
    [...evaluations.value]
      .reverse()
      .find((e) => !e.finalised_at && e.evaluation_status_lookup_value_id !== 'cancelled') ?? null
);

type Stage4Phase =
  | 'technical_scoring'
  | 'financial_opening'
  | 'financial_scoring'
  | 'combined_scoring'
  | 'ready_for_award';

const stage4Phase = computed<Stage4Phase>(() => {
  if (isFinalEvaluationApproved.value) return 'ready_for_award';
  if (tenderDetail.value?.is_two_envelope) {
    if (!technicalEvalApproved.value) return 'technical_scoring';
    if (!financialOpeningFinalised.value) return 'financial_opening';
    return 'financial_scoring';
  }
  return 'combined_scoring';
});

const getMandatedEvalForStage = (stage: EvaluationStage) => {
  if (!isTenderMethod(rfq.value?.purchase_method_id ?? '')) {
    return {
      committeeId: null as string | null,
      label: `Buyer Direct · ${rfq.value ? getBuyerLabel(rfq.value.buyer_employee_id) : 'Assigned Buyer'}`
    };
  }
  const purpose =
    stage === 'financial'
      ? 'financial_evaluation'
      : stage === 'technical'
        ? 'technical_evaluation'
        : 'combined_evaluation';
  const est = rfq.value?.estimated_value ?? 0;
  const active = committeeMandatesStore.value.filter(
    (m) => m.purpose === purpose && m.state === 'active'
  );
  const matched =
    active.find(
      (m) =>
        (m.minimum_amount === null || est >= m.minimum_amount) &&
        (m.maximum_amount === null || est <= m.maximum_amount)
    ) ?? active[0];
  if (matched) {
    return {
      committeeId: `COM-${matched.committee_id}`,
      label: `${matched.committee_name} (${matched.committee_code})`
    };
  }
  const fallbackId = stage === 'financial' ? 'COM-35' : 'COM-32';
  return {
    committeeId: fallbackId,
    label: getSourcingCommitteeLabel(fallbackId)
  };
};

const activeStageMandatedEval = computed(() => {
  const stage: EvaluationStage =
    activeDraftEvaluation.value?.stage_lookup_value_id ??
    (stage4Phase.value === 'financial_scoring' || stage4Phase.value === 'financial_opening'
      ? 'financial'
      : stage4Phase.value === 'technical_scoring'
        ? 'technical'
        : 'combined');
  return getMandatedEvalForStage(stage);
});

const isFinancialCriterion = (rc: (typeof criteria.value)[number]) => {
  const master = getCriterionById(rc.evaluation_criterion_id);
  return (
    master?.criterion_type_lookup_value_id === 'financial' ||
    master?.scoring_method_lookup_value_id === 'lowest_price'
  );
};

const isAutoLowestPriceCriterion = (rc: (typeof criteria.value)[number]) =>
  getCriterionById(rc.evaluation_criterion_id)?.scoring_method_lookup_value_id === 'lowest_price';

const isCriterionInEvalStage = (rc: (typeof criteria.value)[number], stage: EvaluationStage) => {
  if (stage === 'technical') return !isFinancialCriterion(rc);
  if (stage === 'financial') return isFinancialCriterion(rc);
  return true;
};

const activeStageManualCriteria = computed(() => {
  const ev = activeDraftEvaluation.value;
  if (!ev) return [];
  return criteria.value.filter(
    (rc) => isCriterionInEvalStage(rc, ev.stage_lookup_value_id) && !isAutoLowestPriceCriterion(rc)
  );
});

const allRfqEvaluationScores = computed(() => {
  const evalIds = new Set(evaluations.value.map((e) => e.id));
  return quotationEvaluationScoresStore.value.filter((s) =>
    evalIds.has(s.quotation_evaluation_id)
  );
});

const responsiveEvalQuotations = computed(() =>
  quotations.value.filter(
    (q) => !['superseded', 'expired', 'non_responsive'].includes(q.quotation_status_lookup_value_id)
  )
);

const getAutoLowestPriceInfo = (
  q: (typeof quotations.value)[number],
  rc: (typeof criteria.value)[number]
) => {
  if (!arePricesUnsealedInStage4.value) return null;
  const pool = responsiveEvalQuotations.value.length > 0 ? responsiveEvalQuotations.value : quotations.value;
  const validTotals = pool.map((x) => x.evaluated_total ?? x.grand_total).filter((v) => v > 0);
  if (validTotals.length === 0) return null;
  const lowest = Math.min(...validTotals);
  const val = q.evaluated_total ?? q.grand_total;
  const raw = val > 0 ? Math.round((lowest / val) * rc.maximum_score * 10) / 10 : 0;
  const weighted = rc.maximum_score > 0 ? Math.round(((raw / rc.maximum_score) * rc.weight_percent) * 10) / 10 : 0;
  return {
    raw,
    weighted,
    lowest,
    val,
    bidderCount: validTotals.length,
    isLowest: val > 0 && val <= lowest
  };
};

const getStoredCriterionScoreSummary = (quotationId: number, criterionId: number) => {
  const rows = allRfqEvaluationScores.value.filter(
    (s) => s.supplier_quotation_id === quotationId && s.rfq_evaluation_criterion_id === criterionId
  );
  if (rows.length === 0) return null;
  const avg = Math.round((rows.reduce((acc, s) => acc + Number(s.raw_score), 0) / rows.length) * 10) / 10;
  const latest = rows[rows.length - 1];
  return {
    count: rows.length,
    avg,
    isPass: rows.every((s) => s.is_pass !== false),
    remark: latest.remark || '',
    scoredBy: latest.scored_by
  };
};

const activeScoreCeilingWeight = computed(() => {
  if (!arePricesUnsealedInStage4.value) {
    return criteria.value
      .filter((rc) => !isFinancialCriterion(rc))
      .reduce((acc, rc) => acc + Number(rc.weight_percent || 0), 0);
  }
  return criteria.value.reduce((acc, rc) => acc + Number(rc.weight_percent || 0), 0);
});

const getBidderScoringSummary = (q: (typeof quotations.value)[number]) => {
  const isDisqualified = q.quotation_status_lookup_value_id === 'non_responsive';
  const reqManual = activeStageManualCriteria.value;
  let manualScored = 0;
  for (const rc of reqManual) {
    if (getStoredCriterionScoreSummary(q.id, rc.id)) manualScored += 1;
  }

  let weightedSum = 0;
  let hasAnyScore = false;
  let hasKnockoutFail = false;

  for (const rc of criteria.value) {
    if (!arePricesUnsealedInStage4.value && isFinancialCriterion(rc)) continue;
    const stored = getStoredCriterionScoreSummary(q.id, rc.id);
    if (stored) {
      hasAnyScore = true;
      const failed =
        !stored.isPass || (rc.minimum_pass_score !== null && stored.avg < rc.minimum_pass_score);
      if (rc.is_knockout && failed) hasKnockoutFail = true;
      if (rc.maximum_score > 0) {
        weightedSum += (stored.avg / rc.maximum_score) * rc.weight_percent;
      }
    } else if (isAutoLowestPriceCriterion(rc) && !isDisqualified) {
      const auto = getAutoLowestPriceInfo(q, rc);
      if (auto) {
        hasAnyScore = true;
        weightedSum += (auto.raw / rc.maximum_score) * rc.weight_percent;
      }
    }
  }

  const liveWeightedScore = hasAnyScore ? Math.round(weightedSum * 10) / 10 : null;
  const isFullyScored = isDisqualified || manualScored >= reqManual.length;

  return {
    isDisqualified,
    manualRequired: reqManual.length,
    manualScored,
    isFullyScored,
    liveWeightedScore,
    maxWeight: activeScoreCeilingWeight.value || 100,
    hasKnockoutFail
  };
};

const unscoredResponsiveBidders = computed(() =>
  responsiveEvalQuotations.value.filter((q) => !getBidderScoringSummary(q).isFullyScored)
);

const scoredResponsiveBidderCount = computed(
  () => responsiveEvalQuotations.value.length - unscoredResponsiveBidders.value.length
);

const canFinaliseActiveEvaluation = computed(() => {
  if (!activeDraftEvaluation.value) return false;
  if (missingBelowMinException.value) return false;
  if (responsiveEvalQuotations.value.length === 0) return false;
  return unscoredResponsiveBidders.value.length === 0;
});

const finaliseEvaluationLockHint = computed(() => {
  if (!activeDraftEvaluation.value || canFinaliseActiveEvaluation.value) return '';
  if (missingBelowMinException.value) {
    return `Create a Policy Exception for below-minimum quotations (${responsiveQuotationCount.value} of ${rfq.value?.minimum_quotations}) before finalising evaluation`;
  }
  if (responsiveEvalQuotations.value.length === 0) {
    return 'No responsive supplier quotations available to evaluate';
  }
  const missing = unscoredResponsiveBidders.value;
  const stageLabel = getEvaluationStageLabel(activeDraftEvaluation.value.stage_lookup_value_id);
  const names = missing
    .slice(0, 2)
    .map((q) => getSupplierForRfqSupplier(q.rfq_supplier_id))
    .join(', ');
  return `Click a bidder row to score remaining criteria for ${names}${missing.length > 2 ? ` +${missing.length - 2} more` : ''} before finalising ${stageLabel} Evaluation`;
});

const canCreateAwardNow = computed(() => {
  if (!rfq.value || linkedAwards.value.length > 0) return false;
  if (!isFinalEvaluationApproved.value) return false;
  if (belowMinimumQuotes.value && !hasApprovedException.value && !rfq.value.below_minimum_reason.trim()) {
    return false;
  }
  return responsiveEvalQuotations.value.length > 0;
});

const createAwardLockHint = computed(() => {
  if (canCreateAwardNow.value) return '';
  if (stage4Phase.value === 'technical_scoring') {
    return 'Finalise Technical Evaluation, open Financial Envelopes, and complete Financial Evaluation first';
  }
  if (stage4Phase.value === 'financial_opening') {
    return 'Open Financial Envelopes and finalise Financial Evaluation before creating an Award';
  }
  if (stage4Phase.value === 'financial_scoring') {
    return 'Finalise & Rank Financial Evaluation before creating an Award Recommendation';
  }
  if (stage4Phase.value === 'combined_scoring') {
    return 'Finalise & Rank Evaluation before creating an Award Recommendation';
  }
  if (belowMinimumQuotes.value && !hasApprovedException.value && !rfq.value?.below_minimum_reason.trim()) {
    return 'Obtain an approved Policy Exception for below-minimum quotations before creating an Award';
  }
  return 'Complete Evaluation before creating an Award Recommendation';
});

const stage4HeaderBadge = computed<{ label: string; color: BadgeColor }>(() => {
  switch (stage4Phase.value) {
    case 'ready_for_award':
      return { label: 'Ranked & Approved', color: 'success' };
    case 'financial_opening':
      return draftFinancialOpening.value
        ? { label: 'Financial Minutes Draft', color: 'warning' }
        : { label: 'Open Financial Envelopes', color: 'warning' };
    case 'technical_scoring':
      return unscoredResponsiveBidders.value.length > 0
        ? { label: 'Technical · Needs Scoring', color: 'warning' }
        : { label: 'Technical · Ready to Finalise', color: 'blue' };
    case 'financial_scoring':
      return unscoredResponsiveBidders.value.length > 0
        ? { label: 'Financial · Needs Scoring', color: 'warning' }
        : { label: 'Financial · Ready to Rank', color: 'blue' };
    default:
      return unscoredResponsiveBidders.value.length > 0
        ? {
            label: `${scoredResponsiveBidderCount.value}/${responsiveEvalQuotations.value.length} Scored`,
            color: 'warning'
          }
        : { label: 'Ready to Finalise', color: 'blue' };
  }
});

const stage4SubTabs = computed<UnderlineTabItem<Stage4SubTab>[]>(() => [
  {
    id: 'bidders',
    label: 'Bidders & Scoring',
    count: isFinalEvaluationApproved.value
      ? `${responsiveEvalQuotations.value.length} Ranked`
      : stage4Phase.value === 'financial_opening'
        ? `${responsiveEvalQuotations.value.length} Qualified`
        : `${scoredResponsiveBidderCount.value}/${responsiveEvalQuotations.value.length} Scored`,
    countColor:
      !isFinalEvaluationApproved.value &&
      stage4Phase.value !== 'financial_opening' &&
      unscoredResponsiveBidders.value.length > 0
        ? 'warning'
        : undefined
  },
  {
    id: 'reports',
    label: 'Evaluation Reports',
    count: evaluations.value.length,
    countColor: activeDraftEvaluation.value ? 'warning' : undefined
  }
]);

const rubricTotalWeight = computed(() =>
  criteria.value.reduce((s, c) => s + Number(c.weight_percent || 0), 0)
);

const isRubricLocked = computed(() => Boolean(rfq.value?.issued_at) || liveStageIndex.value >= 1);

const responseProgressPct = computed(() => {
  if (!rfq.value) return 0;
  const denom = Math.max(suppliers.value.length, rfq.value.minimum_quotations, 1);
  return Math.min(100, Math.round((responsiveQuotationCount.value / denom) * 100));
});

const pendingOutcomeCount = computed(
  () => suppliers.value.filter((s) => !s.outcome_notified_at).length
);

const notifyAllPendingBidders = () => {
  if (!rfq.value) return;
  const pending = suppliers.value.filter((s) => !s.outcome_notified_at);
  if (pending.length === 0) {
    toast.info('All participating suppliers have already been notified.');
    return;
  }
  const stamp = todayIso();
  pending.forEach((s) => {
    s.outcome_notified_at = stamp;
  });
  toast.success(`Logged award & regret outcome notices for ${pending.length} supplier(s).`);
  logRfqEvent(`sent formal award and regret outcome notices to ${pending.length} participating bidder(s).`);
};

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'RFQs & Tenders', to: '/procurement/rfqs' },
  { label: rfq.value ? rfq.value.rfq_number : 'RFQ Detail' }
]);

const stripHtml = (val: string | null | undefined) =>
  (val || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

const todayIso = () => new Date().toISOString().split('T')[0];

const nowStamp = () => {
  const d = new Date();
  return `${d.toISOString().split('T')[0]} ${d.toTimeString().slice(0, 5)}`;
};

const formatDateTimeDisplay = (val: string | null | undefined) => {
  if (!val) return '—';
  const trimmed = val.trim();
  if (trimmed.length >= 10) {
    const datePart = formatDisplayDate(trimmed.slice(0, 10));
    const timePart = trimmed.slice(11, 16);
    return timePart ? `${datePart} · ${timePart}` : datePart;
  }
  return formatDisplayDate(trimmed);
};

const logRfqEvent = (action: string, linkLabel?: string, linkTo?: string) => {
  if (!rfq.value) return;
  sourcingActivityLogsStore.value.unshift({
    id: Date.now(),
    entityType: 'rfq',
    entityId: rfq.value.id,
    actor: getBuyerLabel(rfq.value.buyer_employee_id),
    action,
    timestamp: formatDisplayDate(todayIso()),
    linkLabel,
    linkTo
  });
};

// ─── Interactive 5-Step Sourcing Stepper (Locked Upcoming Steps) ─────────────
const interactiveSteps = computed<BaseStepperItem<StageId>[]>(() => {
  const s = rfq.value?.rfq_status_lookup_value_id ?? 'draft';
  const failed = s === 'cancelled' || s === 'failed';
  const idx = liveStageIndex.value;
  const isSealed = Boolean(tenderDetail.value?.is_sealed);

  const stateAt = (stepIdx: number): BaseStepperItem<StageId>['state'] => {
    if (failed) return stepIdx === 0 ? 'done' : stepIdx === 4 ? 'error' : 'done';
    if (idx > stepIdx || (stepIdx === 4 && s === 'awarded')) return 'done';
    if (idx === stepIdx) return 'active';
    return 'queued';
  };

  const stepMeta: Array<{ id: StageId; label: string; doneSub: string; activeSub: string; lockHint: string }> = [
    {
      id: 'setup',
      label: 'Setup',
      doneSub: '',
      activeSub: '',
      lockHint: ''
    },
    {
      id: 'bidding',
      label: 'Bidding',
      doneSub: '',
      activeSub: '',
      lockHint: 'Complete Setup (Issue RFQ) first'
    },
    {
      id: 'opening',
      label: isSealed ? 'Bid Opening' : 'Opening',
      doneSub: '',
      activeSub: '',
      lockHint: 'Complete Bidding (Close Bidding) first'
    },
    {
      id: 'evaluation',
      label: 'Evaluation',
      doneSub: '',
      activeSub: '',
      lockHint: 'Complete Bid Opening first'
    },
    {
      id: 'award',
      label: 'Award',
      doneSub: '',
      activeSub: '',
      lockHint: 'Complete Evaluation first'
    }
  ];

  return stepMeta.map((m, stepIdx) => {
    const st = stateAt(stepIdx);
    const locked = st === 'queued';
    return {
      id: m.id,
      label: m.label,
      subtitle: st === 'done' ? m.doneSub : st === 'active' ? m.activeSub : st === 'error' ? m.activeSub : 'Locked',
      state: st,
      disabled: locked,
      tooltip: locked ? m.lockHint : undefined
    };
  });
});

const issueRfq = () => {
  if (!rfq.value) return;
  const totalWeight = criteria.value.reduce((s, c) => s + Number(c.weight_percent || 0), 0);
  if (criteria.value.length > 0 && totalWeight !== 100) {
    toast.error(`Evaluation criteria weights must total 100% before issue (currently ${totalWeight}%).`);
    return;
  }
  const stamp = todayIso();
  rfq.value.rfq_status_lookup_value_id = 'issued';
  rfq.value.issued_at = stamp;
  suppliers.value.forEach((s) => {
    if (!s.invited_at) s.invited_at = stamp;
    requiredDocs.value.forEach((doc) => {
      const exists = rfqSupplierDocumentsStore.value.some(
        (sd) => sd.rfq_supplier_id === s.id && sd.rfq_required_document_id === doc.id
      );
      if (!exists) {
        rfqSupplierDocumentsStore.value.push({
          id: Date.now() + Math.floor(Math.random() * 100000),
          uuid: `rsd-${s.id}-${doc.id}`,
          rfq_supplier_id: s.id,
          rfq_required_document_id: doc.id,
          submitted_at: null,
          review_result_lookup_value_id: 'pending',
          remark: '',
          document_attachment_id: null,
          checked_by: null,
          state: 'active'
        });
      }
    });
  });
  publications.value.forEach((p) => {
    if (!p.published_at && !p.withdrawn_at) {
      p.published_at = nowStamp();
      p.published_by = getBuyerLabel(rfq.value!.buyer_employee_id);
    }
  });
  populateWalkthroughBiddingResponses(rfq.value.id);
  toast.success(`${rfq.value.rfq_number} issued. Evaluation criteria locked and invitations dispatched.`);
  logRfqEvent(`issued ${rfq.value.rfq_number} and locked the evaluation criteria.`);
};

const closeBidding = () => {
  if (!rfq.value) return;
  rfq.value.rfq_status_lookup_value_id = 'closed';
  rfq.value.quotations_finalized_at = nowStamp();
  suppliers.value.forEach((s) => {
    if (['invited', 'acknowledged'].includes(s.rfq_supplier_status_lookup_value_id) && !s.responded_at) {
      s.rfq_supplier_status_lookup_value_id = 'no_response';
    }
  });
  toast.success(`Bidding closed for ${rfq.value.rfq_number}. Ready for bid opening or evaluation.`);
  logRfqEvent(`closed bidding for ${rfq.value.rfq_number} (${quotations.value.length} quotation(s) received).`);
};

const startEvaluationPhase = () => {
  if (!rfq.value) return;
  if (!canStartEvaluation.value) {
    inspectedStage.value = 'opening';
    toast.error(startEvaluationLockHint.value);
    return;
  }
  rfq.value.rfq_status_lookup_value_id = 'under_evaluation';
  populateWalkthroughEvaluationDraft(rfq.value.id);
  const initialStage: EvaluationStage = tenderDetail.value?.is_two_envelope ? 'technical' : 'combined';
  if (evaluations.value.length === 0) {
    ensureDraftEvaluationForStage(initialStage, stage3FinalisedOpening.value?.id ?? openings.value[0]?.id ?? null);
  }
  inspectedStage.value = 'evaluation';
  stage4SubTab.value = 'bidders';
  toast.success(
    tenderDetail.value?.is_two_envelope
      ? `${rfq.value.rfq_number} moved to Technical Evaluation. Financial prices remain sealed.`
      : `${rfq.value.rfq_number} moved to Evaluation.`
  );
  logRfqEvent(`started committee evaluation phase for ${rfq.value.rfq_number}.`);
};

const terminateRfq = (outcome: 'cancelled' | 'failed') => {
  if (!rfq.value) return;
  rfq.value.rfq_status_lookup_value_id = outcome;
  if (outcome === 'cancelled') rfq.value.cancelled_at = nowStamp();
  releaseRfqRequisitionLines(rfq.value.id, outcome);
  toast.warning(
    `${rfq.value.rfq_number} marked ${outcome}. Any linked requisition & consolidation quantities were released back to the sourcing pool.`
  );
  logRfqEvent(`marked ${rfq.value.rfq_number} as ${outcome} and released open demand quantities.`);
};

const rfqRoundActionMenu = computed<DropdownMenuItem[]>(() => {
  if (!rfq.value) return [];
  const items: DropdownMenuItem[] = [];
  if (['draft', 'approved'].includes(rfq.value.rfq_status_lookup_value_id)) {
    items.push({
      key: 'edit',
      label: 'Edit RFQ / Tender',
      icon: Edit2,
      onClick: () => router.push(`/procurement/rfqs/${rfq.value!.id}/edit`)
    });
  } else {
    items.push({
      key: 'portal',
      label: 'Open in Supplier Portal',
      icon: Globe,
      onClick: () => {
        const firstSup = suppliers.value[0];
        if (firstSup) activePortalSupplierId.value = firstSup.supplier_id;
        router.push(`/procurement/supplier-portal/tenders/${rfq.value!.id}`);
      }
    });
  }
  items.push({
    key: 'reissue',
    label: 'Re-issue Sourcing Round',
    icon: RefreshCw,
    onClick: () =>
      router.push({ path: '/procurement/rfqs/create', query: { reissueFromId: String(rfq.value!.id) } })
  });
  if (!['awarded', 'cancelled', 'failed'].includes(rfq.value.rfq_status_lookup_value_id)) {
    items.push({ key: 'div', divider: true });
    items.push({
      key: 'fail',
      label: 'Mark Round Failed',
      icon: XCircle,
      destructive: true,
      onClick: () => terminateRfq('failed')
    });
    items.push({
      key: 'cancel',
      label: 'Cancel RFQ & Release Lines',
      icon: Ban,
      destructive: true,
      onClick: () => terminateRfq('cancelled')
    });
  }
  return items;
});

// ─── Ranked Quotations, Winner Selection & In-Stage Bottom Award Drawer (#14) ─
const showAwardDrawer = ref(false);
const selectedWinnerQuotationId = ref<number | null>(null);
const manualWinnerOverride = ref(false);

const rankedQuotations = computed(() => {
  return [...quotations.value].sort((a, b) => {
    const disqA = a.quotation_status_lookup_value_id === 'non_responsive' ? 1 : 0;
    const disqB = b.quotation_status_lookup_value_id === 'non_responsive' ? 1 : 0;
    if (disqA !== disqB) return disqA - disqB;
    const rA = a.rank ?? 999;
    const rB = b.rank ?? 999;
    if (rA !== rB) return rA - rB;
    const scoreA = a.total_score ?? getBidderScoringSummary(a).liveWeightedScore ?? -1;
    const scoreB = b.total_score ?? getBidderScoringSummary(b).liveWeightedScore ?? -1;
    return scoreB - scoreA;
  });
});

const getTopRankedQuotationId = (list: typeof rankedQuotations.value): number | null => {
  if (list.length === 0) return null;
  const top =
    list.find((q) => q.rank === 1 && q.quotation_status_lookup_value_id !== 'non_responsive') ??
    list.find((q) => q.quotation_status_lookup_value_id !== 'non_responsive') ??
    list[0];
  return top?.id ?? null;
};

watch(
  rankedQuotations,
  (list) => {
    if (list.length === 0) {
      selectedWinnerQuotationId.value = null;
      return;
    }
    const current = list.find((q) => q.id === selectedWinnerQuotationId.value);
    const currentInvalid =
      !current || current.quotation_status_lookup_value_id === 'non_responsive';
    if (!manualWinnerOverride.value || currentInvalid) {
      manualWinnerOverride.value = false;
      selectedWinnerQuotationId.value = getTopRankedQuotationId(list);
    }
  },
  { immediate: true }
);

const selectedWinnerQuotation = computed(
  () => rankedQuotations.value.find((q) => q.id === selectedWinnerQuotationId.value) ?? rankedQuotations.value[0] ?? null
);

const openFullAwardForm = () => {
  if (!rfq.value) return;
  showAwardDrawer.value = false;
  router.push({
    path: '/procurement/awards/create',
    query: {
      rfqId: String(rfq.value.id),
      ...(latestApprovedEvaluation.value ? { evalId: String(latestApprovedEvaluation.value.id) } : {}),
      ...(selectedWinnerQuotation.value ? { quotationId: String(selectedWinnerQuotation.value.id) } : {})
    }
  });
};

const awardDrawerForm = ref({
  award_basis_lookup_value_id: 'best_value' as 'lowest_price' | 'best_value' | 'technical_only' | 'split_award',
  justification: '',
  negotiation_note: ''
});
const awardJustificationError = ref('');
const isAwardNegotiationOpen = ref(false);

const awardBasisDrawerOptions = [
  { value: 'best_value', label: 'Best Value (Combined Technical + Commercial)' },
  { value: 'lowest_price', label: 'Lowest Evaluated Price' },
  { value: 'technical_only', label: 'Technical Merit' },
  { value: 'split_award', label: 'Split Award' }
];

const goCreateAward = () => {
  if (!rfq.value) return;
  if (!isFinalEvaluationApproved.value) {
    inspectedStage.value = 'evaluation';
    toast.error(createAwardLockHint.value);
    return;
  }
  if (belowMinimumQuotes.value && !hasApprovedException.value && !rfq.value.below_minimum_reason.trim()) {
    toast.error(
      `Only ${responsiveQuotationCount.value} of ${rfq.value.minimum_quotations} minimum quotations received. Obtain an approved Policy Exception first.`
    );
    return;
  }
  const winner = selectedWinnerQuotation.value;
  awardJustificationError.value = '';
  isAwardNegotiationOpen.value = false;
  awardDrawerForm.value = {
    award_basis_lookup_value_id: 'best_value',
    justification: winner
      ? `${getSupplierForRfqSupplier(winner.rfq_supplier_id)} achieved Rank #${winner.rank ?? 1} (${winner.total_score !== null ? `${winner.total_score.toFixed(1)} pts` : 'top evaluated'}) with total offer ${formatMoney(winner.grand_total, winner.currency_id)}.`
      : '',
    negotiation_note: ''
  };
  inspectedStage.value = 'award';
  showAwardDrawer.value = true;
};

const confirmAwardFromDrawer = () => {
  if (!rfq.value || !latestApprovedEvaluation.value || !selectedWinnerQuotation.value) return;
  if (!awardDrawerForm.value.justification.trim()) {
    awardJustificationError.value = 'Award justification is required before creating a recommendation.';
    return;
  }
  awardJustificationError.value = '';
  const winner = selectedWinnerQuotation.value;
  const newAwardId = Math.max(0, ...awardRecommendationsStore.value.map((a) => a.id)) + 1;
  const awardNo = generateAwardNumber();
  const stamp = todayIso();

  awardRecommendationsStore.value.unshift({
    id: newAwardId,
    uuid: `awd-${newAwardId}`,
    recommendation_number: awardNo,
    justification: awardDrawerForm.value.justification.trim(),
    negotiation_note: awardDrawerForm.value.negotiation_note.trim(),
    negotiated_at: awardDrawerForm.value.negotiation_note.trim() ? stamp : null,
    recommended_at: stamp,
    approved_at: null,
    award_basis_lookup_value_id: awardDrawerForm.value.award_basis_lookup_value_id,
    rfq_id: rfq.value.id,
    quotation_evaluation_id: latestApprovedEvaluation.value.id,
    entity_id: rfq.value.entity_id,
    currency_id: winner.currency_id,
    committee_id: latestApprovedEvaluation.value.committee_id,
    document_id: `DOC-${awardNo}`,
    award_status_lookup_value_id: 'submitted',
    state: 'active'
  });

  const qLines = getQuotationLines(winner.id);
  let nextLineId = Math.max(0, ...awardRecommendationLinesStore.value.map((l) => l.id)) + 1;
  if (qLines.length > 0) {
    qLines.forEach((ql) => {
      awardRecommendationLinesStore.value.push({
        id: nextLineId++,
        uuid: `awdl-${nextLineId}`,
        award_recommendation_id: newAwardId,
        supplier_quotation_line_id: ql.id,
        awarded_quantity: ql.quoted_quantity,
        awarded_unit_price: ql.unit_price,
        awarded_amount: ql.line_total,
        converted_quantity: 0,
        state: 'active'
      });
    });
  }

  rfq.value.rfq_status_lookup_value_id = 'awarded';
  showAwardDrawer.value = false;
  inspectedStage.value = 'award';
  toast.success(`Award Recommendation ${awardNo} created for ${getSupplierForRfqSupplier(winner.rfq_supplier_id)}.`);
  logRfqEvent(`created Award Recommendation ${awardNo} for ${getSupplierForRfqSupplier(winner.rfq_supplier_id)}.`);
};

// ─── Supplier Lifecycle & Checklist Review ───────────────────────────────────
const getSupplierActions = (rs: (typeof suppliers.value)[number]): DropdownMenuItem[] => [
  {
    key: 'inspect',
    label: 'View Docs',
    icon: Eye,
    onClick: () => openSupplierDrawer(rs.id)
  },
  {
    key: 'ack',
    label: 'Acknowledge',
    icon: CheckCircle2,
    disabled: rs.rfq_supplier_status_lookup_value_id !== 'invited',
    onClick: () => {
      rs.rfq_supplier_status_lookup_value_id = 'acknowledged';
      rs.acknowledged_at = todayIso();
      toast.success(`${getSourcingSupplierLabel(rs.supplier_id)} marked acknowledged.`);
    }
  },
  {
    key: 'quote',
    label: 'Record Quote',
    icon: Receipt,
    disabled: !canRecordQuotationNow.value || ['declined', 'disqualified'].includes(rs.rfq_supplier_status_lookup_value_id),
    onClick: () =>
      router.push({
        path: '/procurement/quotations/create',
        query: { rfqId: String(rfqId.value), supplierId: String(rs.id) }
      })
  },
  {
    key: 'portal-view',
    label: 'Supplier View',
    icon: Globe,
    disabled: ['draft', 'approved'].includes(rfq.value?.rfq_status_lookup_value_id ?? 'draft'),
    onClick: () => {
      activePortalSupplierId.value = rs.supplier_id;
      router.push(`/procurement/supplier-portal/tenders/${rfqId.value}`);
    }
  },
  {
    key: 'notify',
    label: 'Send Outcome',
    icon: Send,
    disabled: !!rs.outcome_notified_at,
    onClick: () => {
      rs.outcome_notified_at = todayIso();
      toast.success(`Outcome notice logged for ${getSourcingSupplierLabel(rs.supplier_id)}.`);
      logRfqEvent(`notified sourcing outcome to ${getSourcingSupplierLabel(rs.supplier_id)}.`);
    }
  },
  { key: 'div', divider: true },
  {
    key: 'disqualify',
    label: 'Disqualify',
    icon: Ban,
    destructive: true,
    disabled: rs.rfq_supplier_status_lookup_value_id === 'disqualified',
    onClick: () => {
      rs.rfq_supplier_status_lookup_value_id = 'disqualified';
      toast.warning(`${getSourcingSupplierLabel(rs.supplier_id)} marked disqualified.`);
      logRfqEvent(`disqualified bidder ${getSourcingSupplierLabel(rs.supplier_id)}.`);
    }
  }
];

const setDocReview = (
  rfqSupplierId: number,
  reqDocId: number,
  result: DocumentReviewResult,
  options?: { document_attachment_id?: string | null; remark?: string }
) => {
  let doc = rfqSupplierDocumentsStore.value.find(
    (d) => d.rfq_supplier_id === rfqSupplierId && d.rfq_required_document_id === reqDocId
  );
  if (!doc) {
    doc = {
      id: Date.now(),
      uuid: `rsd-${Date.now()}`,
      rfq_supplier_id: rfqSupplierId,
      rfq_required_document_id: reqDocId,
      submitted_at: result === 'waived' ? null : todayIso(),
      review_result_lookup_value_id: result,
      remark: options?.remark ?? '',
      document_attachment_id: options?.document_attachment_id ?? null,
      checked_by: result === 'pending' ? null : 'Yonas Alemu',
      state: 'active'
    };
    rfqSupplierDocumentsStore.value.push(doc);
  } else {
    if (!doc.submitted_at && result !== 'waived' && options?.document_attachment_id) {
      doc.submitted_at = todayIso();
    }
    doc.review_result_lookup_value_id = result;
    doc.checked_by = result === 'pending' ? null : 'Yonas Alemu';
    if (options && options.document_attachment_id !== undefined) {
      doc.document_attachment_id = options.document_attachment_id;
    }
    if (options && options.remark !== undefined) {
      doc.remark = options.remark;
    }
  }

  const reqDoc = requiredDocs.value.find((d) => d.id === reqDocId);
  if (result === 'non_compliant' && reqDoc?.is_knockout && rfq.value) {
    const label = getRequiredDocTypeLabel(reqDoc.document_type_lookup_value_id);
    const affected = syncKnockoutDocumentFail(rfq.value.id, rfqSupplierId, label);
    toast.warning(
      `Knockout failure on ${label}: bidder disqualified${affected > 0 ? ` and ${affected} quotation(s) marked Non-Responsive` : ''}.`
    );
    logRfqEvent(`flagged knockout compliance failure (${label}) for ${getSupplierForRfqSupplier(rfqSupplierId)}.`);
    return;
  }

  toast.success(
    result === 'pending'
      ? doc.submitted_at
        ? 'Document submission recorded and queued for verification.'
        : 'Waiver removed — requirement returned to Not Uploaded.'
      : `Document marked ${getComplianceBadgeLabel(result)}.`
  );
};

const getSupplierDocRecord = (rfqSupplierId: number, reqDocId: number) =>
  rfqSupplierDocumentsStore.value.find(
    (d) => d.rfq_supplier_id === rfqSupplierId && d.rfq_required_document_id === reqDocId
  ) ?? null;

const knockoutDocCount = computed(() => requiredDocs.value.filter((d) => d.is_knockout).length);

const getComplianceBadgeLabel = (result: DocumentReviewResult) => {
  switch (result) {
    case 'compliant':
      return 'Verified';
    case 'non_compliant':
      return 'Rejected';
    case 'returned':
      return 'Returned';
    case 'waived':
      return 'Waived';
    default:
      return 'Needs Review';
  }
};

const getSupplierComplianceSummary = (rfqSupplierId: number) => {
  const rs = suppliers.value.find((s) => s.id === rfqSupplierId);
  const total = requiredDocs.value.length;
  const knockoutDocs = requiredDocs.value.filter((d) => d.is_knockout);
  const knockoutTotal = knockoutDocs.length;

  let submitted = 0;
  let verified = 0;
  let needsReview = 0;
  let returned = 0;
  let rejected = 0;
  let knockoutUploaded = 0;
  let knockoutVerified = 0;
  let knockoutFailed = 0;

  requiredDocs.value.forEach((doc) => {
    const rec = getSupplierDocRecord(rfqSupplierId, doc.id);
    const hasUpload = Boolean(rec?.submitted_at);
    const res = rec?.review_result_lookup_value_id;
    const isWaived = res === 'waived';
    if (hasUpload) {
      submitted += 1;
      if (doc.is_knockout) knockoutUploaded += 1;
    } else if (isWaived && doc.is_knockout) {
      knockoutUploaded += 1;
    }
    if ((hasUpload && res === 'compliant') || isWaived) {
      verified += 1;
      if (doc.is_knockout) knockoutVerified += 1;
    } else if (hasUpload && res === 'pending') {
      needsReview += 1;
    } else if (res === 'returned') {
      returned += 1;
    } else if (res === 'non_compliant') {
      rejected += 1;
      if (doc.is_knockout) knockoutFailed += 1;
    }
  });

  const knockoutMissing = knockoutTotal - knockoutUploaded;

  // Compact single-line summary for Card 3 Suppliers table
  let tableLabel = 'None required';
  let tableTone: 'muted' | 'success' | 'warning' | 'error' = 'muted';
  if (total > 0) {
    if (knockoutFailed > 0) {
      tableLabel = `${knockoutFailed} Knockout Rejected`;
      tableTone = 'error';
    } else if (submitted === 0) {
      tableLabel = `0/${total} Not Uploaded`;
      tableTone = 'muted';
    } else if (returned > 0) {
      tableLabel = `${submitted}/${total} · ${returned} Returned`;
      tableTone = 'warning';
    } else if (needsReview > 0) {
      tableLabel = `${submitted}/${total} · ${needsReview} to Verify`;
      tableTone = 'warning';
    } else if (knockoutMissing > 0) {
      tableLabel = `${submitted}/${total} · Missing Knockout`;
      tableTone = 'error';
    } else if (verified === total) {
      tableLabel = `${verified}/${total} Verified`;
      tableTone = 'success';
    } else {
      tableLabel = `${verified}/${total} Verified`;
      tableTone = 'muted';
    }
  }

  // Single-line Knockout Gate summary for Card 4 Matrix
  let gateLabel = 'No Knockout';
  let gateTone: 'muted' | 'success' | 'warning' | 'error' = 'muted';
  if (knockoutTotal > 0) {
    if (knockoutFailed > 0) {
      gateLabel = 'Failed';
      gateTone = 'error';
    } else if (knockoutMissing > 0) {
      gateLabel = rs?.responded_at ? 'Missing Knockout' : `${knockoutUploaded}/${knockoutTotal} Uploaded`;
      gateTone = rs?.responded_at ? 'error' : 'muted';
    } else if (knockoutVerified === knockoutTotal) {
      gateLabel = 'All Passed';
      gateTone = 'success';
    } else {
      gateLabel = 'Pending Review';
      gateTone = 'warning';
    }
  }

  return {
    total,
    knockoutTotal,
    submitted,
    verified,
    needsReview,
    returned,
    rejected,
    knockoutUploaded,
    knockoutMissing,
    knockoutVerified,
    knockoutFailed,
    tableLabel,
    tableTone,
    gateLabel,
    gateTone
  };
};

// ─── Supplier Participation & Compliance Detail Drawer ───────────────────────
const inspectedSupplierId = ref<number | null>(null);
const inspectedSupplier = computed(
  () => suppliers.value.find((s) => s.id === inspectedSupplierId.value) ?? null
);
const inspectedSupplierSummary = computed(() =>
  inspectedSupplier.value ? getSupplierComplianceSummary(inspectedSupplier.value.id) : null
);
const inspectedSupplierEnvelopes = computed(() =>
  inspectedSupplier.value
    ? submissions.value.filter((b) => b.rfq_supplier_id === inspectedSupplier.value!.id)
    : []
);

const inspectedSupplierSteps = computed<BaseStepperItem<string>[]>(() => {
  const s = inspectedSupplier.value;
  if (!s) return [];
  const isInvited = Boolean(s.invited_at);
  const isDeclined = Boolean(s.declined_at);
  const isAccepted = Boolean(s.acknowledged_at) && !isDeclined;
  const isResponded = Boolean(s.responded_at);
  const isNotified = Boolean(s.outcome_notified_at);

  return [
    {
      id: 'invited',
      label: 'Invited',
      subtitle: s.invited_at ? formatDisplayDate(s.invited_at) : 'Public Notice',
      state: isInvited || isAccepted || isResponded ? 'done' : 'active'
    },
    {
      id: 'accepted',
      label: isDeclined ? 'Declined' : 'Accepted',
      subtitle: isDeclined
        ? formatDisplayDate(s.declined_at!)
        : isAccepted
          ? formatDisplayDate(s.acknowledged_at!)
          : 'Not yet',
      state: isDeclined ? 'error' : isAccepted || isResponded ? 'done' : 'active'
    },
    {
      id: 'responded',
      label: 'Bid Sent',
      subtitle: isResponded ? formatDisplayDate(s.responded_at!) : isDeclined ? '—' : 'Awaiting',
      state: isResponded ? 'done' : isAccepted && !isDeclined ? 'active' : 'queued'
    },
    {
      id: 'notified',
      label: 'Notified',
      subtitle: isNotified ? formatDisplayDate(s.outcome_notified_at!) : '—',
      state: isNotified ? 'done' : 'queued'
    }
  ];
});

const inlineDocAction = ref<{
  reqDocId: number;
  mode: 'non_compliant' | 'returned';
  remark: string;
} | null>(null);
const inlineDocActionError = ref('');
const inlinePaperUploadDocId = ref<number | null>(null);
const inlinePaperFileRef = ref('');
const inlinePaperFileError = ref('');
const showInlineDeclineBox = ref(false);
const inlineDeclineReason = ref('');
const inlineDeclineError = ref('');
const isDrawerDetailsOpen = ref(false);
const editingDocVerdictId = ref<number | null>(null);

const openSupplierDrawer = (rfqSupplierId: number) => {
  inspectedEnvelopeId.value = null;
  inspectedOpeningId.value = null;
  inspectedScoreQuotationId.value = null;
  inspectedSupplierId.value = rfqSupplierId;
  inlineDocAction.value = null;
  inlineDocActionError.value = '';
  inlinePaperUploadDocId.value = null;
  inlinePaperFileRef.value = '';
  inlinePaperFileError.value = '';
  showInlineDeclineBox.value = false;
  inlineDeclineReason.value = '';
  inlineDeclineError.value = '';
  isDrawerDetailsOpen.value = false;
  editingDocVerdictId.value = null;
};

const closeSupplierDrawer = () => {
  inspectedSupplierId.value = null;
  inlineDocAction.value = null;
  inlineDocActionError.value = '';
  inlinePaperUploadDocId.value = null;
  inlinePaperFileError.value = '';
  showInlineDeclineBox.value = false;
  inlineDeclineError.value = '';
  isDrawerDetailsOpen.value = false;
  editingDocVerdictId.value = null;
};

const handleDrawerKeydown = (e: KeyboardEvent) => {
  if (e.key !== 'Escape') return;
  if (inspectedSupplierId.value !== null) closeSupplierDrawer();
  if (inspectedEnvelopeId.value !== null) closeEnvelopeDrawer();
  if (inspectedOpeningId.value !== null) closeOpeningDrawer();
  if (inspectedScoreQuotationId.value !== null) closeScoreDrawer();
};

onMounted(() => window.addEventListener('keydown', handleDrawerKeydown));
onUnmounted(() => window.removeEventListener('keydown', handleDrawerKeydown));

const startInlineDocAction = (reqDocId: number, mode: 'non_compliant' | 'returned') => {
  if (!inspectedSupplier.value) return;
  const existing = getSupplierDocRecord(inspectedSupplier.value.id, reqDocId);
  inlinePaperUploadDocId.value = null;
  inlineDocActionError.value = '';
  inlineDocAction.value = {
    reqDocId,
    mode,
    remark: existing?.remark ?? ''
  };
};

const submitInlineDocAction = () => {
  if (!inspectedSupplier.value || !inlineDocAction.value) return;
  const { reqDocId, mode, remark } = inlineDocAction.value;
  if (!remark.trim()) {
    inlineDocActionError.value =
      mode === 'non_compliant'
        ? 'Rejection reason is required before rejecting this document.'
        : 'Clarification note is required explaining what needs to be resubmitted.';
    return;
  }
  inlineDocActionError.value = '';
  setDocReview(inspectedSupplier.value.id, reqDocId, mode, { remark: remark.trim() });
  inlineDocAction.value = null;
  editingDocVerdictId.value = null;
};

const startInlinePaperUpload = (reqDocId: number) => {
  inlineDocAction.value = null;
  inlinePaperUploadDocId.value = reqDocId;
  inlinePaperFileError.value = '';
  const sCode = inspectedSupplier.value?.supplier_id.replace('SUP-', '') || 'SUP';
  inlinePaperFileRef.value = `ATT-${sCode}-DOC-${reqDocId}.pdf`;
};

const submitInlinePaperUpload = (reqDocId: number) => {
  if (!inspectedSupplier.value || !inlinePaperFileRef.value.trim()) {
    inlinePaperFileError.value = 'Enter a file name or attachment reference.';
    return;
  }
  inlinePaperFileError.value = '';
  setDocReview(inspectedSupplier.value.id, reqDocId, 'pending', {
    document_attachment_id: inlinePaperFileRef.value.trim()
  });
  inlinePaperUploadDocId.value = null;
  inlinePaperFileRef.value = '';
};

const markDrawerSupplierAccepted = () => {
  if (!inspectedSupplier.value) return;
  inspectedSupplier.value.rfq_supplier_status_lookup_value_id = 'acknowledged';
  inspectedSupplier.value.acknowledged_at = todayIso();
  inspectedSupplier.value.declined_at = null;
  inspectedSupplier.value.decline_reason = '';
  showInlineDeclineBox.value = false;
  inlineDeclineError.value = '';
  toast.success(`${getSourcingSupplierLabel(inspectedSupplier.value.supplier_id)} marked accepted / acknowledged.`);
  logRfqEvent(`recorded participation acknowledgement for ${getSourcingSupplierLabel(inspectedSupplier.value.supplier_id)}.`);
};

const submitDrawerSupplierDecline = () => {
  if (!inspectedSupplier.value) return;
  if (!inlineDeclineReason.value.trim()) {
    inlineDeclineError.value = 'Please record the supplier’s decline reason.';
    return;
  }
  inlineDeclineError.value = '';
  inspectedSupplier.value.rfq_supplier_status_lookup_value_id = 'declined';
  inspectedSupplier.value.declined_at = todayIso();
  inspectedSupplier.value.decline_reason = inlineDeclineReason.value.trim();
  showInlineDeclineBox.value = false;
  inlineDeclineReason.value = '';
  toast.warning(`${getSourcingSupplierLabel(inspectedSupplier.value.supplier_id)} recorded as declined.`);
  logRfqEvent(`recorded participation decline from ${getSourcingSupplierLabel(inspectedSupplier.value.supplier_id)}.`);
};

const previewSupplierAttachment = (attachmentId: string | null) => {
  if (!attachmentId) return;
  toast.info(`Opening submitted file preview: ${attachmentId}`);
};

// ─── Bidder Document Review & Attachment Modal (RfqSupplierDocument.document_attachment_id) ──
const docReviewResultOptions: Array<{ value: DocumentReviewResult; label: string }> = [
  { value: 'pending', label: 'Pending Review' },
  { value: 'compliant', label: 'Compliant' },
  { value: 'waived', label: 'Waived' },
  { value: 'returned', label: 'Returned for Clarification' },
  { value: 'non_compliant', label: 'Non-Compliant' }
];

const showDocReviewModal = ref(false);
const docReviewTarget = ref<{ rfqSupplierId: number; reqDocId: number } | null>(null);
const docReviewForm = ref({
  review_result_lookup_value_id: 'compliant' as DocumentReviewResult,
  document_attachment_id: '',
  remark: ''
});

const docReviewContextLabel = computed(() => {
  if (!docReviewTarget.value) return '';
  const supplierName = getSupplierForRfqSupplier(docReviewTarget.value.rfqSupplierId);
  const reqDoc = requiredDocs.value.find((d) => d.id === docReviewTarget.value!.reqDocId);
  const docLabel = reqDoc ? getRequiredDocTypeLabel(reqDoc.document_type_lookup_value_id) : 'Document';
  return `${supplierName} — ${docLabel}`;
});

const openDocReviewModal = (rfqSupplierId: number, reqDocId: number) => {
  const existing = getSupplierDocRecord(rfqSupplierId, reqDocId);
  docReviewTarget.value = { rfqSupplierId, reqDocId };
  docReviewForm.value = {
    review_result_lookup_value_id: existing?.review_result_lookup_value_id ?? 'compliant',
    document_attachment_id: existing?.document_attachment_id ?? '',
    remark: existing?.remark ?? ''
  };
  showDocReviewModal.value = true;
};

const saveDocReviewModal = () => {
  if (!docReviewTarget.value) return;
  setDocReview(
    docReviewTarget.value.rfqSupplierId,
    docReviewTarget.value.reqDocId,
    docReviewForm.value.review_result_lookup_value_id,
    {
      document_attachment_id: docReviewForm.value.document_attachment_id.trim() || null,
      remark: docReviewForm.value.remark.trim()
    }
  );
  showDocReviewModal.value = false;
};

const getChecklistMenu = (rfqSupplierId: number, reqDocId: number): DropdownMenuItem[] => [
  { key: 'attach', label: 'Attach File', icon: Paperclip, onClick: () => openDocReviewModal(rfqSupplierId, reqDocId) },
  { key: 'div-top', divider: true },
  { key: 'c', label: 'Mark Compliant', icon: Check, onClick: () => setDocReview(rfqSupplierId, reqDocId, 'compliant') },
  { key: 'w', label: 'Waive', icon: CheckCircle2, onClick: () => setDocReview(rfqSupplierId, reqDocId, 'waived') },
  { key: 'r', label: 'Return', icon: RotateCcw, onClick: () => setDocReview(rfqSupplierId, reqDocId, 'returned') },
  { key: 'div', divider: true },
  { key: 'nc', label: 'Mark Non-Compliant', icon: XCircle, destructive: true, onClick: () => setDocReview(rfqSupplierId, reqDocId, 'non_compliant') }
];

// ─── Publication Actions ─────────────────────────────────────────────────────
const getPublicationActions = (pub: (typeof publications.value)[number]): DropdownMenuItem[] => [
  {
    key: 'pub',
    label: 'Confirm',
    icon: Send,
    disabled: !!pub.published_at && !pub.withdrawn_at,
    onClick: () => {
      pub.published_at = nowStamp();
      pub.withdrawn_at = null;
      pub.published_by = rfq.value ? getBuyerLabel(rfq.value.buyer_employee_id) : 'Hanna Girma';
      toast.success(`Publication confirmed on ${getPublicationChannelLabel(pub.channel_lookup_value_id)}.`);
      logRfqEvent(`published tender notice on ${getPublicationChannelLabel(pub.channel_lookup_value_id)}.`);
    }
  },
  {
    key: 'withdraw',
    label: 'Withdraw',
    icon: Ban,
    destructive: true,
    disabled: !!pub.withdrawn_at,
    onClick: () => {
      pub.withdrawn_at = nowStamp();
      toast.warning(`Withdrew publication notice on ${getPublicationChannelLabel(pub.channel_lookup_value_id)}.`);
    }
  }
];

// ─── Buyer Answer & Formal Addendum Modals (Supplier asks via Portal) ────────
const getLineReferenceLabel = (rfqLineId: number | null) => {
  if (!rfqLineId) return '';
  const line = lines.value.find((l) => l.id === rfqLineId);
  return line ? `Line #${line.line_number} · ${line.description}` : `Line #${rfqLineId}`;
};

const getSupplierInitials = (rfqSupplierId: number | null) => {
  if (!rfqSupplierId) return 'BY';
  const name = getSupplierForRfqSupplier(rfqSupplierId);
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
};

const rfqLineSelectOptions = computed(() => [
  { value: '', label: 'Whole RFQ / General' },
  ...lines.value.map((l) => ({
    value: String(l.id),
    label: `Line #${l.line_number} — ${l.description}`
  }))
]);

// Flow 1: Buyer answers an incoming Supplier Question (read-only question + response only)
const showAnswerModal = ref(false);
const answeringTarget = ref<(typeof clarifications.value)[number] | null>(null);
const answerForm = ref({
  answer: '',
  document_attachment_id: ''
});
const answerModalError = ref('');

const openAnswerModal = (c: (typeof clarifications.value)[number]) => {
  answeringTarget.value = c;
  answerModalError.value = '';
  answerForm.value = {
    answer: c.answer || '',
    document_attachment_id: c.document_attachment_id || ''
  };
  showAnswerModal.value = true;
};

const submitBuyerAnswer = (publishNow: boolean) => {
  if (!rfq.value || !answeringTarget.value) return;
  if (!answerForm.value.answer.trim()) {
    answerModalError.value = 'Please enter the buyer response before continuing.';
    return;
  }
  answerModalError.value = '';
  const c = answeringTarget.value;
  const stamp = todayIso();
  c.answer = answerForm.value.answer.trim();
  c.document_attachment_id = answerForm.value.document_attachment_id.trim() || null;
  c.answered_at = stamp;
  c.answered_by = getBuyerLabel(rfq.value.buyer_employee_id);
  c.is_published = publishNow;
  c.published_at = publishNow ? stamp : null;
  showAnswerModal.value = false;
  toast.success(
    publishNow
      ? `Answer to Question #${c.sequence_number} published to all bidders.`
      : `Draft answer saved for Question #${c.sequence_number}.`
  );
  if (publishNow) {
    logRfqEvent(`published answer to Clarification #${c.sequence_number} for all bidders.`);
  }
};

// Flow 2: Buyer issues a Formal Addendum (is_addendum = true; rfq_supplier_id = null; question = ''; may move closing_at)
const showAddendumModal = ref(false);
const addendumForm = ref({
  rfq_line_id: '',
  answer: '',
  document_attachment_id: '',
  extended_closing_at: ''
});
const addendumModalError = ref('');

const openAddendumModal = () => {
  addendumModalError.value = '';
  addendumForm.value = {
    rfq_line_id: '',
    answer: '',
    document_attachment_id: '',
    extended_closing_at: ''
  };
  showAddendumModal.value = true;
};

const submitFormalAddendum = (publishNow: boolean) => {
  if (!rfq.value) return;
  if (!addendumForm.value.answer.trim()) {
    addendumModalError.value = 'Please enter the formal addendum notice text.';
    return;
  }
  addendumModalError.value = '';
  const nextSeq = clarifications.value.reduce((m, c) => Math.max(m, c.sequence_number), 0) + 1;
  const stamp = todayIso();
  const newClosing = addendumForm.value.extended_closing_at.trim();
  const extendedNote = newClosing ? ` (Closing extended to ${formatDisplayDate(newClosing)})` : '';
  rfqClarificationsStore.value.push({
    id: Date.now(),
    uuid: `clr-${Date.now()}`,
    rfq_id: rfq.value.id,
    sequence_number: nextSeq,
    rfq_supplier_id: null,
    rfq_line_id: addendumForm.value.rfq_line_id ? Number(addendumForm.value.rfq_line_id) : null,
    question: '',
    answer: `${addendumForm.value.answer.trim()}${extendedNote}`,
    is_published: publishNow,
    is_addendum: true,
    asked_at: stamp,
    answered_at: stamp,
    published_at: publishNow ? stamp : null,
    document_attachment_id: addendumForm.value.document_attachment_id.trim() || null,
    answered_by: getBuyerLabel(rfq.value.buyer_employee_id),
    state: 'active'
  });
  if (publishNow && newClosing) {
    rfq.value.closing_at = newClosing;
  }
  showAddendumModal.value = false;
  toast.success(
    publishNow
      ? `Formal Addendum #${nextSeq} published to all bidders${newClosing ? ` · closing extended to ${formatDisplayDate(newClosing)}` : ''}.`
      : `Formal Addendum #${nextSeq} saved as draft.`
  );
  if (publishNow) {
    logRfqEvent(`issued Formal Addendum #${nextSeq} to all participating bidders${extendedNote}.`);
  }
};

const publishClarification = (c: (typeof clarifications.value)[number]) => {
  if (!c.answer.trim()) {
    openAnswerModal(c);
    return;
  }
  c.is_published = true;
  c.published_at = todayIso();
  toast.success(
    c.is_addendum
      ? `Addendum #${c.sequence_number} published to all invited bidders.`
      : `Answer to Question #${c.sequence_number} published to all invited bidders.`
  );
};

// ─── 2-Column Chat Interface State for Clarifications (RfqClarification 1:1) ─
const activeChatThreadId = ref<'all_bidders' | number>('all_bidders');
const replyTargetId = ref<number | null>(null);
const chatMessageText = ref('');
const chatMessageError = ref('');
const chatAttachmentRef = ref('');
const showChatAttachInput = ref(false);
const chatPublishToAll = ref(false);

const clarificationThreads = computed(() => {
  const addenda = clarifications.value.filter((c) => c.is_addendum);
  const supplierThreads = suppliers.value.map((s) => {
    const msgs = clarifications.value.filter((c) => !c.is_addendum && c.rfq_supplier_id === s.id);
    const unansweredCount = msgs.filter((c) => !c.answer.trim()).length;
    const latest = msgs[msgs.length - 1] ?? null;
    return {
      id: s.id as number,
      supplierId: s.supplier_id,
      name: getSourcingSupplierLabel(s.supplier_id),
      email: getSourcingSupplierEmail(s.supplier_id) || s.contact_party_id || 'Primary Contact',
      logo: getSourcingSupplierLogo(s.supplier_id),
      messageCount: msgs.length,
      unansweredCount,
      preview: latest?.question || latest?.answer || 'No questions submitted yet',
      lastDate: latest ? formatDisplayDate(latest.asked_at) : ''
    };
  });

  // Sort: unanswered first, then suppliers with messages, then others
  supplierThreads.sort((a, b) => {
    if (b.unansweredCount !== a.unansweredCount) return b.unansweredCount - a.unansweredCount;
    return b.messageCount - a.messageCount;
  });

  return {
    addendaCount: addenda.length,
    latestAddendum: addenda[addenda.length - 1] ?? null,
    suppliers: supplierThreads
  };
});

// Auto-select the first supplier thread with an unanswered question (or any question)
watch(
  [rfqId, stage2SubTab],
  () => {
    const firstPending = clarificationThreads.value.suppliers.find((t) => t.unansweredCount > 0);
    const firstWithMsg = clarificationThreads.value.suppliers.find((t) => t.messageCount > 0);
    if (firstPending) {
      activeChatThreadId.value = firstPending.id;
    } else if (firstWithMsg) {
      activeChatThreadId.value = firstWithMsg.id;
    } else {
      activeChatThreadId.value = 'all_bidders';
    }
  },
  { immediate: true }
);

const activeChatSupplier = computed(() =>
  typeof activeChatThreadId.value === 'number'
    ? clarificationThreads.value.suppliers.find((t) => t.id === activeChatThreadId.value) ?? null
    : null
);

const activeThreadMessages = computed(() => {
  if (activeChatThreadId.value === 'all_bidders') {
    return clarifications.value.filter((c) => c.is_addendum);
  }
  return clarifications.value.filter(
    (c) => !c.is_addendum && c.rfq_supplier_id === activeChatThreadId.value
  );
});

const replyTargetClarification = computed(() =>
  replyTargetId.value !== null
    ? activeThreadMessages.value.find((c) => c.id === replyTargetId.value) ?? null
    : null
);

// Auto-target the latest unanswered question when switching supplier threads
watch(activeChatThreadId, () => {
  chatMessageText.value = '';
  chatAttachmentRef.value = '';
  showChatAttachInput.value = false;
  if (typeof activeChatThreadId.value === 'number') {
    const unanswered = activeThreadMessages.value.find((c) => !c.answer.trim());
    replyTargetId.value = unanswered ? unanswered.id : null;
  } else {
    replyTargetId.value = null;
  }
});

const selectReplyTarget = (c: (typeof clarifications.value)[number]) => {
  replyTargetId.value = c.id;
  chatMessageText.value = c.answer || '';
  chatAttachmentRef.value = c.document_attachment_id || '';
  chatPublishToAll.value = c.is_published;
};

const sendChatMessage = () => {
  if (!rfq.value) return;
  const body = chatMessageText.value.trim();
  if (!body) {
    chatMessageError.value = 'Please write a message before sending.';
    return;
  }
  chatMessageError.value = '';
  const stamp = todayIso();
  const buyerName = getBuyerLabel(rfq.value.buyer_employee_id);
  const attach = chatAttachmentRef.value.trim() || null;

  // Case 1: Broadcast Addendum Channel (rfq_supplier_id = null, is_addendum = true)
  if (activeChatThreadId.value === 'all_bidders') {
    const nextSeq = clarifications.value.reduce((m, c) => Math.max(m, c.sequence_number), 0) + 1;
    rfqClarificationsStore.value.push({
      id: Date.now(),
      uuid: `clr-${Date.now()}`,
      rfq_id: rfq.value.id,
      sequence_number: nextSeq,
      rfq_supplier_id: null,
      rfq_line_id: null,
      question: '',
      answer: body,
      is_published: true,
      is_addendum: true,
      asked_at: stamp,
      answered_at: stamp,
      published_at: stamp,
      document_attachment_id: attach,
      answered_by: buyerName,
      state: 'active'
    });
    chatMessageText.value = '';
    chatAttachmentRef.value = '';
    showChatAttachInput.value = false;
    toast.success(`Formal Addendum #${nextSeq} broadcast to all invited bidders.`);
    logRfqEvent(`broadcast Formal Addendum #${nextSeq} to all invited bidders.`);
    return;
  }

  // Case 2: Replying directly to a targeted supplier question
  const target = replyTargetClarification.value;
  if (target) {
    target.answer = body;
    target.answered_at = stamp;
    target.answered_by = buyerName;
    target.document_attachment_id = attach;
    target.is_published = chatPublishToAll.value;
    target.published_at = chatPublishToAll.value ? stamp : null;
    const supName = getSupplierForRfqSupplier(target.rfq_supplier_id ?? 0);
    chatMessageText.value = '';
    chatAttachmentRef.value = '';
    showChatAttachInput.value = false;
    const nextUnanswered = activeThreadMessages.value.find((c) => !c.answer.trim());
    replyTargetId.value = nextUnanswered ? nextUnanswered.id : null;
    toast.success(
      chatPublishToAll.value
        ? `Reply to Question #${target.sequence_number} published to all bidders.`
        : `Reply to Question #${target.sequence_number} sent to ${supName}.`
    );
    logRfqEvent(
      chatPublishToAll.value
        ? `published reply to Question #${target.sequence_number} (${supName}) to all bidders.`
        : `replied to Question #${target.sequence_number} (${supName}).`
    );
    return;
  }

  // Case 3: Direct buyer clarification message to this specific supplier thread
  const nextSeq = clarifications.value.reduce((m, c) => Math.max(m, c.sequence_number), 0) + 1;
  rfqClarificationsStore.value.push({
    id: Date.now(),
    uuid: `clr-${Date.now()}`,
    rfq_id: rfq.value.id,
    sequence_number: nextSeq,
    rfq_supplier_id: activeChatThreadId.value,
    rfq_line_id: null,
    question: '',
    answer: body,
    is_published: chatPublishToAll.value,
    is_addendum: false,
    asked_at: stamp,
    answered_at: stamp,
    published_at: chatPublishToAll.value ? stamp : null,
    document_attachment_id: attach,
    answered_by: buyerName,
    state: 'active'
  });
  const supName = getSupplierForRfqSupplier(activeChatThreadId.value);
  chatMessageText.value = '';
  chatAttachmentRef.value = '';
  showChatAttachInput.value = false;
  toast.success(
    chatPublishToAll.value
      ? `Clarification #${nextSeq} shared with all bidders.`
      : `Message #${nextSeq} sent to ${supName}.`
  );
};

// ─── Sealed Bid Envelope & Bid Opening Modals ────────────────────────────────
const getQuotationForSubmission = (subId: number) =>
  quotations.value.find((q) => q.bid_submission_id === subId) ?? null;

const showBidModal = ref(false);
const bidSupplierError = ref('');
const bidForm = ref({
  rfq_supplier_id: '',
  envelope_type_lookup_value_id: 'single' as BidEnvelopeType,
  envelope_seal_reference: '',
  currency_id: 'ETB',
  read_out_discount: '',
  late_acceptance_reason: ''
});

const openBidModal = () => {
  bidSupplierError.value = '';
  bidForm.value = {
    rfq_supplier_id: suppliers.value[0] ? String(suppliers.value[0].id) : '',
    envelope_type_lookup_value_id: tenderDetail.value?.is_two_envelope ? 'technical' : 'single',
    envelope_seal_reference: '',
    currency_id: rfq.value?.currency_id ?? 'ETB',
    read_out_discount: '',
    late_acceptance_reason: ''
  };
  showBidModal.value = true;
};

const saveBidSubmission = () => {
  if (!rfq.value || !bidForm.value.rfq_supplier_id) {
    bidSupplierError.value = 'Please select a participating supplier.';
    return;
  }
  bidSupplierError.value = '';
  const subNo = generateSubmissionNumber();
  bidSubmissionsStore.value.push({
    id: Date.now(),
    uuid: `bs-${Date.now()}`,
    rfq_id: rfq.value.id,
    rfq_supplier_id: Number(bidForm.value.rfq_supplier_id),
    bid_opening_id: null,
    submission_number: subNo,
    envelope_type_lookup_value_id: bidForm.value.envelope_type_lookup_value_id,
    received_at: nowStamp(),
    late_acceptance_reason: bidForm.value.late_acceptance_reason.trim(),
    envelope_seal_reference: bidForm.value.envelope_seal_reference.trim() || `SEAL-${Date.now().toString().slice(-6)}`,
    read_out_amount: null,
    currency_id: bidForm.value.envelope_type_lookup_value_id === 'technical' ? null : bidForm.value.currency_id,
    read_out_discount: bidForm.value.read_out_discount.trim(),
    withdrawn_at: null,
    withdrawal_reason: '',
    document_id: `DOC-${subNo}`,
    received_by: getBuyerLabel(rfq.value.buyer_employee_id),
    bid_submission_status_lookup_value_id: 'received',
    state: 'active'
  });
  const rs = suppliers.value.find((s) => s.id === Number(bidForm.value.rfq_supplier_id));
  if (rs && !rs.responded_at) {
    rs.responded_at = todayIso();
    rs.rfq_supplier_status_lookup_value_id = 'responded';
  }
  if (rfq.value.rfq_status_lookup_value_id === 'issued') {
    rfq.value.rfq_status_lookup_value_id = 'open';
  }
  showBidModal.value = false;
  toast.success(`Sealed envelope ${subNo} received and locked until bid opening.`);
  logRfqEvent(`received sealed ${getBidEnvelopeLabel(bidForm.value.envelope_type_lookup_value_id)} ${subNo}.`);
};

// ─── Withdraw Bid Envelope Modal (BidSubmission.withdrawal_reason) ───────────
const showWithdrawBidModal = ref(false);
const withdrawBidTarget = ref<(typeof submissions.value)[number] | null>(null);
const withdrawBidReason = ref('');
const withdrawBidError = ref<string | undefined>(undefined);

const openWithdrawBidModal = (b: (typeof submissions.value)[number]) => {
  withdrawBidTarget.value = b;
  withdrawBidReason.value = b.withdrawal_reason || '';
  withdrawBidError.value = undefined;
  showWithdrawBidModal.value = true;
};

const confirmWithdrawBid = () => {
  const b = withdrawBidTarget.value;
  if (!b) return;
  const reason = withdrawBidReason.value.trim();
  if (!reason) {
    withdrawBidError.value = 'Withdrawal reason is required.';
    return;
  }
  withdrawBidError.value = undefined;
  b.bid_submission_status_lookup_value_id = 'withdrawn';
  b.withdrawn_at = nowStamp();
  b.withdrawal_reason = reason;
  showWithdrawBidModal.value = false;
  toast.warning(`Envelope ${b.submission_number} marked as Withdrawn.`);
  logRfqEvent(`withdrew sealed envelope ${b.submission_number} (${getSupplierForRfqSupplier(b.rfq_supplier_id)}).`);
};

const getBidSubmissionActions = (b: (typeof submissions.value)[number]): DropdownMenuItem[] => {
  const linkedQuote = getQuotationForSubmission(b.id);
  const items: DropdownMenuItem[] = [
    {
      key: 'inspect',
      label: 'View',
      icon: Eye,
      onClick: () => openEnvelopeDrawer(b.id)
    }
  ];
  if (linkedQuote) {
    items.push({
      key: 'open-quote',
      label: `Open ${linkedQuote.quotation_number}`,
      icon: ExternalLink,
      onClick: () => router.push(`/procurement/quotations/${linkedQuote.id}`)
    });
  } else if (
    b.bid_submission_status_lookup_value_id === 'opened' &&
    b.envelope_type_lookup_value_id !== 'technical' &&
    rfq.value
  ) {
    items.push({
      key: 'record-quote',
      label: 'Record Quote',
      icon: Receipt,
      onClick: () =>
        router.push({
          path: '/procurement/quotations/create',
          query: {
            rfqId: String(rfq.value!.id),
            supplierId: String(b.rfq_supplier_id),
            bidSubmissionId: String(b.id)
          }
        })
    });
  }
  items.push(
    { key: 'div', divider: true },
    {
      key: 'reject-late',
      label: 'Reject Late',
      icon: XCircle,
      destructive: true,
      disabled: b.bid_submission_status_lookup_value_id !== 'received',
      onClick: () => {
        openEnvelopeDrawer(b.id);
        envelopeInlineAction.value = { mode: 'reject_late', reason: '' };
      }
    },
    {
      key: 'withdraw',
      label: 'Withdraw',
      icon: Ban,
      destructive: true,
      disabled: b.bid_submission_status_lookup_value_id !== 'received',
      onClick: () => openWithdrawBidModal(b)
    }
  );
  return items;
};

const showOpeningModal = ref(false);
const openingLocationError = ref('');
const openingCorrectionError = ref('');
const openingTwoEnvError = ref('');
const openingForm = ref({
  envelope_type_lookup_value_id: 'technical' as BidEnvelopeType,
  committee_id: 'COM-31',
  opening_location: '',
  minutes: '',
  correction_of_id: null as number | null,
  correction_of_number: '',
  correction_reason: ''
});

const getBidOpeningNumber = (id: number | null) => {
  if (!id) return '';
  return openings.value.find((o) => o.id === id)?.opening_number ?? `BO-${id}`;
};

const openBidOpeningModal = (overrideEnvelope?: BidEnvelopeType) => {
  openingLocationError.value = '';
  openingCorrectionError.value = '';
  openingTwoEnvError.value = '';
  const targetEnv: BidEnvelopeType =
    overrideEnvelope ?? stage3TargetEnvelope.value;
  const matchingCount = submissions.value.filter(
    (b) =>
      b.envelope_type_lookup_value_id === targetEnv &&
      b.bid_submission_status_lookup_value_id === 'received'
  ).length;
  openingForm.value = {
    envelope_type_lookup_value_id: targetEnv,
    committee_id: mandatedOpeningCommitteeId.value,
    opening_location: tenderDetail.value?.opening_location ?? 'Sheraton Addis — Procurement Boardroom B',
    minutes:
      targetEnv === 'technical'
        ? `Committee verified intact seals on ${matchingCount} technical envelope(s). Financial envelopes remain sealed pending Technical Evaluation.`
        : targetEnv === 'financial'
          ? `Committee opened ${matchingCount} financial envelope(s) for technically qualified bidders and read out prices aloud.`
          : `Committee verified intact seals on ${matchingCount} single-envelope bid(s) and recorded read-out totals.`,
    correction_of_id: null,
    correction_of_number: '',
    correction_reason: ''
  };
  showOpeningModal.value = true;
};

const openingTargetSealedCount = computed(() =>
  submissions.value.filter(
    (b) =>
      b.envelope_type_lookup_value_id === openingForm.value.envelope_type_lookup_value_id &&
      b.bid_submission_status_lookup_value_id === 'received'
  ).length
);

const openBidOpeningCorrectionModal = (op: (typeof openings.value)[number]) => {
  openingLocationError.value = '';
  openingCorrectionError.value = '';
  openingTwoEnvError.value = '';
  openingForm.value = {
    envelope_type_lookup_value_id: op.envelope_type_lookup_value_id,
    committee_id: op.committee_id,
    opening_location: op.opening_location,
    minutes: op.minutes,
    correction_of_id: op.id,
    correction_of_number: op.opening_number,
    correction_reason: ''
  };
  showOpeningModal.value = true;
};

const saveBidOpening = () => {
  if (!rfq.value) return;
  openingLocationError.value = '';
  openingCorrectionError.value = '';
  openingTwoEnvError.value = '';
  if (!openingForm.value.opening_location.trim()) {
    openingLocationError.value = 'Opening location is required.';
    return;
  }
  if (openingForm.value.correction_of_id !== null && !openingForm.value.correction_reason.trim()) {
    openingCorrectionError.value = 'Correction reason is required when superseding finalised opening minutes.';
    return;
  }
  if (
    tenderDetail.value?.is_two_envelope &&
    openingForm.value.envelope_type_lookup_value_id === 'financial' &&
    !technicalEvalApproved.value
  ) {
    openingTwoEnvError.value =
      'Two-envelope control: Financial envelopes cannot be opened until the Technical evaluation stage is finalised.';
    return;
  }
  const opNo = generateOpeningNumber();
  const opId = Date.now();
  const correctingId = openingForm.value.correction_of_id;
  if (correctingId !== null) {
    const superseded = bidOpeningsStore.value.find((o) => o.id === correctingId);
    if (superseded) {
      superseded.bid_opening_status_lookup_value_id = 'corrected';
    }
  }
  bidOpeningsStore.value.push({
    id: opId,
    uuid: `bo-${opId}`,
    rfq_id: rfq.value.id,
    opening_number: opNo,
    envelope_type_lookup_value_id: openingForm.value.envelope_type_lookup_value_id,
    opened_at: nowStamp(),
    opening_location: openingForm.value.opening_location.trim(),
    minutes: openingForm.value.minutes.trim() || 'Committee verified seal integrity and logged all on-time bids.',
    finalised_at: null,
    correction_of_id: correctingId,
    correction_reason: openingForm.value.correction_reason.trim(),
    committee_id: openingForm.value.committee_id || mandatedOpeningCommitteeId.value,
    document_id: `DOC-${opNo}`,
    bid_opening_status_lookup_value_id: 'draft',
    state: 'active'
  });
  createDefaultOpeningAttendance(opId);
  showOpeningModal.value = false;
  if (inspectedStage.value === 'opening') {
    stage3SubTab.value = 'sessions';
  }
  openOpeningDrawer(opId);
  toast.success(
    correctingId !== null
      ? `Correction Minutes ${opNo} drafted. Confirm committee quorum to finalise.`
      : `Bid Opening ${opNo} drafted. Confirm committee quorum signatures to finalise & unseal.`
  );
  logRfqEvent(
    correctingId !== null
      ? `issued correction Bid Opening ${opNo} superseding ${openingForm.value.correction_of_number}.`
      : `recorded draft Bid Opening ${opNo} (${getBidEnvelopeLabel(openingForm.value.envelope_type_lookup_value_id)}).`
  );
};

const getOpeningSignedCount = (opId: number) =>
  getOpeningAttendances(opId).filter((a) => Boolean(a.signed_at)).length;

const isOpeningQuorumMet = (opId: number) =>
  getOpeningSignedCount(opId) >= mandatedOpeningQuorum.value;

const toggleAttendeeSignature = (att: (typeof committeeAttendancesStore.value)[number]) => {
  if (inspectedOpening.value?.finalised_at) return;
  att.signed_at = att.signed_at ? null : nowStamp();
};

const handleQuickFinaliseOpening = (op: (typeof openings.value)[number]) => {
  if (!isOpeningQuorumMet(op.id)) {
    openOpeningDrawer(op.id);
    toast.info(
      `Confirm committee quorum (${getOpeningSignedCount(op.id)}/${mandatedOpeningQuorum.value} signed) before locking ${op.opening_number}.`
    );
    return;
  }
  finaliseOpening(op);
};

const finaliseOpening = (op: (typeof openings.value)[number]) => {
  if (
    tenderDetail.value?.is_two_envelope &&
    op.envelope_type_lookup_value_id === 'financial' &&
    !technicalEvalApproved.value
  ) {
    toast.error('Finalise the Technical evaluation stage before opening Financial envelopes.');
    return;
  }
  if (!isOpeningQuorumMet(op.id)) {
    openOpeningDrawer(op.id);
    toast.warning(
      `Committee quorum required: ${mandatedOpeningQuorum.value} signed members needed (currently ${getOpeningSignedCount(op.id)}).`
    );
    return;
  }
  op.finalised_at = nowStamp();
  op.bid_opening_status_lookup_value_id = 'finalised';
  let openedCount = 0;
  let skippedDisqCount = 0;
  submissions.value
    .filter(
      (b) =>
        b.envelope_type_lookup_value_id === op.envelope_type_lookup_value_id &&
        b.bid_submission_status_lookup_value_id === 'received'
    )
    .forEach((b) => {
      // Two-envelope rule: keep disqualified / non-responsive bidders' financial envelopes sealed unopened
      if (op.envelope_type_lookup_value_id === 'financial') {
        const linkedQuote = quotations.value.find((q) => q.rfq_supplier_id === b.rfq_supplier_id);
        const linkedSup = suppliers.value.find((s) => s.id === b.rfq_supplier_id);
        if (
          linkedQuote?.quotation_status_lookup_value_id === 'non_responsive' ||
          linkedSup?.rfq_supplier_status_lookup_value_id === 'disqualified'
        ) {
          b.bid_submission_status_lookup_value_id = 'disqualified';
          skippedDisqCount += 1;
          return;
        }
      }
      b.bid_opening_id = op.id;
      b.bid_submission_status_lookup_value_id = 'opened';
      openedCount += 1;
      if (op.envelope_type_lookup_value_id !== 'technical' && b.read_out_amount === null) {
        const linkedQuote = quotations.value.find((q) => q.rfq_supplier_id === b.rfq_supplier_id);
        b.read_out_amount = linkedQuote ? linkedQuote.grand_total : 0;
      }
    });

  // Seamless linear Stage 4 handoff: opening Financial envelopes automatically drafts Financial Evaluation
  if (op.envelope_type_lookup_value_id === 'financial') {
    const finEval = ensureDraftEvaluationForStage('financial', op.id);
    if (inspectedStage.value === 'evaluation') {
      closeOpeningDrawer();
      stage4SubTab.value = 'bidders';
    }
    toast.success(
      `${op.opening_number} locked. ${openedCount} financial envelope(s) opened${skippedDisqCount > 0 ? ` (${skippedDisqCount} disqualified kept unopened)` : ''} — ${finEval?.evaluation_number ?? 'Financial Evaluation'} ready to rank.`
    );
  } else {
    toast.success(
      op.envelope_type_lookup_value_id === 'technical'
        ? `${op.opening_number} finalised & locked. ${openedCount} technical envelope(s) opened — ready for Technical Evaluation.`
        : `${op.opening_number} finalised & locked. ${openedCount} envelope(s) opened and read-out prices revealed.`
    );
  }
  logRfqEvent(`finalised Bid Opening ${op.opening_number} (${getBidEnvelopeLabel(op.envelope_type_lookup_value_id)}).`);
};

// ─── Stage 3 Inspector Drawers (Envelope Dossier & Opening Session Minutes) ──
const inspectedEnvelopeId = ref<number | null>(null);
const inspectedEnvelope = computed(
  () => submissions.value.find((b) => b.id === inspectedEnvelopeId.value) ?? null
);
const inspectedEnvelopeQuotation = computed(() =>
  inspectedEnvelope.value ? getQuotationForSubmission(inspectedEnvelope.value.id) : null
);
const inspectedEnvelopeSupplierQuotation = computed(() => {
  if (!inspectedEnvelope.value) return null;
  return (
    inspectedEnvelopeQuotation.value ??
    quotations.value.find(
      (q) =>
        q.rfq_supplier_id === inspectedEnvelope.value!.rfq_supplier_id &&
        !['superseded', 'expired'].includes(q.quotation_status_lookup_value_id)
    ) ??
    null
  );
});
const getSupplierDocChecklist = (rfqSupplierId: number) =>
  requiredDocs.value.map((req) => ({
    req,
    rec: getSupplierDocRecord(rfqSupplierId, req.id)
  }));
const getSupplierTechEnvelope = (rfqSupplierId: number) =>
  submissions.value.find(
    (b) =>
      b.rfq_supplier_id === rfqSupplierId &&
      ['technical', 'single'].includes(b.envelope_type_lookup_value_id)
  ) ?? null;
const openedEnvelopesMissingQuotation = computed(() => {
  const seenSuppliers = new Set<number>();
  return submissions.value.filter((b) => {
    if (b.bid_submission_status_lookup_value_id !== 'opened') return false;
    if (getQuotationForSubmission(b.id)) return false;
    const hasActiveQuote = quotations.value.some(
      (q) =>
        q.rfq_supplier_id === b.rfq_supplier_id &&
        !['superseded', 'expired'].includes(q.quotation_status_lookup_value_id)
    );
    if (hasActiveQuote) return false;
    if (seenSuppliers.has(b.rfq_supplier_id)) return false;
    seenSuppliers.add(b.rfq_supplier_id);
    return true;
  });
});
const inspectedEnvelopeOpening = computed(() =>
  inspectedEnvelope.value?.bid_opening_id
    ? openings.value.find((o) => o.id === inspectedEnvelope.value!.bid_opening_id) ?? null
    : null
);
const isEnvelopeDetailsOpen = ref(false);
const editingReadOut = ref(false);
const readOutEditForm = ref({ amount: '', discount: '' });
const readOutAmountError = ref('');
const envelopeInlineAction = ref<{ mode: 'reject_late' | 'withdraw'; reason: string } | null>(null);
const envelopeActionError = ref('');

const inspectedEnvelopeSteps = computed<BaseStepperItem<string>[]>(() => {
  const b = inspectedEnvelope.value;
  if (!b) return [];
  const status = b.bid_submission_status_lookup_value_id;
  const isError = ['withdrawn', 'rejected_late', 'rejected_at_opening', 'disqualified'].includes(status);
  const isOpened = status === 'opened';
  const linkedQuote = inspectedEnvelopeQuotation.value;
  return [
    {
      id: 'received',
      label: 'Received',
      subtitle: formatDisplayDate(b.received_at.slice(0, 10)),
      state: 'done'
    },
    {
      id: 'opening',
      label: status === 'withdrawn' ? 'Withdrawn' : isError ? 'Rejected' : 'Opened',
      subtitle: inspectedEnvelopeOpening.value
        ? inspectedEnvelopeOpening.value.opening_number
        : b.withdrawn_at
          ? formatDisplayDate(b.withdrawn_at.slice(0, 10))
          : isError
            ? 'Unopened'
            : 'Sealed',
      state: isError ? 'error' : isOpened ? 'done' : 'active'
    },
    {
      id: 'quotation',
      label: 'Quotation',
      subtitle: linkedQuote
        ? linkedQuote.quotation_number
        : b.envelope_type_lookup_value_id === 'technical'
          ? 'Technical only'
          : 'Pending',
      state: linkedQuote ? 'done' : isOpened && b.envelope_type_lookup_value_id !== 'technical' ? 'active' : 'queued'
    }
  ];
});

const openEnvelopeDrawer = (subId: number) => {
  inspectedSupplierId.value = null;
  inspectedOpeningId.value = null;
  inspectedScoreQuotationId.value = null;
  inspectedEnvelopeId.value = subId;
  isEnvelopeDetailsOpen.value = false;
  editingReadOut.value = false;
  readOutAmountError.value = '';
  envelopeInlineAction.value = null;
  envelopeActionError.value = '';
};

const closeEnvelopeDrawer = () => {
  inspectedEnvelopeId.value = null;
  isEnvelopeDetailsOpen.value = false;
  editingReadOut.value = false;
  readOutAmountError.value = '';
  envelopeInlineAction.value = null;
  envelopeActionError.value = '';
};

const startEditReadOut = () => {
  if (!inspectedEnvelope.value) return;
  readOutAmountError.value = '';
  readOutEditForm.value = {
    amount: inspectedEnvelope.value.read_out_amount !== null ? String(inspectedEnvelope.value.read_out_amount) : '',
    discount: inspectedEnvelope.value.read_out_discount || ''
  };
  editingReadOut.value = true;
};

const saveReadOutEdit = () => {
  if (!inspectedEnvelope.value) return;
  const rawAmt = String(readOutEditForm.value.amount ?? '').trim();
  const parsed = rawAmt === '' ? null : Number(rawAmt);
  if (parsed !== null && Number.isNaN(parsed)) {
    readOutAmountError.value = 'Please enter a valid numeric read-out amount.';
    return;
  }
  readOutAmountError.value = '';
  inspectedEnvelope.value.read_out_amount = parsed;
  inspectedEnvelope.value.read_out_discount = readOutEditForm.value.discount.trim();
  editingReadOut.value = false;
  toast.success(`Read-out details updated for ${inspectedEnvelope.value.submission_number}.`);
};

const submitEnvelopeInlineAction = () => {
  if (!inspectedEnvelope.value || !envelopeInlineAction.value) return;
  const { mode, reason } = envelopeInlineAction.value;
  if (!reason.trim()) {
    envelopeActionError.value =
      mode === 'reject_late'
        ? 'Reason is required for rejecting this late envelope.'
        : 'Withdrawal reason is required.';
    return;
  }
  envelopeActionError.value = '';
  if (mode === 'reject_late') {
    inspectedEnvelope.value.bid_submission_status_lookup_value_id = 'rejected_late';
    inspectedEnvelope.value.late_acceptance_reason = reason.trim();
    toast.warning(`Envelope ${inspectedEnvelope.value.submission_number} marked Rejected Late (unopened).`);
    logRfqEvent(`rejected late sealed envelope ${inspectedEnvelope.value.submission_number} unopened.`);
  } else {
    inspectedEnvelope.value.bid_submission_status_lookup_value_id = 'withdrawn';
    inspectedEnvelope.value.withdrawn_at = nowStamp();
    inspectedEnvelope.value.withdrawal_reason = reason.trim();
    toast.warning(`Envelope ${inspectedEnvelope.value.submission_number} marked Withdrawn.`);
    logRfqEvent(`withdrew sealed envelope ${inspectedEnvelope.value.submission_number}.`);
  }
  envelopeInlineAction.value = null;
};

const inspectedOpeningId = ref<number | null>(null);
const inspectedOpening = computed(
  () => openings.value.find((o) => o.id === inspectedOpeningId.value) ?? null
);
const isOpeningDetailsOpen = ref(false);

const getOpeningLinkedEnvelopes = (op: (typeof openings.value)[number]) => {
  const opened = submissions.value.filter((b) => b.bid_opening_id === op.id);
  if (opened.length > 0 || op.finalised_at) return opened;
  return submissions.value.filter(
    (b) =>
      b.envelope_type_lookup_value_id === op.envelope_type_lookup_value_id &&
      b.bid_submission_status_lookup_value_id === 'received'
  );
};

const inspectedOpeningEnvelopes = computed(() =>
  inspectedOpening.value ? getOpeningLinkedEnvelopes(inspectedOpening.value) : []
);

const openOpeningDrawer = (opId: number) => {
  inspectedSupplierId.value = null;
  inspectedEnvelopeId.value = null;
  inspectedScoreQuotationId.value = null;
  inspectedOpeningId.value = opId;
  isOpeningDetailsOpen.value = false;
};

const closeOpeningDrawer = () => {
  inspectedOpeningId.value = null;
  isOpeningDetailsOpen.value = false;
};

const getOpeningActions = (op: (typeof openings.value)[number]): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
    {
      key: 'view',
      label: 'View Minutes',
      icon: Eye,
      onClick: () => openOpeningDrawer(op.id)
    }
  ];
  if (!op.finalised_at) {
    items.push({
      key: 'finalise',
      label: 'Finalise Opening',
      icon: Lock,
      onClick: () => handleQuickFinaliseOpening(op)
    });
  } else if (op.bid_opening_status_lookup_value_id === 'finalised') {
    items.push({
      key: 'correct',
      label: 'Issue Correction',
      icon: RotateCcw,
      onClick: () => openBidOpeningCorrectionModal(op)
    });
  }
  return items;
};

// ─── Evaluation Stage & Effortless Bidder Scoring Drawer ─────────────────────
const selectedEvalId = ref<number | null>(evaluations.value[0]?.id ?? null);
watch(evaluations, (list) => {
  if (list.length > 0 && !list.some((e) => e.id === selectedEvalId.value)) {
    selectedEvalId.value = list[list.length - 1].id;
  }
});
const activeEvaluation = computed(
  () =>
    activeDraftEvaluation.value ??
    evaluations.value.find((e) => e.id === selectedEvalId.value) ??
    evaluations.value[evaluations.value.length - 1] ??
    null
);

const ensureDraftEvaluationForStage = (stage: EvaluationStage, bidOpeningId?: number | null) => {
  if (!rfq.value) return null;
  const existing = evaluations.value.find(
    (e) => e.stage_lookup_value_id === stage && e.evaluation_status_lookup_value_id !== 'cancelled'
  );
  if (existing) {
    selectedEvalId.value = existing.id;
    return existing;
  }
  const evNo = generateEvaluationNumber();
  const id = Date.now();
  const mandated = getMandatedEvalForStage(stage);
  const defaultNote =
    stage === 'technical'
      ? 'Two-envelope Technical Evaluation — score technical specs & delivery first; financial prices remain sealed until Technical Evaluation passes.'
      : stage === 'financial'
        ? 'Financial Evaluation — lowest-price formula applied to opened financial envelopes and combined with locked technical scores.'
        : 'Combined technical, commercial, and lowest-price evaluation against locked RFQ criteria.';
  const created = {
    id,
    uuid: `ev-${id}`,
    rfq_id: rfq.value.id,
    evaluation_number: evNo,
    stage_lookup_value_id: stage,
    evaluated_at: todayIso(),
    methodology_note: defaultNote,
    finalised_at: null,
    bid_opening_id:
      bidOpeningId ??
      openings.value.find((o) =>
        stage === 'financial'
          ? o.envelope_type_lookup_value_id === 'financial'
          : o.envelope_type_lookup_value_id !== 'financial'
      )?.id ??
      null,
    committee_id: mandated.committeeId,
    document_id: `DOC-${evNo}`,
    evaluated_by: getBuyerLabel(rfq.value.buyer_employee_id),
    evaluation_status_lookup_value_id: 'draft' as const,
    state: 'active' as const
  };
  quotationEvaluationsStore.value.push(created);
  selectedEvalId.value = id;
  return created;
};

const showEvalModal = ref(false);
const evalStageError = ref('');
const evalForm = ref({
  stage_lookup_value_id: 'combined' as EvaluationStage,
  committee_id: 'COM-32',
  methodology_note: ''
});

watch(
  () => evalForm.value.stage_lookup_value_id,
  (stage) => {
    if (showEvalModal.value) {
      evalForm.value.committee_id = getMandatedEvalForStage(stage).committeeId ?? '';
    }
  }
);

const showChangeEvalCommitteeModal = ref(false);
const changeEvalCommitteeTargetId = ref<number | null>(null);
const changeEvalCommitteeValue = ref('');

const openChangeEvalCommitteeModal = (ev: (typeof evaluations.value)[number]) => {
  changeEvalCommitteeTargetId.value = ev.id;
  changeEvalCommitteeValue.value = ev.committee_id ?? '';
  showChangeEvalCommitteeModal.value = true;
};

const confirmChangeEvalCommittee = () => {
  const ev = evaluations.value.find((e) => e.id === changeEvalCommitteeTargetId.value);
  if (!ev) {
    showChangeEvalCommitteeModal.value = false;
    return;
  }
  ev.committee_id = changeEvalCommitteeValue.value || null;
  showChangeEvalCommitteeModal.value = false;
  toast.success(
    `${ev.evaluation_number} committee updated to ${ev.committee_id ? getSourcingCommitteeLabel(ev.committee_id) : 'Buyer Direct'}.`
  );
  logRfqEvent(
    `updated committee on ${ev.evaluation_number} (${getEvaluationStageLabel(ev.stage_lookup_value_id)}) to ${ev.committee_id ? getSourcingCommitteeLabel(ev.committee_id) : 'Buyer Direct'}.`
  );
};

const showReturnEvalModal = ref(false);
const returnEvalTargetId = ref<number | null>(null);
const returnEvalReason = ref('');
const returnEvalError = ref('');
const returnEvalTarget = computed(
  () => evaluations.value.find((e) => e.id === returnEvalTargetId.value) ?? null
);

const openReturnEvalModal = (ev: (typeof evaluations.value)[number]) => {
  returnEvalTargetId.value = ev.id;
  returnEvalReason.value = '';
  returnEvalError.value = '';
  showReturnEvalModal.value = true;
};

const confirmReturnEval = () => {
  const ev = returnEvalTarget.value;
  if (!ev) return;
  const reason = returnEvalReason.value.trim();
  if (!reason) {
    returnEvalError.value = 'Please provide a reason for returning this finalised evaluation for re-scoring.';
    return;
  }
  if (linkedAwards.value.length > 0) {
    returnEvalError.value = 'Cannot reopen evaluation because an Award Recommendation already exists.';
    return;
  }
  if (
    tenderDetail.value?.is_two_envelope &&
    ev.stage_lookup_value_id === 'technical' &&
    financialOpeningFinalised.value
  ) {
    returnEvalError.value =
      'Two-envelope integrity rule: Technical evaluation cannot be reopened after Financial envelopes have been opened.';
    return;
  }

  ev.evaluation_status_lookup_value_id = 'returned';
  ev.finalised_at = null;

  // Clear auto-computed lowest-price entries when reopening financial/combined so fresh offers recompute
  if (['financial', 'combined'].includes(ev.stage_lookup_value_id)) {
    quotationEvaluationScoresStore.value = quotationEvaluationScoresStore.value.filter(
      (s) => !(s.quotation_evaluation_id === ev.id && s.scored_by === 'System Formula')
    );
  }

  // Clear frozen ranks and restore quotations disqualified solely by knockout scoring so they can be re-evaluated
  quotations.value.forEach((q) => {
    if (
      q.quotation_status_lookup_value_id === 'non_responsive' &&
      q.non_responsive_reason?.startsWith('Failed knockout criterion')
    ) {
      q.quotation_status_lookup_value_id = 'submitted';
      q.non_responsive_reason = '';
    }
    if (!['superseded', 'expired', 'non_responsive'].includes(q.quotation_status_lookup_value_id)) {
      q.rank = null;
      q.total_score = null;
    }
  });

  manualWinnerOverride.value = false;
  selectedEvalId.value = ev.id;
  stage4SubTab.value = 'bidders';
  showReturnEvalModal.value = false;
  toast.info(`${ev.evaluation_number} returned for re-scoring. Adjust scores and finalise again.`);
  logRfqEvent(
    `returned ${getEvaluationStageLabel(ev.stage_lookup_value_id)} Evaluation ${ev.evaluation_number} for re-scoring (${reason}).`
  );
};

const openEvalModal = () => {
  evalStageError.value = '';
  const targetStage: EvaluationStage = tenderDetail.value?.is_two_envelope
    ? technicalEvalApproved.value
      ? 'financial'
      : 'technical'
    : 'combined';
  const mandated = getMandatedEvalForStage(targetStage);
  evalForm.value = {
    stage_lookup_value_id: targetStage,
    committee_id: mandated.committeeId ?? '',
    methodology_note: ''
  };
  showEvalModal.value = true;
};

const saveEvaluationStage = () => {
  if (!rfq.value) return;
  const duplicate = evaluations.value.some(
    (e) => e.stage_lookup_value_id === evalForm.value.stage_lookup_value_id
  );
  if (duplicate) {
    evalStageError.value = `An evaluation stage for "${getEvaluationStageLabel(evalForm.value.stage_lookup_value_id)}" already exists on this RFQ.`;
    return;
  }
  evalStageError.value = '';
  const ev = ensureDraftEvaluationForStage(evalForm.value.stage_lookup_value_id);
  if (ev) {
    if (evalForm.value.committee_id) ev.committee_id = evalForm.value.committee_id;
    if (evalForm.value.methodology_note.trim()) ev.methodology_note = evalForm.value.methodology_note.trim();
  }
  if (['closed', 'issued', 'open'].includes(rfq.value.rfq_status_lookup_value_id)) {
    rfq.value.rfq_status_lookup_value_id = 'under_evaluation';
  }
  showEvalModal.value = false;
  toast.success(`Evaluation stage ${ev?.evaluation_number ?? ''} created.`);
  logRfqEvent(`created ${getEvaluationStageLabel(evalForm.value.stage_lookup_value_id)} Evaluation ${ev?.evaluation_number ?? ''}.`);
};

const finaliseEvaluation = (ev: (typeof evaluations.value)[number]) => {
  if (!canFinaliseActiveEvaluation.value && !ev.finalised_at) {
    toast.warning(finaliseEvaluationLockHint.value);
    return;
  }
  const { rankedCount, knockoutCount } = computeAndFinaliseEvaluation(ev.id);
  manualWinnerOverride.value = false;
  selectedWinnerQuotationId.value = getTopRankedQuotationId(rankedQuotations.value);
  const nextMsg =
    tenderDetail.value?.is_two_envelope && ev.stage_lookup_value_id === 'technical'
      ? ` Next: click "Open Financial Envelopes" to unseal qualified bidders' prices.`
      : ' Final rankings locked — ready to Create Award.';
  toast.success(
    `${ev.evaluation_number} finalised: ${rankedCount} responsive bidder(s) evaluated${knockoutCount > 0 ? ` (${knockoutCount} failed knockout)` : ''}.${nextMsg}`
  );
  logRfqEvent(
    `finalised ${getEvaluationStageLabel(ev.stage_lookup_value_id)} Evaluation ${ev.evaluation_number} and updated quotation rankings.`
  );
};

// ─── Stage 4 Slide-Over: Bidder Scoring Drawer (680px All-in-One Scorecard) ──
const inspectedScoreQuotationId = ref<number | null>(null);
const inspectedScoreQuotation = computed(
  () => quotations.value.find((q) => q.id === inspectedScoreQuotationId.value) ?? null
);
const inspectedScoreIndex = computed(() =>
  rankedQuotations.value.findIndex((q) => q.id === inspectedScoreQuotationId.value)
);
const isScoreDrawerOfferOpen = ref(false);
const scoreDrawerError = ref('');
const draftScoreMap = ref<
  Record<number, { raw_score: number | null; is_pass: boolean; remark: string; touched: boolean }>
>({});

const openScoreDrawer = (quotationId: number) => {
  inspectedSupplierId.value = null;
  inspectedEnvelopeId.value = null;
  inspectedOpeningId.value = null;
  inspectedScoreQuotationId.value = quotationId;
  isScoreDrawerOfferOpen.value = false;
  scoreDrawerError.value = '';

  const map: Record<number, { raw_score: number | null; is_pass: boolean; remark: string; touched: boolean }> = {};
  const draftEv = activeDraftEvaluation.value;
  for (const rc of criteria.value) {
    const inDraft = draftEv
      ? quotationEvaluationScoresStore.value.find(
          (s) =>
            s.quotation_evaluation_id === draftEv.id &&
            s.supplier_quotation_id === quotationId &&
            s.rfq_evaluation_criterion_id === rc.id
        )
      : null;
    const stored = inDraft
      ? { avg: Number(inDraft.raw_score), isPass: inDraft.is_pass !== false, remark: inDraft.remark || '' }
      : getStoredCriterionScoreSummary(quotationId, rc.id);
    map[rc.id] = {
      raw_score: stored ? stored.avg : null,
      is_pass: stored ? stored.isPass : true,
      remark: stored ? stored.remark : '',
      touched: Boolean(stored)
    };
  }
  draftScoreMap.value = map;
};

const closeScoreDrawer = () => {
  inspectedScoreQuotationId.value = null;
  isScoreDrawerOfferOpen.value = false;
  scoreDrawerError.value = '';
};

const canEditCriterionInDrawer = (rc: (typeof criteria.value)[number]) => {
  const ev = activeDraftEvaluation.value;
  const q = inspectedScoreQuotation.value;
  if (!ev || !q || q.quotation_status_lookup_value_id === 'non_responsive') return false;
  return isCriterionInEvalStage(rc, ev.stage_lookup_value_id) && !isAutoLowestPriceCriterion(rc);
};

const hasEditableCriteriaInDrawer = computed(() =>
  criteria.value.some((rc) => canEditCriterionInDrawer(rc))
);

const setDraftNumericScore = (
  rc: (typeof criteria.value)[number],
  value: number | string
) => {
  const entry = draftScoreMap.value[rc.id];
  if (!entry) return;
  const parsed = Number(value);
  if (Number.isNaN(parsed)) {
    entry.raw_score = null;
    entry.touched = false;
    return;
  }
  const clamped = Math.max(0, Math.min(rc.maximum_score, Math.round(parsed * 10) / 10));
  entry.raw_score = clamped;
  entry.is_pass = rc.minimum_pass_score !== null ? clamped >= rc.minimum_pass_score : true;
  entry.touched = true;
};

const setDraftPassFail = (rc: (typeof criteria.value)[number], pass: boolean) => {
  const entry = draftScoreMap.value[rc.id];
  if (!entry) return;
  entry.raw_score = pass ? rc.maximum_score : 0;
  entry.is_pass = pass;
  entry.touched = true;
};

const getCriterionWeightedContribution = (
  rc: (typeof criteria.value)[number],
  raw: number | null
) => {
  if (raw === null || rc.maximum_score <= 0) return null;
  return Math.round(((raw / rc.maximum_score) * rc.weight_percent) * 10) / 10;
};

const drawerLiveSummary = computed(() => {
  const q = inspectedScoreQuotation.value;
  if (!q) return { score: null as number | null, maxWeight: 100, hasKnockoutFail: false, missingCount: 0 };
  let total = 0;
  let hasAny = false;
  let hasKnockoutFail = false;
  let missingCount = 0;

  for (const rc of criteria.value) {
    if (!arePricesUnsealedInStage4.value && isFinancialCriterion(rc)) continue;
    if (canEditCriterionInDrawer(rc)) {
      const entry = draftScoreMap.value[rc.id];
      if (entry && entry.raw_score !== null) {
        hasAny = true;
        const failed =
          !entry.is_pass || (rc.minimum_pass_score !== null && entry.raw_score < rc.minimum_pass_score);
        if (rc.is_knockout && failed) hasKnockoutFail = true;
        if (rc.maximum_score > 0) total += (entry.raw_score / rc.maximum_score) * rc.weight_percent;
      } else {
        missingCount += 1;
      }
    } else if (isAutoLowestPriceCriterion(rc)) {
      const stored = getStoredCriterionScoreSummary(q.id, rc.id);
      const auto = getAutoLowestPriceInfo(q, rc);
      const raw = stored ? stored.avg : auto?.raw ?? null;
      if (raw !== null && rc.maximum_score > 0) {
        hasAny = true;
        total += (raw / rc.maximum_score) * rc.weight_percent;
      }
    } else {
      const stored = getStoredCriterionScoreSummary(q.id, rc.id);
      if (stored) {
        hasAny = true;
        const failed =
          !stored.isPass || (rc.minimum_pass_score !== null && stored.avg < rc.minimum_pass_score);
        if (rc.is_knockout && failed) hasKnockoutFail = true;
        if (rc.maximum_score > 0) total += (stored.avg / rc.maximum_score) * rc.weight_percent;
      }
    }
  }

  return {
    score: hasAny ? Math.round(total * 10) / 10 : null,
    maxWeight: activeScoreCeilingWeight.value || 100,
    hasKnockoutFail,
    missingCount
  };
});

const saveBidderScores = (advanceToNext = false) => {
  const q = inspectedScoreQuotation.value;
  if (!q) return;
  const ev = activeDraftEvaluation.value;
  if (!ev) {
    toast.info('This evaluation stage is already locked.');
    return;
  }

  const editable = criteria.value.filter((rc) => canEditCriterionInDrawer(rc));
  let savedCount = 0;
  for (const rc of editable) {
    const entry = draftScoreMap.value[rc.id];
    if (!entry || entry.raw_score === null) continue;
    const raw = Math.max(0, Math.min(rc.maximum_score, Number(entry.raw_score)));
    const isPass =
      getCriterionById(rc.evaluation_criterion_id)?.scoring_method_lookup_value_id === 'pass_fail'
        ? entry.is_pass
        : rc.minimum_pass_score !== null
          ? raw >= rc.minimum_pass_score
          : true;

    const existing = quotationEvaluationScoresStore.value.find(
      (s) =>
        s.quotation_evaluation_id === ev.id &&
        s.supplier_quotation_id === q.id &&
        s.rfq_evaluation_criterion_id === rc.id
    );
    if (existing) {
      existing.raw_score = raw;
      existing.is_pass = isPass;
      existing.remark = entry.remark.trim();
    } else {
      quotationEvaluationScoresStore.value.push({
        id: Date.now() + Math.floor(Math.random() * 10000),
        uuid: `evs-${Date.now()}-${rc.id}`,
        quotation_evaluation_id: ev.id,
        supplier_quotation_id: q.id,
        rfq_evaluation_criterion_id: rc.id,
        raw_score: raw,
        is_pass: isPass,
        remark: entry.remark.trim(),
        scored_by: rfq.value ? getBuyerLabel(rfq.value.buyer_employee_id) : 'Yonas Alemu',
        state: 'active'
      });
    }
    savedCount += 1;
  }

  if (savedCount === 0) {
    scoreDrawerError.value = 'Enter or slide at least one criterion score before saving.';
    return;
  }
  scoreDrawerError.value = '';

  const supName = getSupplierForRfqSupplier(q.rfq_supplier_id);
  const liveScore = drawerLiveSummary.value.score;
  toast.success(
    `Saved scores for ${supName}${liveScore !== null ? ` (${liveScore.toFixed(1)} / ${drawerLiveSummary.value.maxWeight} pts)` : ''}.`
  );

  if (advanceToNext && inspectedScoreIndex.value >= 0 && inspectedScoreIndex.value < rankedQuotations.value.length - 1) {
    const nextQuote = rankedQuotations.value[inspectedScoreIndex.value + 1];
    openScoreDrawer(nextQuote.id);
    return;
  }
  closeScoreDrawer();
};

const navigateScoreDrawer = (delta: -1 | 1) => {
  const nextIdx = inspectedScoreIndex.value + delta;
  if (nextIdx >= 0 && nextIdx < rankedQuotations.value.length) {
    openScoreDrawer(rankedQuotations.value[nextIdx].id);
  }
};

const getEvaluationBidderBadge = (
  q: (typeof quotations.value)[number],
  idx: number
): { label: string; color: BadgeColor } => {
  if (q.quotation_status_lookup_value_id === 'non_responsive') {
    return { label: 'Non-Responsive', color: 'error' };
  }
  if (isFinalEvaluationApproved.value) {
    const rank = q.rank ?? idx + 1;
    return {
      label: rank === 1 ? '#1 Winner' : `#${rank}`,
      color: rank === 1 ? 'success' : rank === 2 ? 'blue' : 'indigo'
    };
  }
  if (stage4Phase.value === 'financial_opening') {
    return { label: 'Tech Passed', color: 'success' };
  }
  const sum = getBidderScoringSummary(q);
  if (sum.hasKnockoutFail) return { label: 'Below Min Pass', color: 'error' };
  if (!sum.isFullyScored) return { label: 'Needs Scoring', color: 'warning' };
  return { label: 'Scored', color: 'blue' };
};

const getEvaluationBidderActions = (q: (typeof quotations.value)[number]): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
    {
      key: 'score',
      label: activeDraftEvaluation.value ? 'Score Bidder' : 'View Scorecard',
      icon: ListChecks,
      onClick: () => openScoreDrawer(q.id)
    }
  ];
  if (isFinalEvaluationApproved.value && q.quotation_status_lookup_value_id !== 'non_responsive') {
    items.push({
      key: 'winner',
      label: selectedWinnerQuotationId.value === q.id ? 'Selected for Award' : 'Select for Award',
      icon: Award,
      disabled: selectedWinnerQuotationId.value === q.id,
      onClick: () => {
        manualWinnerOverride.value = true;
        selectedWinnerQuotationId.value = q.id;
        toast.info(`${getSupplierForRfqSupplier(q.rfq_supplier_id)} selected as Award candidate.`);
      }
    });
  }
  items.push({
    key: 'open-quote',
    label: `Open ${q.quotation_number}`,
    icon: ExternalLink,
    onClick: () => router.push(`/procurement/quotations/${q.id}`)
  });
  return items;
};

const getEvalReportActions = (ev: (typeof evaluations.value)[number]): DropdownMenuItem[] => {
  const items: DropdownMenuItem[] = [
    {
      key: 'score',
      label: 'Open Scoring',
      icon: ListChecks,
      onClick: () => {
        selectedEvalId.value = ev.id;
        stage4SubTab.value = 'bidders';
      }
    }
  ];
  if (!ev.finalised_at) {
    items.push({
      key: 'change-committee',
      label: 'Change Committee',
      icon: Users,
      onClick: () => openChangeEvalCommitteeModal(ev)
    });
    items.push({
      key: 'finalise',
      label: ev.stage_lookup_value_id === 'technical' ? 'Finalise Technical Eval' : 'Finalise & Rank',
      icon: CheckCircle2,
      disabled: !canFinaliseActiveEvaluation.value,
      onClick: () => finaliseEvaluation(ev)
    });
  } else {
    const blockedByAward = linkedAwards.value.length > 0;
    const blockedByFinancialOpen =
      Boolean(tenderDetail.value?.is_two_envelope) &&
      ev.stage_lookup_value_id === 'technical' &&
      financialOpeningFinalised.value;
    items.push({
      key: 'return-rescore',
      label: blockedByAward
        ? 'Return Locked (Award Created)'
        : blockedByFinancialOpen
          ? 'Return Locked (Financial Opened)'
          : 'Return for Re-Scoring',
      icon: RotateCcw,
      disabled: blockedByAward || blockedByFinancialOpen,
      onClick: () => openReturnEvalModal(ev)
    });
  }
  return items;
};

const getRfqCriterionLabel = (recId: number) => {
  const rec = criteria.value.find((c) => c.id === recId);
  const master = rec ? getCriterionById(rec.evaluation_criterion_id) : null;
  return master ? `${master.code} — ${master.name}` : `Criterion #${recId}`;
};

// ─── Activity Log (Figma 10679:31692) ────────────────────────────────────────
const logFilter = ref<'all' | 'milestones'>('all');
const allActivityLogs = computed(() =>
  sourcingActivityLogsStore.value.filter((a) => a.entityType === 'rfq' && a.entityId === rfqId.value)
);
const visibleActivityLogs = computed(() =>
  logFilter.value === 'all'
    ? allActivityLogs.value
    : allActivityLogs.value.filter((a) => !!a.linkTo || /finalised|issued|closed|approved/i.test(a.action))
);

const logFilterMenu = computed<DropdownMenuItem[]>(() => [
  { key: 'sec', sectionLabel: 'Filter Events' },
  { key: 'all', label: 'All Sourcing Events', selected: logFilter.value === 'all', onClick: () => (logFilter.value = 'all') },
  { key: 'milestones', label: 'Key Milestones Only', selected: logFilter.value === 'milestones', onClick: () => (logFilter.value = 'milestones') }
]);

const logMoreMenu = computed<DropdownMenuItem[]>(() => [
  {
    key: 'copy',
    label: 'Copy RFQ Number',
    icon: Copy,
    onClick: () => {
      if (rfq.value) {
        navigator.clipboard?.writeText(rfq.value.rfq_number);
        toast.info(`Copied ${rfq.value.rfq_number}.`);
      }
    }
  },
  { key: 'div', divider: true },
  {
    key: 'reset',
    label: 'Reset Filter',
    icon: RotateCcw,
    disabled: logFilter.value === 'all',
    onClick: () => (logFilter.value = 'all')
  }
]);
</script>

<template>
  <div class="rfq-detail-page">
    <!-- Top Bar directly on transparent canvas (Breadcrumb + Sealed Status Badge + Minimal Round Menu) -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template v-if="rfq" #badge>
          <BaseBadge :color="getRfqStatusColor(rfq.rfq_status_lookup_value_id)" size="sm">
            {{ getRfqStatusLabel(rfq.rfq_status_lookup_value_id) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div v-if="rfq && rfqRoundActionMenu.length > 0" class="lifecycle-cta-group">
        <BaseDropdownMenu :items="rfqRoundActionMenu" minWidth="220px">
          <template #trigger="{ isOpen, toggle }">
            <AppButton
              variant="secondary-gray"
              size="sm"
              :iconOnly="true"
              :active="isOpen"
              title="Round Actions"
              @click.stop="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>

    <div v-if="!rfq" class="detail-card empty-detail-card">
      <p class="empty-title">RFQ or Tender not found</p>
      <p class="empty-sub">The requested sourcing event does not exist in the current store.</p>
    </div>

    <template v-else>
      <!-- CARD 1: Compact Single-Row Hero Card (Title + 2 Summary Metrics on Left | Progress / RFQ Details Tabs on Right) -->
      <div class="detail-card rfq-top-card rfq-top-card--inline">
        <div class="rfq-top-header-block">
          <h1 class="hero-title">{{ rfq.title }}</h1>
          <div class="rfq-summary-metrics">
            <span class="hero-meta-item">
              <span class="hero-meta-label">Closing Date:</span>
              <span class="hero-meta-val">{{ formatDisplayDate(rfq.closing_at) }}</span>
            </span>
            <span class="hero-meta-item">
              <span class="hero-meta-label">Estimated Value:</span>
              <span class="hero-meta-val hero-meta-val--accent"><MoneyValue :value="formatMoney(rfq.estimated_value, rfq.currency_id)" /></span>
            </span>
          </div>
        </div>

        <div class="rfq-top-tabs-row">
          <BaseTabs v-model="activeMainTab" :tabs="mainTabs" type="rounded" size="sm" />
        </div>
      </div>

      <!-- ═════════════════════════════════════════════════════════════════════
           TAB 1: PROGRESS (CARD 2: INLINE STEPPER + ACTIONS | CARD 3: STAGE CONTENT)
           ═════════════════════════════════════════════════════════════════════ -->
      <div v-if="activeMainTab === 'progress'" class="progress-tab-stack">
        <!-- CARD 2: Dedicated Inline Stepper + Thin Divider + Centered Stage Action Buttons (Figma 11558:84605) -->
        <div class="detail-card rfq-stepper-card">
          <div class="rfq-stepper-inline-wrap">
            <BaseStepper
              v-model="inspectedStage"
              :steps="interactiveSteps"
              variant="inline"
            />
          </div>

          <div class="rfq-stepper-divider" />

          <div class="rfq-stepper-actions">
            <!-- Step 1 Actions (Figma 11601:88923: trailing ArrowRight icon) -->
            <template v-if="inspectedStage === 'setup'">
              <AppButton
                v-if="['draft', 'approved'].includes(rfq.rfq_status_lookup_value_id)"
                variant="primary"
                size="sm"
                @click="issueRfq"
              >
                {{ rfq.is_public ? 'Publish Tender & Issue' : 'Issue RFQ' }}
                <template #icon-right><ArrowRight :size="16" /></template>
              </AppButton>
            </template>

            <!-- Step 2 Actions (100% synced with Figma 11550:83481: Secondary color -> Secondary gray -> Primary) -->
            <template v-else-if="inspectedStage === 'bidding'">
              <AppButton
                v-if="['issued', 'open'].includes(rfq.rfq_status_lookup_value_id)"
                variant="secondary-color"
                size="sm"
                @click="openAddendumModal"
              >
                <template #icon-left><Megaphone :size="16" /></template>
                Issue RFQ Update
              </AppButton>
              <AppButton
                v-if="tenderDetail?.is_sealed && ['issued', 'open'].includes(rfq.rfq_status_lookup_value_id)"
                variant="secondary-gray"
                size="sm"
                @click="openBidModal"
              >
                <template #icon-left><Plus :size="16" /></template>
                Log Physical Envelope
              </AppButton>
              <AppButton
                v-else-if="canRecordQuotationNow && !tenderDetail?.is_sealed"
                variant="secondary-gray"
                size="sm"
                @click="router.push({ path: '/procurement/quotations/create', query: { rfqId: String(rfq.id) } })"
              >
                <template #icon-left><Plus :size="16" /></template>
                Record Quotation
              </AppButton>
              <AppButton
                v-if="['issued', 'open'].includes(rfq.rfq_status_lookup_value_id)"
                variant="primary"
                size="sm"
                @click="closeBidding"
              >
                <template #icon-left><Lock :size="16" /></template>
                Close Bidding
                <template #icon-right><ArrowRight :size="16" /></template>
              </AppButton>
            </template>

            <!-- Step 3 Actions (Zero-Guesswork Linear Flow: Auto-bound to Single vs Technical Envelope) -->
            <template v-else-if="inspectedStage === 'opening'">
              <AppButton
                v-if="tenderDetail?.is_sealed && stage3DraftOpening"
                variant="secondary-color"
                size="sm"
                @click="handleQuickFinaliseOpening(stage3DraftOpening)"
              >
                <template #icon-left><Lock :size="16" /></template>
                {{ tenderDetail.is_two_envelope ? 'Finalise Technical Opening' : 'Finalise Draft Opening' }}
              </AppButton>
              <AppButton
                v-else-if="tenderDetail?.is_sealed && stage3SealedCount > 0"
                variant="secondary-color"
                size="sm"
                @click="openBidOpeningModal()"
              >
                <template #icon-left><Lock :size="16" /></template>
                {{ tenderDetail.is_two_envelope ? 'Open Technical Envelopes' : 'Open Sealed Envelopes' }}
              </AppButton>
              <AppButton
                v-else-if="tenderDetail?.is_sealed && !stage3FinalisedOpening"
                variant="secondary-gray"
                size="sm"
                @click="openBidOpeningModal()"
              >
                <template #icon-left><Plus :size="16" /></template>
                {{ tenderDetail.is_two_envelope ? 'Create Technical Opening' : 'Create Bid Opening' }}
              </AppButton>
              <AppButton
                v-else-if="!tenderDetail?.is_sealed && canRecordQuotationNow"
                variant="secondary-gray"
                size="sm"
                @click="router.push({ path: '/procurement/quotations/create', query: { rfqId: String(rfq.id) } })"
              >
                <template #icon-left><Plus :size="16" /></template>
                Record Quotation
              </AppButton>
              <BaseTooltip
                v-if="rfq.rfq_status_lookup_value_id === 'closed'"
                :text="startEvaluationLockHint"
                :disabled="canStartEvaluation"
                placement="top"
                theme="dark"
                :arrow="true"
                :delay="80"
              >
                <AppButton
                  variant="primary"
                  size="sm"
                  :disabled="!canStartEvaluation"
                  @click="startEvaluationPhase"
                >
                  {{ tenderDetail?.is_two_envelope ? 'Start Technical Evaluation' : 'Start Evaluation' }}
                  <template #icon-right><ArrowRight :size="16" /></template>
                </AppButton>
              </BaseTooltip>
            </template>

            <!-- Step 4 Actions (Max 2 Clean Linear Controls — Financial Opening happens right inside Stage 4) -->
            <template v-else-if="inspectedStage === 'evaluation'">
              <AppButton
                v-if="stage4Phase === 'financial_opening' && draftFinancialOpening"
                variant="secondary-color"
                size="sm"
                @click="handleQuickFinaliseOpening(draftFinancialOpening)"
              >
                <template #icon-left><Lock :size="16" /></template>
                Finalise Financial Opening
              </AppButton>
              <AppButton
                v-else-if="stage4Phase === 'financial_opening'"
                variant="secondary-color"
                size="sm"
                @click="openBidOpeningModal('financial')"
              >
                <template #icon-left><Lock :size="16" /></template>
                Open Financial Envelopes
              </AppButton>
              <BaseTooltip
                v-else-if="activeDraftEvaluation"
                :text="finaliseEvaluationLockHint"
                :disabled="canFinaliseActiveEvaluation"
                placement="top"
                theme="dark"
                :arrow="true"
                :delay="80"
              >
                <AppButton
                  variant="secondary-color"
                  size="sm"
                  :disabled="!canFinaliseActiveEvaluation"
                  @click="finaliseEvaluation(activeDraftEvaluation)"
                >
                  <template #icon-left><CheckCircle2 :size="16" /></template>
                  {{ activeDraftEvaluation.stage_lookup_value_id === 'technical' ? 'Finalise Technical Eval' : 'Finalise & Rank' }}
                </AppButton>
              </BaseTooltip>

              <BaseTooltip
                v-if="rfq.rfq_status_lookup_value_id === 'under_evaluation' && linkedAwards.length === 0"
                :text="createAwardLockHint"
                :disabled="canCreateAwardNow"
                placement="top"
                theme="dark"
                :arrow="true"
                :delay="80"
              >
                <AppButton
                  variant="primary"
                  size="sm"
                  :disabled="!canCreateAwardNow"
                  @click="goCreateAward"
                >
                  Create Award
                  <template #icon-right><ArrowRight :size="16" /></template>
                </AppButton>
              </BaseTooltip>
            </template>

            <!-- Step 5 Actions -->
            <template v-else-if="inspectedStage === 'award'">
              <AppButton
                v-if="linkedAwards.length > 0 && pendingOutcomeCount > 0"
                variant="secondary-gray"
                size="sm"
                :badge="pendingOutcomeCount"
                @click="notifyAllPendingBidders"
              >
                <template #icon-left><Send :size="14" /></template>
                Notify Pending Bidders
              </AppButton>
              <BaseTooltip
                v-if="linkedAwards.length === 0"
                :text="createAwardLockHint"
                :disabled="canCreateAwardNow"
                placement="top"
                theme="dark"
                :arrow="true"
                :delay="80"
              >
                <AppButton
                  variant="primary"
                  size="sm"
                  :disabled="!canCreateAwardNow"
                  @click="goCreateAward"
                >
                  <template #icon-left><Award :size="14" /></template>
                  Create Award Recommendation
                </AppButton>
              </BaseTooltip>
              <AppButton
                v-else
                variant="primary"
                size="sm"
                @click="router.push(`/procurement/awards/${linkedAwards[0].id}`)"
              >
                Open {{ linkedAwards[0].recommendation_number }}
                <template #icon-right><ExternalLink :size="14" /></template>
              </AppButton>
            </template>

            <!-- Jump back button when inspecting an earlier completed step -->
            <AppButton
              v-if="isInspectingCompletedStage"
              variant="secondary-gray"
              size="sm"
              @click="inspectedStage = liveStageId"
            >
              Jump to Current Stage
              <template #icon-right><ArrowRight :size="14" /></template>
            </AppButton>
          </div>
        </div>

        <!-- CARD 3: Clean Stage Content Card (Stage Errors/Warnings Appear Inside Here Below Header) -->
        <div class="detail-card stepper-workspace-card">
          <!-- Stage-Scoped Governance Alerts (Rendered Inside Card 3 per Figma 11558:84605) -->
          <div v-if="belowMinimumQuotes || ['cancelled', 'failed'].includes(rfq.rfq_status_lookup_value_id)" class="card3-alert-zone">
            <BaseAlert
              v-if="belowMinimumQuotes"
              type="subtle"
              :status="hasApprovedException ? 'info' : 'warning'"
              :title="hasApprovedException ? 'Below-Minimum Quotations Waiver Approved' : 'Below Minimum Quotations Threshold'"
              :description="
                linkedPolicyException
                  ? `Linked Policy Exception ${linkedPolicyException.exception_number} (${getExceptionStatusLabel(linkedPolicyException.policy_exception_status_lookup_value_id)}) covers ${responsiveQuotationCount} of ${rfq.minimum_quotations} required quotations.`
                  : rfq.below_minimum_reason ||
                    `Received ${responsiveQuotationCount} quotation(s) against minimum requirement of ${rfq.minimum_quotations}. Create a Policy Exception before advancing to evaluation.`
              "
            >
              <template #title-badge>
                <BaseBadge :color="hasApprovedException ? 'success' : 'warning'" size="sm">
                  {{ responsiveQuotationCount }} of {{ rfq.minimum_quotations }}
                </BaseBadge>
              </template>
              <template #button>
                <AppButton
                  v-if="linkedPolicyException"
                  variant="secondary-gray"
                  size="sm"
                  @click="router.push(`/procurement/policy-exceptions/${linkedPolicyException.id}`)"
                >
                  Open {{ linkedPolicyException.exception_number }}
                  <template #icon-right><ExternalLink :size="14" /></template>
                </AppButton>
                <AppButton
                  v-else
                  variant="secondary-gray"
                  size="sm"
                  @click="openExceptionDrawer"
                >
                  <template #icon-left><Plus :size="14" /></template>
                  Create Policy Exception
                </AppButton>
              </template>
            </BaseAlert>

            <BaseAlert
              v-if="['cancelled', 'failed'].includes(rfq.rfq_status_lookup_value_id)"
              type="subtle"
              status="error"
              :title="rfq.rfq_status_lookup_value_id === 'cancelled' ? 'Sourcing Round Cancelled' : 'Sourcing Round Failed'"
              description="Open demand quantities were released back to the sourcing pool. Re-issue a new round to invite suppliers again."
            >
              <template #button>
                <AppButton
                  variant="primary"
                  size="sm"
                  @click="router.push({ path: '/procurement/rfqs/create', query: { reissueFromId: String(rfq.id) } })"
                >
                  <template #icon-left><RefreshCw :size="14" /></template>
                  Re-issue Sourcing Round
                </AppButton>
              </template>
            </BaseAlert>
          </div>

          <!-- ─── STAGE 1: SETUP (Figma 11601:88924) ────────────────── -->
          <div v-if="inspectedStage === 'setup'" class="stage-body">
            <div class="stage-action-bar">
              <div class="stage-heading">
                <div class="stage-title-row">
                  <h3 class="card-title">Setup Stage</h3>
                  <BaseBadge
                    v-if="criteria.length > 0"
                    :color="rubricTotalWeight === 100 ? 'success' : 'warning'"
                    size="sm"
                  >
                    {{ rubricTotalWeight === 100 ? 'Criteria 100% Ready' : `Criteria ${rubricTotalWeight}% / 100%` }}
                  </BaseBadge>
                </div>
                <p class="card-subtitle">
                  Confirm weighted evaluation criteria (100%), required compliance documents, and invited suppliers, then publish.
                </p>
                <p class="card-subtitle">
                  <template v-if="tenderDetail?.is_sealed">
                    {{ tenderDetail.is_two_envelope ? 'Two-Envelope Sealed Tender' : 'Single-Envelope Sealed Tender' }}
                    <template v-if="tenderDetail.opening_at"> · Public Opening {{ formatDisplayDate(tenderDetail.opening_at.slice(0, 10)) }}</template>
                    <template v-if="tenderDetail.opening_location"> · {{ tenderDetail.opening_location }}</template>
                  </template>
                  <template v-else>
                    Unsealed RFQ · Min {{ rfq.minimum_quotations }} Quotations Required
                  </template>
                </p>
              </div>
            </div>

            <!-- Show Warning Banner ONLY if there is an actual pre-issue blocker -->
            <div
              v-if="lines.length === 0 || (criteria.length > 0 && rubricTotalWeight !== 100) || (!rfq.is_public && suppliers.length < rfq.minimum_quotations)"
              class="inner-alert-pad"
            >
              <BaseAlert
                type="subtle"
                status="warning"
                title="Setup Incomplete Before Issuing"
                :description="
                  lines.length === 0
                    ? 'Add at least one RFQ line before issuing.'
                    : criteria.length > 0 && rubricTotalWeight !== 100
                      ? `Evaluation criteria weights currently total ${rubricTotalWeight}% (must equal 100% before issuing).`
                      : `Add at least ${rfq.minimum_quotations} RFQ supplier(s) or enable Public Notice before issuing.`
                "
              />
            </div>

            <!-- Secondary Underline Tabs inside Stage 1 (Figma 11601:88931: border stops at last tab) -->
            <div class="stage-secondary-tabs">
              <UnderlineTabs
                v-model="stage1SubTab"
                :tabs="stage1SubTabs"
                size="sm"
                color="brand"
                :show-bottom-border="false"
              />
            </div>

            <!-- Stage 1 Sub-Tab A: Evaluation Criteria (Figma 11601:88935: 2-Col Outline Card Grid) -->
            <div v-if="stage1SubTab === 'rubric'" class="stage-cards-pad">
              <div v-if="criteria.length === 0" class="empty-block">
                No weighted evaluation criteria configured (evaluated on lowest responsive price).
              </div>
              <div v-else class="stage-card-grid">
                <div v-for="rc in criteria" :key="rc.id" class="stage-item-card">
                  <div class="item-card-top">
                    <div class="item-card-title-group">
                      <span class="item-card-title">{{ getCriterionById(rc.evaluation_criterion_id)?.name }}</span>
                      <span class="item-card-sub">
                        {{ getCriterionById(rc.evaluation_criterion_id)?.code }} ·
                        {{
                          getCriterionById(rc.evaluation_criterion_id)
                            ? getScoringMethodLabel(getCriterionById(rc.evaluation_criterion_id)!.scoring_method_lookup_value_id)
                            : '—'
                        }}
                      </span>
                    </div>
                    <span class="item-card-weight">{{ rc.weight_percent }}%</span>
                  </div>
                  <div class="item-card-meta-row item-card-meta-row--split">
                    <span class="item-card-meta">
                      Max {{ rc.maximum_score }} pts<template v-if="rc.minimum_pass_score !== null"> · Pass ≥ {{ rc.minimum_pass_score }}</template>
                    </span>
                    <BaseBadge v-if="rc.is_knockout" color="error" size="sm">
                      Knockout
                    </BaseBadge>
                  </div>
                </div>
              </div>
            </div>

            <!-- Stage 1 Sub-Tab B: Required Documents (Clean 2-Col Card Grid) -->
            <div v-else-if="stage1SubTab === 'docs'" class="stage-cards-pad">
              <div v-if="requiredDocs.length === 0" class="empty-block">
                No mandatory compliance documents configured for this RFQ.
              </div>
              <div v-else class="stage-card-grid">
                <div v-for="doc in requiredDocs" :key="doc.id" class="stage-item-card">
                  <div class="item-card-top">
                    <div class="item-card-title-group">
                      <span class="item-card-title">{{ getRequiredDocTypeLabel(doc.document_type_lookup_value_id) }}</span>
                      <span class="item-card-sub">{{ stripHtml(doc.description) || 'Standard verification copy' }}</span>
                    </div>
                  </div>
                  <div class="item-card-meta-row">
                    <BaseBadge v-if="doc.is_knockout" color="error" size="sm">Knockout</BaseBadge>
                    <BaseBadge v-else-if="doc.is_mandatory" color="indigo" size="sm">Mandatory</BaseBadge>
                    <span v-else class="item-card-meta">Optional</span>
                    <span v-if="doc.envelope_type_lookup_value_id" class="item-card-meta">
                      · {{ getBidEnvelopeLabel(doc.envelope_type_lookup_value_id) }}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Stage 1 Sub-Tab C: Suppliers (Unbounded Max Cap → Clean Table + BaseAvatar) -->
            <div v-else-if="stage1SubTab === 'suppliers'" class="stage-table-wrap stage-table-wrap--below-tabs">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th>Supplier</th>
                    <th>Invitation Method</th>
                    <th>Qualification</th>
                    <th>Invited</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="suppliers.length === 0">
                    <td colspan="5" class="empty-cell">No suppliers invited yet.</td>
                  </tr>
                  <tr
                    v-for="s in suppliers"
                    :key="s.id"
                    class="erp-row erp-row--clickable"
                    @click="openSupplierDrawer(s.id)"
                  >
                    <td>
                      <div class="supplier-avatar-head">
                        <BaseAvatar
                          :src="getSourcingSupplierLogo(s.supplier_id)"
                          :name="getSourcingSupplierLabel(s.supplier_id)"
                          size="sm"
                        />
                        <div class="cell-stack">
                          <span class="cell-primary">{{ getSourcingSupplierLabel(s.supplier_id) }}</span>
                          <span class="cell-sub">{{ getSourcingSupplierEmail(s.supplier_id) || s.contact_party_id || 'Primary Contact' }}</span>
                        </div>
                      </div>
                    </td>
                    <td><span class="cell-muted">{{ getInvitationMethodLabel(s.invitation_method_lookup_value_id) }}</span></td>
                    <td><span class="cell-muted">{{ s.supplier_qualification_id || 'Verified Active' }}</span></td>
                    <td><span class="cell-muted">{{ s.invited_at ? formatDisplayDate(s.invited_at) : 'Pending Issue' }}</span></td>
                    <td>
                      <BaseBadge :color="getRfqSupplierStatusColor(s.rfq_supplier_status_lookup_value_id)" size="sm">
                        {{ getRfqSupplierStatusLabel(s.rfq_supplier_status_lookup_value_id) }}
                      </BaseBadge>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Stage 1 Sub-Tab D: Publications (Read-Only Setup Preview — actions live in Stage 2 Bidding) -->
            <div v-else-if="stage1SubTab === 'publications'" class="stage-cards-pad">
              <div v-if="publications.length === 0" class="empty-block">
                No public advertisements configured.
              </div>
              <div v-else class="stage-card-grid">
                <div v-for="p in publications" :key="p.id" class="stage-item-card">
                  <div class="item-card-top">
                    <div class="item-card-title-group">
                      <span class="item-card-title">{{ getPublicationChannelLabel(p.channel_lookup_value_id) }}</span>
                      <span class="item-card-sub">{{ p.publication_reference || 'No publication reference' }}</span>
                    </div>
                  </div>
                  <p v-if="p.announcement_text" class="pub-card-excerpt">{{ stripHtml(p.announcement_text) }}</p>
                  <div class="item-card-meta-row item-card-meta-row--split">
                    <span class="item-card-meta">
                      <template v-if="p.published_at">Published {{ formatDisplayDate(p.published_at.slice(0, 10)) }}</template>
                      <template v-else-if="p.scheduled_at">Scheduled {{ formatDisplayDate(p.scheduled_at.slice(0, 10)) }}</template>
                      <template v-else>Draft notice</template>
                      <template v-if="p.advertisement_cost !== null"> · Ad Cost <MoneyValue :value="formatMoney(p.advertisement_cost, rfq.currency_id)" /></template>
                    </span>
                    <BaseBadge :color="p.withdrawn_at ? 'error' : p.published_at ? 'success' : 'warning'" size="sm">
                      {{ p.withdrawn_at ? 'Withdrawn' : p.published_at ? 'Published' : 'Scheduled' }}
                    </BaseBadge>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- ─── STAGE 2: BIDDING (Figma 11550:83481) ────────── -->
          <div v-else-if="inspectedStage === 'bidding'" class="stage-body">
            <div class="stage-action-bar">
              <div class="stage-heading">
                <div class="stage-title-row">
                  <h3 class="card-title">Bidding Stage</h3>
                  <BaseBadge :color="biddingCountdown.color" size="sm">
                    {{ biddingCountdown.label }}
                  </BaseBadge>
                </div>
                <p class="card-subtitle">
                  Track supplier participation, answer incoming portal clarifications, issue addenda, and log physical envelopes.
                </p>
                <p class="card-subtitle">
                  Closes On {{ formatDisplayDate(rfq.closing_at) }}
                  <template v-if="rfq.clarification_deadline_at">
                    · Q&amp;A Cutoff {{ formatDisplayDate(rfq.clarification_deadline_at) }}
                  </template>
                </p>
              </div>
            </div>

            <!-- Secondary Underline Tabs inside Stage 2 -->
            <div class="stage-secondary-tabs">
              <UnderlineTabs
                v-model="stage2SubTab"
                :tabs="stage2SubTabs"
                size="sm"
                color="brand"
                :show-bottom-border="false"
              />
            </div>

            <!-- Stage 2 Sub-Tab A: Suppliers Table (Unbounded Max Cap — Clickable Rows open Participation & Compliance Drawer) -->
            <div v-if="stage2SubTab === 'suppliers'" class="stage-sub-stack">
              <div class="stage-table-wrap stage-table-wrap--below-tabs">
                <table class="erp-table">
                  <thead>
                    <tr>
                      <th>Supplier</th>
                      <th>Method</th>
                      <th>Responded</th>
                      <th v-if="requiredDocs.length > 0">Documents</th>
                      <th>Fee Ref</th>
                      <th>Status</th>
                      <th class="th-actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-if="suppliers.length === 0">
                      <td :colspan="requiredDocs.length > 0 ? 7 : 6" class="empty-cell">No suppliers invited to this sourcing event yet.</td>
                    </tr>
                    <tr
                      v-for="s in suppliers"
                      :key="s.id"
                      class="erp-row erp-row--clickable"
                      @click="openSupplierDrawer(s.id)"
                    >
                      <td>
                        <div class="supplier-avatar-head">
                          <BaseAvatar
                            :src="getSourcingSupplierLogo(s.supplier_id)"
                            :name="getSourcingSupplierLabel(s.supplier_id)"
                            size="sm"
                          />
                          <div class="cell-stack">
                            <span class="cell-primary">{{ getSourcingSupplierLabel(s.supplier_id) }}</span>
                            <span class="cell-sub">
                              {{ getSourcingSupplierEmail(s.supplier_id) || s.contact_party_id || 'Primary Contact' }}
                              <template v-if="s.decline_reason"> · Declined: {{ s.decline_reason }}</template>
                            </span>
                          </div>
                        </div>
                      </td>
                      <td><span class="cell-muted">{{ getInvitationMethodLabel(s.invitation_method_lookup_value_id) }}</span></td>
                      <td><span class="cell-muted">{{ s.responded_at ? formatDisplayDate(s.responded_at) : 'Pending' }}</span></td>
                      <td v-if="requiredDocs.length > 0">
                        <span
                          class="doc-summary-inline"
                          :class="`doc-summary-inline--${getSupplierComplianceSummary(s.id).tableTone}`"
                        >
                          {{ getSupplierComplianceSummary(s.id).tableLabel }}
                        </span>
                      </td>
                      <td><span class="cell-muted">{{ s.document_fee_reference || '—' }}</span></td>
                      <td>
                        <BaseBadge :color="getRfqSupplierStatusColor(s.rfq_supplier_status_lookup_value_id)" size="sm">
                          {{ getRfqSupplierStatusLabel(s.rfq_supplier_status_lookup_value_id) }}
                        </BaseBadge>
                      </td>
                      <td class="td-actions" @click.stop>
                        <BaseDropdownMenu :items="getSupplierActions(s)" minWidth="205px">
                          <template #trigger="{ toggle }">
                            <button type="button" class="btn-action-dots" title="Supplier Actions" @click.stop="toggle">
                              <MoreVertical :size="18" />
                            </button>
                          </template>
                        </BaseDropdownMenu>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Stage 2 Sub-Tab B: Clarifications (2-Column Chat Interface aligned 1:1 with RfqClarification) -->
            <div v-else-if="stage2SubTab === 'clarifications'" class="clar-chat-shell">
              <!-- Left Column: Supplier Conversations + All Bidders Addenda Channel -->
              <aside class="clar-chat-sidebar">
                <button
                  type="button"
                  class="clar-thread-item"
                  :class="{ 'is-active': activeChatThreadId === 'all_bidders' }"
                  @click="activeChatThreadId = 'all_bidders'"
                >
                  <span class="clar-broadcast-avatar">
                    <Megaphone :size="15" />
                  </span>
                  <div class="clar-thread-meta">
                    <div class="clar-thread-top">
                      <span class="clar-thread-name">All Bidders · Addenda</span>
                      <span v-if="clarificationThreads.addendaCount > 0" class="clar-thread-count">
                        {{ clarificationThreads.addendaCount }}
                      </span>
                    </div>
                    <span class="clar-thread-preview">
                      {{ clarificationThreads.latestAddendum?.answer || 'Broadcast official tender addenda' }}
                    </span>
                  </div>
                </button>

                <div class="clar-sidebar-label">Participating Suppliers</div>

                <button
                  v-for="t in clarificationThreads.suppliers"
                  :key="t.id"
                  type="button"
                  class="clar-thread-item"
                  :class="{ 'is-active': activeChatThreadId === t.id }"
                  @click="activeChatThreadId = t.id"
                >
                  <BaseAvatar :src="t.logo" :name="t.name" size="sm" />
                  <div class="clar-thread-meta">
                    <div class="clar-thread-top">
                      <span class="clar-thread-name">{{ t.name }}</span>
                      <BaseBadge
                        v-if="t.unansweredCount > 0"
                        :type="activeChatThreadId === t.id ? 'solid' : 'pill-color'"
                        color="warning"
                        size="sm"
                      >
                        {{ t.unansweredCount }}
                      </BaseBadge>
                      <span v-else-if="t.messageCount > 0" class="clar-thread-count">
                        {{ t.messageCount }}
                      </span>
                    </div>
                    <span class="clar-thread-preview">{{ t.preview }}</span>
                  </div>
                </button>
              </aside>

              <!-- Right Column: Active Thread Messages + Bottom Reply Composer -->
              <section class="clar-chat-main">
                <!-- Thread Header (Badge cleanly beside entity name — ZERO buttons next to badge) -->
                <div class="clar-chat-header">
                  <template v-if="activeChatThreadId === 'all_bidders'">
                    <span class="clar-broadcast-avatar">
                      <Megaphone :size="15" />
                    </span>
                    <div class="clar-chat-header-info">
                      <div class="clar-chat-header-title-row">
                        <span class="clar-chat-header-name">All Bidders · Formal Addenda</span>
                        <BaseBadge color="purple" size="sm">Broadcast Channel</BaseBadge>
                      </div>
                      <span class="clar-chat-header-sub">
                        Messages sent here are published as formal addenda to all {{ suppliers.length }} invited suppliers
                      </span>
                    </div>
                  </template>
                  <template v-else-if="activeChatSupplier">
                    <BaseAvatar :src="activeChatSupplier.logo" :name="activeChatSupplier.name" size="sm" />
                    <div class="clar-chat-header-info">
                      <div class="clar-chat-header-title-row">
                        <span class="clar-chat-header-name">{{ activeChatSupplier.name }}</span>
                      </div>
                      <span class="clar-chat-header-sub">{{ activeChatSupplier.email }}</span>
                    </div>
                  </template>
                </div>

                <!-- Scrollable Chat Stream -->
                <div class="clar-chat-messages">
                  <div v-if="activeThreadMessages.length === 0" class="clar-chat-empty">
                    <MessageSquare :size="20" class="clar-empty-icon" />
                    <p class="clar-empty-title">
                      {{ activeChatThreadId === 'all_bidders' ? 'No formal addenda broadcast yet' : 'No questions from this supplier yet' }}
                    </p>
                    <p class="clar-empty-sub">
                      {{
                        activeChatThreadId === 'all_bidders'
                          ? 'Use the message box below to issue an official addendum to all participating bidders.'
                          : 'Incoming portal questions appear here, or send a direct clarification note below.'
                      }}
                    </p>
                  </div>

                  <template v-for="c in activeThreadMessages" :key="c.id">
                    <!-- Incoming Supplier Question Bubble (Left-Aligned) -->
                    <div v-if="c.question" class="clar-msg-row clar-msg-row--incoming">
                      <div
                        class="clar-bubble clar-bubble--incoming"
                        :class="{ 'is-targeted': replyTargetId === c.id }"
                      >
                        <div class="clar-bubble-head">
                          <div class="clar-bubble-head-left">
                            <span class="clar-bubble-sender">{{ getSupplierForRfqSupplier(c.rfq_supplier_id ?? 0) }}</span>
                          </div>
                          <span class="clar-bubble-time">
                            #{{ c.sequence_number }} · {{ formatDisplayDate(c.asked_at) }}
                            <template v-if="c.rfq_line_id"> · {{ getLineReferenceLabel(c.rfq_line_id) }}</template>
                          </span>
                        </div>
                        <p class="clar-bubble-body">{{ c.question }}</p>
                        <div class="clar-bubble-footer">
                          <button
                            type="button"
                            class="clar-reply-link"
                            @click="selectReplyTarget(c)"
                          >
                            <CornerUpLeft :size="13" />
                            <span>{{ c.answer.trim() ? 'Edit Reply' : 'Reply to Question' }}</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <!-- Outgoing Buyer Reply / Addendum Bubble (Right-Aligned) -->
                    <div v-if="c.answer" class="clar-msg-row clar-msg-row--outgoing">
                      <div class="clar-bubble clar-bubble--outgoing" :class="{ 'is-addendum': c.is_addendum }">
                        <div class="clar-bubble-head">
                          <div class="clar-bubble-head-left">
                            <span class="clar-bubble-sender">{{ c.answered_by || getBuyerLabel(rfq.buyer_employee_id) }}</span>
                            <BaseBadge v-if="c.is_addendum" color="purple" size="sm">
                              Addendum #{{ c.sequence_number }}
                            </BaseBadge>
                            <BaseBadge v-else-if="c.is_published" color="success" size="sm">
                              Published to All
                            </BaseBadge>
                            <BaseBadge v-else color="blue" size="sm">
                              Sent to Supplier Only
                            </BaseBadge>
                          </div>
                          <span class="clar-bubble-time">
                            {{ formatDisplayDate(c.published_at || c.answered_at || c.asked_at) }}
                          </span>
                        </div>
                        <p class="clar-bubble-body">{{ c.answer }}</p>
                        <div v-if="c.document_attachment_id" class="clar-attach-row">
                          <span class="clar-attach-chip">
                            <Paperclip :size="12" />
                            {{ c.document_attachment_id }}
                          </span>
                        </div>
                        <div v-if="!c.is_published" class="clar-bubble-footer">
                          <AppButton
                            variant="tertiary-color"
                            size="xs"
                            @click="publishClarification(c)"
                          >
                            <template #icon-left><Globe :size="13" /></template>
                            Share with All Bidders
                          </AppButton>
                        </div>
                      </div>
                    </div>
                  </template>
                </div>

                <!-- Bottom Chat Composer Box -->
                <div class="clar-composer">
                  <!-- Targeted Reply Context Pill -->
                  <div v-if="replyTargetClarification" class="clar-reply-banner">
                    <div class="clar-reply-banner-text">
                      <CornerUpLeft :size="13" class="clar-reply-banner-icon" />
                      <span class="clar-reply-banner-label">
                        Replying to Question #{{ replyTargetClarification.sequence_number }}:
                      </span>
                      <span class="clar-reply-banner-quote">{{ replyTargetClarification.question }}</span>
                    </div>
                    <AppButton
                      variant="tertiary-gray"
                      size="xs"
                      :icon-only="true"
                      title="Clear reply target"
                      @click="replyTargetId = null; chatMessageText = ''; chatMessageError = ''"
                    >
                      <X :size="14" />
                    </AppButton>
                  </div>

                  <!-- Optional Attachment Upload (QMT Dropzone sm) -->
                  <FormFileUpload
                    v-if="showChatAttachInput"
                    v-model:file-ref="chatAttachmentRef"
                    size="sm"
                    single
                    formats="PDF, DOC, DOCX, PNG, JPG up to 10 MB"
                  />

                  <FormTextarea
                    v-model="chatMessageText"
                    :rows="2"
                    :error="chatMessageError"
                    :placeholder="
                      activeChatThreadId === 'all_bidders'
                        ? 'Write a formal addendum to broadcast to all invited bidders...'
                        : replyTargetClarification
                          ? `Reply to ${activeChatSupplier?.name} for Question #${replyTargetClarification.sequence_number}...`
                          : `Write a message to ${activeChatSupplier?.name || 'supplier'}...`
                    "
                    @update:model-value="chatMessageError = ''"
                    @keydown.ctrl.enter.prevent="sendChatMessage"
                  />

                  <div class="clar-composer-bar">
                    <div class="clar-composer-left">
                      <AppButton
                        :variant="showChatAttachInput || Boolean(chatAttachmentRef) ? 'secondary-color' : 'secondary-gray'"
                        size="xs"
                        title="Attach document reference"
                        @click="showChatAttachInput = !showChatAttachInput"
                      >
                        <template #icon-left><Paperclip :size="14" /></template>
                        Attach
                      </AppButton>

                      <FormCheckbox
                        v-if="activeChatThreadId !== 'all_bidders'"
                        v-model="chatPublishToAll"
                        label="Also publish to all bidders"
                      />
                    </div>

                    <AppButton
                      variant="primary"
                      size="sm"
                      :disabled="!chatMessageText.trim()"
                      @click="sendChatMessage"
                    >
                      <template #icon-left><Send :size="14" /></template>
                      {{
                        activeChatThreadId === 'all_bidders'
                          ? 'Broadcast Addendum'
                          : chatPublishToAll
                            ? 'Send & Publish to All'
                            : 'Send to Supplier'
                      }}
                    </AppButton>
                  </div>
                </div>
              </section>
            </div>

            <!-- Stage 2 Sub-Tab C: Publications (Bounded Max Cap: UNIQUE rfq_id + channel → 2-Col Outline Cards) -->
            <div v-else-if="stage2SubTab === 'publications'" class="stage-cards-pad">
              <div v-if="publications.length === 0" class="empty-block">
                No public advertisements required for this invited RFQ.
              </div>
              <div v-else class="stage-card-grid">
                <div v-for="p in publications" :key="p.id" class="stage-item-card">
                  <div class="item-card-top">
                    <div class="item-card-title-group">
                      <span class="item-card-title">{{ getPublicationChannelLabel(p.channel_lookup_value_id) }}</span>
                      <span class="item-card-sub">{{ p.publication_reference || 'No publication reference' }}</span>
                    </div>
                    <BaseDropdownMenu :items="getPublicationActions(p)" minWidth="185px">
                      <template #trigger="{ toggle }">
                        <button type="button" class="btn-action-dots pub-card-menu-btn" title="Publication Actions" @click.stop="toggle">
                          <MoreVertical :size="18" />
                        </button>
                      </template>
                    </BaseDropdownMenu>
                  </div>
                  <p v-if="p.announcement_text" class="pub-card-excerpt">{{ stripHtml(p.announcement_text) }}</p>
                  <div class="item-card-meta-row item-card-meta-row--split">
                    <span class="item-card-meta">
                      <template v-if="p.published_at">Published {{ formatDisplayDate(p.published_at.slice(0, 10)) }}</template>
                      <template v-else-if="p.scheduled_at">Scheduled {{ formatDisplayDate(p.scheduled_at.slice(0, 10)) }}</template>
                      <template v-else>Draft notice</template>
                      <template v-if="p.advertisement_cost !== null"> · Ad Cost <MoneyValue :value="formatMoney(p.advertisement_cost, rfq.currency_id)" /></template>
                    </span>
                    <BaseBadge :color="p.withdrawn_at ? 'error' : p.published_at ? 'success' : 'warning'" size="sm">
                      {{ p.withdrawn_at ? 'Withdrawn' : p.published_at ? 'Published' : 'Scheduled' }}
                    </BaseBadge>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- ─── STAGE 3: BID OPENING (SEALED) OR OPENING CHECK (UNSEALED) ── -->
          <div v-else-if="inspectedStage === 'opening'" class="stage-body">
            <!-- Borderless Stage Header (Matches Stage 1 & Stage 2 Rhythm) -->
            <div class="stage-action-bar">
              <div class="stage-heading">
                <div class="stage-title-row">
                  <h3 class="card-title">
                    {{ tenderDetail?.is_sealed ? 'Bid Opening Stage' : 'Opening Stage' }}
                  </h3>
                  <BaseBadge :color="stage3HeaderBadge.color" size="sm">
                    {{ stage3HeaderBadge.label }}
                  </BaseBadge>
                </div>
                <p class="card-subtitle">
                  {{
                    tenderDetail?.is_sealed
                      ? tenderDetail.is_two_envelope
                        ? 'Open technical envelopes with committee quorum to unlock Technical Evaluation; financial envelopes stay sealed until Stage 4.'
                        : 'Open sealed envelopes with committee quorum to verify seals and reveal read-out prices before evaluation.'
                      : 'Confirm received supplier quotations meet minimum quotation rules before moving into evaluation.'
                  }}
                </p>
                <p class="card-subtitle">
                  <template v-if="tenderDetail?.is_sealed">
                    {{ tenderDetail.is_two_envelope ? 'Two-Envelope Sealed' : 'Single-Envelope Sealed' }}
                    · {{ mandatedOpeningLabel }}
                    <template v-if="tenderDetail.opening_location"> · {{ tenderDetail.opening_location }}</template>
                  </template>
                  <template v-else>
                    Closed On {{ formatDisplayDate((rfq.quotations_finalized_at || rfq.closing_at).slice(0, 10)) }}
                    · Min {{ rfq.minimum_quotations }} Quotations Required
                    <template v-if="knockoutFailures.length > 0"> · {{ knockoutFailures.length }} Knockout Failed</template>
                  </template>
                </p>
              </div>
            </div>

            <!-- SEALED TENDER VIEW: Tab-Scoped UnderlineTabs (Envelopes Table | Opening Sessions Cards) -->
            <template v-if="tenderDetail?.is_sealed">
              <div class="stage-secondary-tabs">
                <UnderlineTabs
                  v-model="stage3SubTab"
                  :tabs="stage3SubTabs"
                  size="sm"
                  color="brand"
                  :show-bottom-border="false"
                />
              </div>

              <!-- Stage 3 Sub-Tab A: Sealed Envelopes (Unbounded Max Cap → Clean Clickable Table) -->
              <div v-if="stage3SubTab === 'envelopes'" class="stage-table-wrap stage-table-wrap--below-tabs">
                <table class="erp-table">
                  <thead>
                    <tr>
                      <th>Supplier</th>
                      <th>Received</th>
                      <th>Seal Ref</th>
                      <th class="th-right">Read-Out</th>
                      <th>Status</th>
                      <th class="th-actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-if="submissions.length === 0">
                      <td colspan="6" class="empty-cell">No sealed bid envelopes logged yet.</td>
                    </tr>
                    <tr
                      v-for="b in sortedStage3Submissions"
                      :key="b.id"
                      class="erp-row erp-row--clickable"
                      @click="openEnvelopeDrawer(b.id)"
                    >
                      <td>
                        <div class="supplier-avatar-head">
                          <BaseAvatar
                            :src="getSupplierLogoForRfqSupplier(b.rfq_supplier_id)"
                            :name="getSupplierForRfqSupplier(b.rfq_supplier_id)"
                            size="sm"
                          />
                          <div class="cell-stack">
                            <span class="cell-primary">{{ getSupplierForRfqSupplier(b.rfq_supplier_id) }}</span>
                            <span class="cell-sub">
                              {{ b.submission_number }} · {{ getBidEnvelopeLabel(b.envelope_type_lookup_value_id) }}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span class="cell-muted">
                          {{ formatDisplayDate(b.received_at.slice(0, 10)) }}
                          <template v-if="b.received_at.slice(11, 16)"> · {{ b.received_at.slice(11, 16) }}</template>
                        </span>
                      </td>
                      <td><span class="cell-muted">{{ b.envelope_seal_reference || '—' }}</span></td>
                      <td class="td-right">
                        <span
                          v-if="
                            tenderDetail?.is_two_envelope &&
                            b.envelope_type_lookup_value_id === 'financial' &&
                            b.bid_submission_status_lookup_value_id === 'received' &&
                            !technicalEvalApproved
                          "
                          class="sealed-mask"
                        >
                          <Lock :size="13" /> Stage 4 · After Technical
                        </span>
                        <span v-else-if="b.bid_submission_status_lookup_value_id === 'received'" class="sealed-mask">
                          <Lock :size="13" /> Sealed
                        </span>
                        <span v-else-if="b.read_out_amount !== null" class="numeric-cell numeric-cell--brand">
                          <MoneyValue :value="formatMoney(b.read_out_amount, b.currency_id || rfq.currency_id)" />
                        </span>
                        <span v-else-if="b.envelope_type_lookup_value_id === 'technical'" class="cell-muted">
                          Technical only
                        </span>
                        <span v-else class="cell-muted">—</span>
                      </td>
                      <td>
                        <BaseBadge
                          v-if="
                            tenderDetail?.is_two_envelope &&
                            b.envelope_type_lookup_value_id === 'financial' &&
                            b.bid_submission_status_lookup_value_id === 'received' &&
                            !technicalEvalApproved
                          "
                          color="blue"
                          size="sm"
                        >
                          Held for Stage 4
                        </BaseBadge>
                        <BaseBadge v-else :color="getBidSubmissionStatusColor(b.bid_submission_status_lookup_value_id)" size="sm">
                          {{ getBidSubmissionStatusLabel(b.bid_submission_status_lookup_value_id) }}
                        </BaseBadge>
                      </td>
                      <td class="td-actions" @click.stop>
                        <BaseDropdownMenu :items="getBidSubmissionActions(b)" minWidth="205px">
                          <template #trigger="{ toggle }">
                            <button type="button" class="btn-action-dots" title="Envelope Actions" @click.stop="toggle">
                              <MoreVertical :size="18" />
                            </button>
                          </template>
                        </BaseDropdownMenu>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- Stage 3 Sub-Tab B: Opening Sessions (Bounded Max Cap: 1–3 sessions → 2-Column Outline Cards) -->
              <div v-else-if="stage3SubTab === 'sessions'" class="stage-cards-pad">
                <div v-if="openings.length === 0" class="empty-block">
                  No bid opening sessions recorded yet. Click "{{ tenderDetail?.is_two_envelope ? 'Open Technical Envelopes' : 'Open Sealed Envelopes' }}" above to start.
                </div>
                <div v-else class="stage-card-grid">
                  <div
                    v-for="op in openings"
                    :key="op.id"
                    class="stage-item-card stage-item-card--clickable"
                    @click="openOpeningDrawer(op.id)"
                  >
                    <div class="item-card-top">
                      <div class="item-card-title-group">
                        <div class="opening-card-title-line">
                          <span class="item-card-title">{{ op.opening_number }}</span>
                          <span class="opening-card-env">· {{ getBidEnvelopeLabel(op.envelope_type_lookup_value_id) }}</span>
                          <span v-if="op.correction_of_id" class="opening-card-corr">
                            · Correction of {{ getBidOpeningNumber(op.correction_of_id) }}
                          </span>
                        </div>
                        <span class="item-card-sub">
                          {{ formatDisplayDate(op.opened_at.slice(0, 10)) }} · {{ op.opening_location }}
                        </span>
                      </div>
                      <div @click.stop>
                        <BaseDropdownMenu :items="getOpeningActions(op)" minWidth="205px">
                          <template #trigger="{ toggle }">
                            <button type="button" class="btn-action-dots pub-card-menu-btn" title="Opening Session Actions" @click.stop="toggle">
                              <MoreVertical :size="18" />
                            </button>
                          </template>
                        </BaseDropdownMenu>
                      </div>
                    </div>

                    <p class="pub-card-excerpt">{{ op.minutes }}</p>

                    <div class="item-card-meta-row item-card-meta-row--split">
                      <span class="item-card-meta">
                        {{ getSourcingCommitteeLabel(op.committee_id) }} · {{ getOpeningLinkedEnvelopes(op).length }}
                        {{ op.finalised_at ? 'Opened' : 'Queued' }}
                      </span>
                      <BaseBadge :color="getBidOpeningStatusColor(op.bid_opening_status_lookup_value_id)" size="sm">
                        {{ getBidOpeningStatusLabel(op.bid_opening_status_lookup_value_id) }}
                      </BaseBadge>
                    </div>
                  </div>
                </div>
              </div>
            </template>

            <!-- UNSEALED RFQ VIEW: Clean Received Quotations Table (No Heavy Strip) -->
            <template v-else>
              <div class="stage-table-wrap stage-table-wrap--below-header">
                <table class="erp-table">
                  <thead>
                    <tr>
                      <th>Supplier</th>
                      <th>Quoted Date</th>
                      <th>Valid Until</th>
                      <th class="th-right">Grand Total</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-if="quotations.length === 0">
                      <td colspan="5" class="empty-cell">No supplier quotations recorded yet.</td>
                    </tr>
                    <tr
                      v-for="q in quotations"
                      :key="q.id"
                      class="erp-row erp-row--clickable"
                      @click="router.push(`/procurement/quotations/${q.id}`)"
                    >
                      <td>
                        <div class="supplier-avatar-head">
                          <BaseAvatar
                            :src="getSupplierLogoForRfqSupplier(q.rfq_supplier_id)"
                            :name="getSupplierForRfqSupplier(q.rfq_supplier_id)"
                            size="sm"
                          />
                          <div class="cell-stack">
                            <span class="cell-primary">{{ getSupplierForRfqSupplier(q.rfq_supplier_id) }}</span>
                            <span class="cell-sub">{{ q.quotation_number }}</span>
                          </div>
                        </div>
                      </td>
                      <td><span class="cell-muted">{{ formatDisplayDate(q.quoted_at) }}</span></td>
                      <td><span class="cell-muted">{{ formatDisplayDate(q.valid_until) }}</span></td>
                      <td class="td-right"><span class="numeric-cell numeric-cell--brand"><MoneyValue :value="formatMoney(q.grand_total, q.currency_id)" /></span></td>
                      <td>
                        <BaseBadge :color="getQuotationStatusColor(q.quotation_status_lookup_value_id)" size="sm">
                          {{ getQuotationStatusLabel(q.quotation_status_lookup_value_id) }}
                        </BaseBadge>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </template>
          </div>

          <!-- ─── STAGE 4: EVALUATION & SCORING (Matches Stage 3 Clean Rhythm) ── -->
          <div v-else-if="inspectedStage === 'evaluation'" class="stage-body">
            <!-- Borderless Stage Header (1 Top-Right Phase Badge + Clear Plain-English Guidance) -->
            <div class="stage-action-bar">
              <div class="stage-heading">
                <div class="stage-title-row">
                  <h3 class="card-title">Evaluation Stage</h3>
                  <BaseBadge :color="stage4HeaderBadge.color" size="sm">
                    {{ stage4HeaderBadge.label }}
                  </BaseBadge>
                </div>
                <p class="card-subtitle">
                  <template v-if="stage4Phase === 'technical_scoring'">
                    Click any bidder row to score technical criteria on one screen. Quoted prices stay sealed until Technical Evaluation passes.
                  </template>
                  <template v-else-if="stage4Phase === 'financial_opening'">
                    Technical Evaluation passed. Open qualified bidders' Financial Envelopes right here to unseal prices and compute final rankings.
                  </template>
                  <template v-else-if="stage4Phase === 'financial_scoring'">
                    Financial envelopes opened and lowest-price scores auto-calculated. Click any bidder to inspect scores, then finalise final rankings.
                  </template>
                  <template v-else-if="stage4Phase === 'ready_for_award'">
                    Final evaluation rankings are locked and approved. Click any bidder to review their scorecard or proceed to Award.
                  </template>
                  <template v-else>
                    Click any bidder row to score criteria with live weighted previews, then finalise rankings to unlock Award.
                  </template>
                </p>
                <p class="card-subtitle">
                  {{ tenderDetail?.is_two_envelope ? 'Two-Envelope (Technical → Financial)' : 'Combined Evaluation' }}
                  ·
                  {{
                    activeEvaluation
                      ? activeEvaluation.committee_id
                        ? getSourcingCommitteeLabel(activeEvaluation.committee_id)
                        : 'Buyer Direct'
                      : activeStageMandatedEval.label
                  }}
                  <button
                    v-if="activeDraftEvaluation"
                    type="button"
                    class="stage-inline-link"
                    @click="openChangeEvalCommitteeModal(activeDraftEvaluation)"
                  >
                    Change
                  </button>
                  <template v-if="activeEvaluation"> · {{ activeEvaluation.evaluation_number }}</template>
                </p>
              </div>
            </div>

            <!-- Tab-Scoped UnderlineTabs (Bidders & Scoring Table | Evaluation Reports Outline Cards) -->
            <div class="stage-secondary-tabs">
              <UnderlineTabs
                v-model="stage4SubTab"
                :tabs="stage4SubTabs"
                size="sm"
                color="brand"
                :show-bottom-border="false"
              />
            </div>

            <!-- Stage 4 Sub-Tab A: Bidders & Scoring (Unbounded Max Cap → Clean Clickable 6-Col Table) -->
            <div v-if="stage4SubTab === 'bidders'" class="stage-sub-stack">
              <div v-if="openedEnvelopesMissingQuotation.length > 0 && rfq" class="stage-missing-quote-wrap">
                <BaseAlert
                  type="subtle"
                  status="info"
                  :title="`${openedEnvelopesMissingQuotation.length} Opened Envelope${openedEnvelopesMissingQuotation.length === 1 ? '' : 's'} Pending Quotation Entry`"
                  :description="`Physical or walk-in envelope(s) from ${openedEnvelopesMissingQuotation.map((b) => getSupplierForRfqSupplier(b.rfq_supplier_id)).join(', ')} have been opened. Record their structured quotation line items so they can be scored alongside portal bids.`"
                >
                  <template #button>
                    <AppButton
                      variant="secondary-color"
                      size="sm"
                      @click="
                        router.push({
                          path: '/procurement/quotations/create',
                          query: {
                            rfqId: String(rfq.id),
                            supplierId: String(openedEnvelopesMissingQuotation[0].rfq_supplier_id),
                            bidSubmissionId: String(openedEnvelopesMissingQuotation[0].id)
                          }
                        })
                      "
                    >
                      <template #icon-left><Receipt :size="14" /></template>
                      Record Quotation
                    </AppButton>
                  </template>
                </BaseAlert>
              </div>
              <div class="stage-table-wrap stage-table-wrap--below-tabs">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th>Supplier</th>
                    <th>Scoring</th>
                    <th class="th-right">Price</th>
                    <th class="th-right">Score</th>
                    <th>Status</th>
                    <th class="th-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="rankedQuotations.length === 0">
                    <td colspan="6" class="empty-cell">No supplier quotations recorded for this RFQ yet.</td>
                  </tr>
                  <tr
                    v-for="(q, idx) in rankedQuotations"
                    :key="q.id"
                    class="erp-row erp-row--clickable"
                    :class="{ 'winner-row': isFinalEvaluationApproved && selectedWinnerQuotationId === q.id }"
                    @click="openScoreDrawer(q.id)"
                  >
                    <td>
                      <div class="supplier-avatar-head">
                        <BaseAvatar
                          :src="getSupplierLogoForRfqSupplier(q.rfq_supplier_id)"
                          :name="getSupplierForRfqSupplier(q.rfq_supplier_id)"
                          size="sm"
                        />
                        <div class="cell-stack">
                          <span class="cell-primary">{{ getSupplierForRfqSupplier(q.rfq_supplier_id) }}</span>
                          <span class="cell-sub">
                            {{ q.quotation_number }}
                            <template v-if="q.lead_time_days !== null"> · {{ q.lead_time_days }}d lead time</template>
                          </span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span
                        v-if="q.quotation_status_lookup_value_id === 'non_responsive'"
                        class="doc-summary-inline doc-summary-inline--error"
                      >
                        Disqualified
                      </span>
                      <span
                        v-else-if="isFinalEvaluationApproved"
                        class="cell-muted"
                      >
                        Locked
                      </span>
                      <span
                        v-else-if="stage4Phase === 'financial_opening'"
                        class="doc-summary-inline doc-summary-inline--success"
                      >
                        Tech Passed
                      </span>
                      <span
                        v-else-if="getBidderScoringSummary(q).manualRequired === 0"
                        class="doc-summary-inline doc-summary-inline--success"
                      >
                        Auto-Computed
                      </span>
                      <span
                        v-else
                        class="doc-summary-inline"
                        :class="
                          getBidderScoringSummary(q).isFullyScored
                            ? 'doc-summary-inline--success'
                            : 'doc-summary-inline--warning'
                        "
                      >
                        {{ getBidderScoringSummary(q).manualScored }}/{{ getBidderScoringSummary(q).manualRequired }} Scored
                      </span>
                    </td>
                    <td class="td-right">
                      <span v-if="!arePricesUnsealedInStage4" class="sealed-mask">
                        <Lock :size="13" /> Sealed
                      </span>
                      <span v-else class="numeric-cell">
                        <MoneyValue :value="formatMoney(q.evaluated_total ?? q.grand_total, 'ETB')" />
                      </span>
                    </td>
                    <td class="td-right">
                      <span
                        v-if="q.quotation_status_lookup_value_id === 'non_responsive'"
                        class="doc-summary-inline doc-summary-inline--error"
                      >
                        —
                      </span>
                      <span
                        v-else-if="getBidderScoringSummary(q).hasKnockoutFail"
                        class="doc-summary-inline doc-summary-inline--error"
                      >
                        Below Min
                      </span>
                      <span
                        v-else-if="getBidderScoringSummary(q).liveWeightedScore !== null"
                        class="numeric-cell numeric-cell--brand"
                      >
                        {{
                          (
                            isFinalEvaluationApproved && q.total_score !== null
                              ? q.total_score
                              : getBidderScoringSummary(q).liveWeightedScore!
                          ).toFixed(1)
                        }} / {{ getBidderScoringSummary(q).maxWeight }}
                      </span>
                      <span v-else class="cell-muted">Pending</span>
                    </td>
                    <td>
                      <BaseBadge :color="getEvaluationBidderBadge(q, idx).color" size="sm">
                        {{ getEvaluationBidderBadge(q, idx).label }}
                      </BaseBadge>
                    </td>
                    <td class="td-actions" @click.stop>
                      <BaseDropdownMenu :items="getEvaluationBidderActions(q)" minWidth="195px">
                        <template #trigger="{ toggle }">
                          <button type="button" class="btn-action-dots" title="Bidder Actions" @click.stop="toggle">
                            <MoreVertical :size="18" />
                          </button>
                        </template>
                      </BaseDropdownMenu>
                    </td>
                  </tr>
                </tbody>
              </table>
              </div>
            </div>

            <!-- Stage 4 Sub-Tab B: Evaluation Reports (Bounded 1–2 Stages → Clean 2-Column Outline Cards) -->
            <div v-else-if="stage4SubTab === 'reports'" class="stage-cards-pad">
              <div v-if="evaluations.length === 0" class="empty-block">
                <span>No evaluation stages created yet.</span>
                <AppButton variant="secondary-color" size="sm" @click="openEvalModal">
                  <template #icon-left><Plus :size="14" /></template>
                  Create Evaluation Stage
                </AppButton>
              </div>
              <div v-else class="stage-card-grid">
                <div
                  v-for="ev in evaluations"
                  :key="ev.id"
                  class="stage-item-card stage-item-card--clickable"
                  @click="selectedEvalId = ev.id; stage4SubTab = 'bidders'"
                >
                  <div class="item-card-top">
                    <div class="item-card-title-group">
                      <div class="opening-card-title-line">
                        <span class="item-card-title">{{ ev.evaluation_number }}</span>
                        <span class="opening-card-env">· {{ getEvaluationStageLabel(ev.stage_lookup_value_id) }}</span>
                      </div>
                      <span class="item-card-sub">
                        {{ formatDisplayDate(ev.evaluated_at) }} · {{ ev.evaluated_by }}
                        <template v-if="ev.finalised_at"> · Locked {{ formatDateTimeDisplay(ev.finalised_at) }}</template>
                      </span>
                    </div>
                    <div @click.stop>
                      <BaseDropdownMenu :items="getEvalReportActions(ev)" minWidth="195px">
                        <template #trigger="{ toggle }">
                          <button type="button" class="btn-action-dots pub-card-menu-btn" title="Evaluation Report Actions" @click.stop="toggle">
                            <MoreVertical :size="18" />
                          </button>
                        </template>
                      </BaseDropdownMenu>
                    </div>
                  </div>

                  <p class="pub-card-excerpt">{{ ev.methodology_note }}</p>

                  <div class="item-card-meta-row item-card-meta-row--split">
                    <span class="item-card-meta">
                      {{ getSourcingCommitteeLabel(ev.committee_id) }} · {{ getEvaluationScores(ev.id).length }} score(s)
                    </span>
                    <BaseBadge :color="getEvaluationStatusColor(ev.evaluation_status_lookup_value_id)" size="sm">
                      {{ getEvaluationStatusLabel(ev.evaluation_status_lookup_value_id) }}
                    </BaseBadge>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- ─── STAGE 5: AWARD & OUTCOME (awarded | cancelled | failed) ──── -->
          <div v-else-if="inspectedStage === 'award'" class="stage-body">
            <div class="stage-action-bar">
              <div class="stage-heading">
                <div class="stage-title-row">
                  <h3 class="card-title">Award Stage</h3>
                </div>
                <p class="card-subtitle">
                  Create the Award Recommendation directly in this stage for the selected winning supplier and notify all participating bidders.
                </p>
              </div>
            </div>

            <!-- Linked Award Recommendation Summary Cards -->
            <div v-if="linkedAwards.length > 0" class="award-summary-list">
              <div v-for="aw in linkedAwards" :key="aw.id" class="award-summary-card">
                <div class="award-card-top">
                  <div class="award-card-id">
                    <span class="opening-code">{{ aw.recommendation_number }}</span>
                    <BaseBadge :color="getAwardBasisColor(aw.award_basis_lookup_value_id)" size="sm">
                      {{ getAwardBasisLabel(aw.award_basis_lookup_value_id) }}
                    </BaseBadge>
                    <BaseBadge :color="getAwardStatusColor(aw.award_status_lookup_value_id)" size="sm">
                      {{ getAwardStatusLabel(aw.award_status_lookup_value_id) }}
                    </BaseBadge>
                  </div>
                  <AppButton
                    variant="secondary-gray"
                    size="sm"
                    @click="router.push(`/procurement/awards/${aw.id}`)"
                  >
                    Inspect Award Memo
                    <template #icon-right><ExternalLink :size="14" /></template>
                  </AppButton>
                </div>

                <div class="award-meta-grid">
                  <div class="detail-field">
                    <span class="detail-label">Recommended Winner(s)</span>
                    <span class="detail-value">{{ getAwardSupplierSummary(aw.id) }}</span>
                  </div>
                  <div class="detail-field">
                    <span class="detail-label">Awarded Lines</span>
                    <span class="detail-value">{{ getAwardLines(aw.id).length }} line(s)</span>
                  </div>
                  <div class="detail-field">
                    <span class="detail-label">Recommended On</span>
                    <span class="detail-value">{{ formatDisplayDate(aw.recommended_at) }}</span>
                  </div>
                </div>
                <p v-if="aw.justification" class="award-justification">{{ aw.justification }}</p>
              </div>
            </div>
            <div v-else class="stage-empty-card">
              <div class="stage-empty-icon">
                <Award :size="20" />
              </div>
              <div class="stage-empty-copy">
                <span class="stage-empty-title">No award recommendation created yet</span>
                <p class="stage-empty-desc">
                  {{
                    isFinalEvaluationApproved
                      ? 'Final evaluation is approved. Click Create Award Recommendation above to select the winning supplier and record your justification.'
                      : 'Complete and finalise evaluation rankings in Stage 4 to unlock award recommendation creation.'
                  }}
                </p>
              </div>
            </div>

            <!-- Bidder Outcome Notification Tracker -->
            <div class="stage-inner-divider-section">
              <div class="stage-inner-subhead">
                <h4 class="subhead-title">Bidder Outcome Notification Tracker ({{ suppliers.length }})</h4>
                <p class="subhead-desc">Tracks formal award and regret letter dispatch for every participating bidder.</p>
              </div>
              <div class="stage-table-wrap">
                <table class="erp-table">
                  <thead>
                    <tr>
                      <th>Participating Supplier</th>
                      <th>Final Status</th>
                      <th>Responded On</th>
                      <th>Outcome Notified</th>
                      <th class="th-actions">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="s in suppliers"
                      :key="s.id"
                      class="erp-row erp-row--clickable"
                      @click="openSupplierDrawer(s.id)"
                    >
                      <td>
                        <div class="supplier-avatar-head">
                          <BaseAvatar
                            :src="getSourcingSupplierLogo(s.supplier_id)"
                            :name="getSourcingSupplierLabel(s.supplier_id)"
                            size="sm"
                          />
                          <div class="cell-stack">
                            <span class="cell-primary">{{ getSourcingSupplierLabel(s.supplier_id) }}</span>
                            <span class="cell-sub">{{ getSourcingSupplierEmail(s.supplier_id) || s.contact_party_id || 'Primary Contact' }}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <BaseBadge :color="getRfqSupplierStatusColor(s.rfq_supplier_status_lookup_value_id)" size="sm">
                          {{ getRfqSupplierStatusLabel(s.rfq_supplier_status_lookup_value_id) }}
                        </BaseBadge>
                      </td>
                      <td><span class="cell-muted">{{ s.responded_at ? formatDisplayDate(s.responded_at) : '—' }}</span></td>
                      <td>
                        <BaseBadge :color="s.outcome_notified_at ? 'success' : 'warning'" size="sm">
                          {{ s.outcome_notified_at ? formatDisplayDate(s.outcome_notified_at) : 'Pending Notice' }}
                        </BaseBadge>
                      </td>
                      <td class="td-actions" @click.stop>
                        <BaseDropdownMenu :items="getSupplierActions(s)" minWidth="195px">
                          <template #trigger="{ toggle }">
                            <button type="button" class="btn-action-dots" title="Bidder Actions" @click.stop="toggle">
                              <MoreVertical :size="18" />
                            </button>
                          </template>
                        </BaseDropdownMenu>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <!-- CARD 4 (Step 2 Bidding): Separate Collapsible Compliance Documents Matrix (Authoritative QMT BaseCollapsible) -->
        <BaseCollapsible
          v-if="inspectedStage === 'bidding' && requiredDocs.length > 0"
          v-model="isComplianceMatrixOpen"
          :title="`Supplier Compliance Documents (${requiredDocs.length} Required${knockoutDocCount > 0 ? ` · ${knockoutDocCount} Knockout` : ''})`"
          surface="card"
          chevron-position="inline"
          :flush="true"
        >
          <div class="compliance-accordion-body">
            <div v-if="knockoutFailures.length > 0" class="inner-alert-pad">
              <BaseAlert
                type="subtle"
                status="error"
                title="Knockout Document Non-Compliance Detected"
                :description="`${knockoutFailures.length} supplier document submission(s) failed a knockout compliance requirement.`"
              />
            </div>

            <div class="stage-table-wrap">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th>Supplier</th>
                    <th v-for="doc in requiredDocs" :key="doc.id">
                      <div class="matrix-doc-th">
                        <span>{{ getRequiredDocTypeLabel(doc.document_type_lookup_value_id) }}</span>
                        <span v-if="doc.is_knockout" class="matrix-th-knockout">Knockout</span>
                        <span v-else-if="doc.is_mandatory" class="matrix-th-sub">Mandatory</span>
                        <span v-else class="matrix-th-sub">Optional</span>
                      </div>
                    </th>
                    <th>Knockout Gate</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="suppliers.length === 0">
                    <td :colspan="requiredDocs.length + 2" class="empty-cell">No suppliers invited to review yet.</td>
                  </tr>
                  <tr
                    v-for="s in suppliers"
                    :key="s.id"
                    class="erp-row erp-row--clickable"
                    @click="openSupplierDrawer(s.id)"
                  >
                    <td>
                      <div class="supplier-avatar-head">
                        <BaseAvatar
                          :src="getSourcingSupplierLogo(s.supplier_id)"
                          :name="getSourcingSupplierLabel(s.supplier_id)"
                          size="sm"
                        />
                        <div class="cell-stack">
                          <span class="cell-primary">{{ getSourcingSupplierLabel(s.supplier_id) }}</span>
                          <span class="cell-sub">
                            {{ getRfqSupplierStatusLabel(s.rfq_supplier_status_lookup_value_id) }}
                            <template v-if="s.responded_at"> · {{ formatDisplayDate(s.responded_at) }}</template>
                            <template v-else-if="s.declined_at"> · {{ formatDisplayDate(s.declined_at) }}</template>
                            <template v-else-if="s.acknowledged_at"> · Accepted {{ formatDisplayDate(s.acknowledged_at) }}</template>
                            <template v-else> · Not yet accepted</template>
                          </span>
                        </div>
                      </div>
                    </td>

                    <td v-for="doc in requiredDocs" :key="doc.id">
                      <div class="doc-check-cell">
                        <template
                          v-if="
                            getSupplierDocRecord(s.id, doc.id)?.submitted_at ||
                            getSupplierDocRecord(s.id, doc.id)?.review_result_lookup_value_id === 'waived'
                          "
                        >
                          <BaseBadge
                            :color="getDocReviewColor(getSupplierDocRecord(s.id, doc.id)!.review_result_lookup_value_id)"
                            size="sm"
                          >
                            {{ getComplianceBadgeLabel(getSupplierDocRecord(s.id, doc.id)!.review_result_lookup_value_id) }}
                          </BaseBadge>
                          <span
                            v-if="getSupplierDocRecord(s.id, doc.id)?.document_attachment_id"
                            class="doc-attach-ref"
                            :title="getSupplierDocRecord(s.id, doc.id)?.remark || undefined"
                          >
                            <Paperclip :size="11" />
                            {{ getSupplierDocRecord(s.id, doc.id)?.document_attachment_id }}
                          </span>
                        </template>
                        <span
                          v-else
                          class="doc-not-uploaded"
                          :class="{ 'doc-not-uploaded--missing': doc.is_knockout && Boolean(s.responded_at) }"
                        >
                          {{ doc.is_knockout && s.responded_at ? 'Missing knockout' : 'Not uploaded' }}
                        </span>
                      </div>
                    </td>

                    <td>
                      <span
                        class="doc-summary-inline"
                        :class="`doc-summary-inline--${getSupplierComplianceSummary(s.id).gateTone}`"
                      >
                        {{ getSupplierComplianceSummary(s.id).gateLabel }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </BaseCollapsible>
      </div>

      <!-- ═════════════════════════════════════════════════════════════════════
           TAB 2: RFQ DETAILS (CLEAN STATIC REFERENCE DOSSIER + ACTIVITY LOG)
           ═════════════════════════════════════════════════════════════════════ -->
      <div v-else class="details-tab-stack">
        <!-- Card 1: Full RFQ & Tender Details -->
        <div class="detail-card blueprint-card">
          <div class="overview-top-row">
            <div class="card-heading">
              <h3 class="card-title">RFQ &amp; Tender Details</h3>
              <p class="card-subtitle">
                Event schedule, opening &amp; bond controls, delivery terms, and governance traceability.
              </p>
            </div>
          </div>

          <div class="detail-grid-3">
            <div class="detail-field">
              <span class="detail-label">Procurement Category</span>
              <span class="detail-value">{{ getCategoryLabel(rfq.procurement_category_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Assigned Buyer</span>
              <span class="detail-value">{{ getBuyerLabel(rfq.buyer_employee_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Internal Estimated Value</span>
              <span class="detail-value meta-value-accent"><MoneyValue :value="formatMoney(rfq.estimated_value, rfq.currency_id)" /></span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Publish / Issue Date</span>
              <span class="detail-value">
                {{ rfq.issued_at ? formatDisplayDate(rfq.issued_at) : rfq.publish_at ? formatDisplayDate(rfq.publish_at) : 'Unscheduled' }}
              </span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Closing Deadline</span>
              <span class="detail-value">{{ formatDisplayDate(rfq.closing_at) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Clarification Deadline</span>
              <span class="detail-value">
                {{ rfq.clarification_deadline_at ? formatDisplayDate(rfq.clarification_deadline_at) : '—' }}
              </span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Minimum Quotations</span>
              <span class="detail-value">{{ rfq.minimum_quotations }} responsive offer(s)</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Quote Validity Window</span>
              <span class="detail-value">{{ rfq.validity_days }} days</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Delivery Location</span>
              <span class="detail-value">{{ getLocationLabel(rfq.delivery_location_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Payment Term</span>
              <span class="detail-value">{{ getPaymentTermLabel(rfq.payment_term_id) }}</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Participation Rules</span>
              <span class="detail-value">
                {{ rfq.is_public ? 'Public Tender' : 'Invited Only' }}
                · {{ rfq.allows_partial_bid ? 'Partial Bids Allowed' : 'Full Lot Only' }}
                · {{ rfq.allows_alternative_offer ? 'Alternatives Allowed' : 'No Alternatives' }}
              </span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Source Consolidation</span>
              <button
                v-if="linkedConsolidation"
                type="button"
                class="detail-link-btn"
                @click="router.push(`/procurement/demand-consolidation/${linkedConsolidation.id}`)"
              >
                {{ linkedConsolidation.code }} — {{ linkedConsolidation.name }}
              </button>
              <span v-else class="detail-value">Direct Sourcing</span>
            </div>
            <div class="detail-field">
              <span class="detail-label">Contact Information</span>
              <span class="detail-value">{{ rfq.contact_information || '—' }}</span>
            </div>
            <template v-if="tenderDetail">
              <div class="detail-field">
                <span class="detail-label">Bid Opening Schedule</span>
                <span class="detail-value">{{ formatDateTimeDisplay(tenderDetail.opening_at) }} · {{ tenderDetail.opening_location }}</span>
              </div>
              <div class="detail-field">
                <span class="detail-label">Bid &amp; Performance Bonds</span>
                <span class="detail-value">
                  <template v-if="tenderDetail.bid_bond_required">
                    Bid Bond {{ tenderDetail.bid_bond_percent ?? 0 }}%
                    (<MoneyValue :value="tenderDetail.bid_bond_amount ? formatMoney(tenderDetail.bid_bond_amount, rfq.currency_id) : '—'" />,
                    {{ tenderDetail.bid_bond_validity_days ?? 0 }}d)
                  </template>
                  <template v-else>No Bid Bond</template>
                  <template v-if="tenderDetail.performance_bond_percent">
                    · Perf. {{ tenderDetail.performance_bond_percent }}%
                  </template>
                </span>
              </div>
              <div class="detail-field">
                <span class="detail-label">Tender Document Fee</span>
                <span class="detail-value">
                  <MoneyValue :value="tenderDetail.document_fee ? formatMoney(tenderDetail.document_fee, rfq.currency_id) : 'Free of Charge'" />
                </span>
              </div>
            </template>
            <div v-if="reissuedFromRfq" class="detail-field">
              <span class="detail-label">Re-Issued From</span>
              <button
                type="button"
                class="detail-link-btn"
                @click="router.push(`/procurement/rfqs/${reissuedFromRfq.id}`)"
              >
                {{ reissuedFromRfq.rfq_number }}
              </button>
            </div>
          </div>
        </div>

        <!-- Card 2: RFQ Lines (RfqLine) -->
        <div class="detail-card table-card">
          <div class="table-card-header">
            <div class="card-heading">
              <h3 class="card-title">RFQ Lines</h3>
              <p class="card-subtitle">Line-level items, technical specifications, internal estimates, and partial-quantity eligibility.</p>
            </div>
            <BaseBadge color="blue" size="sm">{{ lines.length }} Line{{ lines.length === 1 ? '' : 's' }}</BaseBadge>
          </div>
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-seq">No.</th>
                <th>Item</th>
                <th>Category</th>
                <th>Required Date</th>
                <th class="th-right">Quantity</th>
                <th class="th-right">Est. Unit Price</th>
                <th class="th-right">Est. Amount</th>
                <th>Partial Qty</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="lines.length === 0">
                <td colspan="9" class="empty-cell">No RFQ lines recorded.</td>
              </tr>
              <tr v-for="l in lines" :key="l.id" class="erp-row">
                <td class="td-seq">{{ l.line_number }}</td>
                <td>
                  <div class="cell-stack">
                    <span class="cell-primary">{{ stripHtml(l.description) }}</span>
                    <span class="cell-sub">{{ stripHtml(l.specification) || getPlanLineLabel(l.procurement_plan_version_line_id) }}</span>
                  </div>
                </td>
                <td><span class="cell-muted">{{ l.procurement_category_id ? getCategoryLabel(l.procurement_category_id) : '—' }}</span></td>
                <td><span class="cell-muted">{{ l.required_date ? formatDisplayDate(l.required_date) : '—' }}</span></td>
                <td class="td-right"><span class="numeric-cell">{{ l.quantity }} {{ l.measurement_id || '' }}</span></td>
                <td class="td-right"><span class="numeric-cell"><MoneyValue :value="l.estimated_unit_price !== null ? formatMoney(l.estimated_unit_price, rfq.currency_id) : '—'" /></span></td>
                <td class="td-right"><span class="numeric-cell"><MoneyValue :value="l.estimated_amount !== null ? formatMoney(l.estimated_amount, rfq.currency_id) : '—'" /></span></td>
                <td>
                  <FormCheckbox
                    :model-value="l.allows_partial_quantity"
                    size="sm"
                    :label="l.allows_partial_quantity ? 'Yes' : 'No'"
                    :disabled="rfq.rfq_status_lookup_value_id !== 'draft'"
                    :aria-label="`Allow partial quantity for line ${l.line_number}`"
                    @update:model-value="(v) => (l.allows_partial_quantity = Boolean(v))"
                  />
                </td>
                <td>
                  <BaseBadge :color="getRfqLineStatusColor(l.rfq_line_status_lookup_value_id)" size="sm">
                    {{ getRfqLineStatusLabel(l.rfq_line_status_lookup_value_id) }}
                  </BaseBadge>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Card 3: Evaluation Criteria & Required Documents Snapshot -->
        <div v-if="criteria.length > 0 || requiredDocs.length > 0" class="detail-card blueprint-card">
          <div class="overview-top-row">
            <div class="card-heading">
              <h3 class="card-title">Evaluation Criteria &amp; Required Documents</h3>
              <p class="card-subtitle">Announced evaluation criteria weights and mandatory required documents for this event.</p>
            </div>
            <BaseBadge :color="isRubricLocked ? 'indigo' : 'blue'" size="sm">
              {{ isRubricLocked ? 'Locked at Issue' : 'Draft Criteria' }}
            </BaseBadge>
          </div>

          <div v-if="criteria.length > 0" class="rubric-chips">
            <div v-for="rc in criteria" :key="rc.id" class="rubric-chip">
              <span class="rubric-chip-name">{{ getCriterionById(rc.evaluation_criterion_id)?.name }}</span>
              <span class="rubric-chip-meta">
                {{ rc.weight_percent }}% · Max {{ rc.maximum_score }}
                <template v-if="rc.minimum_pass_score !== null"> · Min Pass {{ rc.minimum_pass_score }}</template>
                <template v-if="getCriterionById(rc.evaluation_criterion_id)">
                  · {{ getScoringMethodLabel(getCriterionById(rc.evaluation_criterion_id)!.scoring_method_lookup_value_id) }}
                </template>
              </span>
              <BaseBadge v-if="rc.is_knockout" color="error" size="sm">Knockout</BaseBadge>
            </div>
          </div>

          <div v-if="requiredDocs.length > 0" class="required-docs-ref-list">
            <span class="detail-label">Mandatory Submission Checklist ({{ requiredDocs.length }})</span>
            <div class="doc-ref-chips">
              <BaseBadge
                v-for="doc in requiredDocs"
                :key="doc.id"
                :color="doc.is_knockout ? 'warning' : 'blue'"
                size="sm"
              >
                {{ getRequiredDocTypeLabel(doc.document_type_lookup_value_id) }}
                <template v-if="doc.is_knockout"> (Knockout)</template>
              </BaseBadge>
            </div>
          </div>
        </div>

        <!-- Card 4: Collapsible Scope, Commercial Terms & Notes (Authoritative QMT BaseCollapsible) -->
        <BaseCollapsible
          v-model="isScopeOpen"
          title="Scope, Delivery & Payment Terms"
          surface="card"
          radius="lg"
        >
          <p class="detail-description">{{ stripHtml(rfq.scope_description) || 'No scope description documented.' }}</p>
          <p v-if="stripHtml(rfq.delivery_terms)" class="detail-notes-sub">
            <strong>Delivery Terms:</strong> {{ stripHtml(rfq.delivery_terms) }}
          </p>
          <p v-if="stripHtml(rfq.payment_terms_text)" class="detail-notes-sub">
            <strong>Payment Terms:</strong> {{ stripHtml(rfq.payment_terms_text) }}
          </p>
          <p v-if="tenderDetail && stripHtml(tenderDetail.eligibility_criteria)" class="detail-notes-sub">
            <strong>Bidder Eligibility Criteria:</strong> {{ stripHtml(tenderDetail.eligibility_criteria) }}
          </p>
          <p v-if="stripHtml(rfq.notes)" class="detail-notes-sub">
            <strong>Buyer Notes:</strong> {{ stripHtml(rfq.notes) }}
          </p>
        </BaseCollapsible>

        <!-- Section 5: Bottom Transparent-Canvas Activity Log (Figma 10679:31692) -->
        <section class="activity-log-section">
          <div class="activity-header-row">
            <h3 class="activity-section-title">Activity Log</h3>
            <div class="activity-header-actions">
              <BaseDropdownMenu :items="logFilterMenu" minWidth="200px">
                <template #trigger="{ isOpen, toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="sm"
                    :iconOnly="true"
                    :active="isOpen || logFilter !== 'all'"
                    title="Filter activity"
                    @click.stop="toggle"
                  >
                    <Filter :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>

              <BaseDropdownMenu :items="logMoreMenu" minWidth="210px">
                <template #trigger="{ isOpen, toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="sm"
                    :iconOnly="true"
                    :active="isOpen"
                    title="Activity actions"
                    @click.stop="toggle"
                  >
                    <MoreVertical :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
            </div>
          </div>

          <div v-if="visibleActivityLogs.length === 0" class="activity-empty-state">
            No sourcing activity recorded yet.
          </div>
          <div v-else class="activity-timeline">
            <div v-for="(entry, idx) in visibleActivityLogs" :key="entry.id" class="activity-row">
              <div class="timeline-track">
                <span :class="['timeline-dot', { latest: idx === 0 }]"></span>
                <span v-if="idx < visibleActivityLogs.length - 1" class="timeline-line"></span>
              </div>
              <div class="activity-body">
                <p class="activity-text">
                  <strong>{{ entry.actor }}</strong> {{ entry.action }} — {{ entry.timestamp }}
                  <span v-if="entry.linkLabel && entry.linkTo" class="activity-inline-actions">
                    <AppButton
                      variant="secondary-gray"
                      size="sm"
                      @click="router.push(entry.linkTo)"
                    >
                      {{ entry.linkLabel }}
                      <template #icon-right><ExternalLink :size="13" /></template>
                    </AppButton>
                  </span>
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </template>

    <!-- Utility Modal 1A: Answer Supplier Question (Buyer Response Only) -->
    <QuickCreateModal
      v-model:show="showAnswerModal"
      title="Answer Supplier Question"
      save-label="Publish to All Bidders"
      :show-expand-button="false"
      @save="submitBuyerAnswer(true)"
    >
      <div class="modal-form-stack">
        <div v-if="answeringTarget" class="modal-question-preview">
          <div class="modal-question-meta">
            <strong>{{ getSupplierForRfqSupplier(answeringTarget.rfq_supplier_id ?? 0) }}</strong>
            <span>· Asked {{ formatDisplayDate(answeringTarget.asked_at) }}</span>
            <span v-if="answeringTarget.rfq_line_id">· {{ getLineReferenceLabel(answeringTarget.rfq_line_id) }}</span>
          </div>
          <p class="modal-question-text">{{ answeringTarget.question }}</p>
        </div>
        <FormTextarea
          v-model="answerForm.answer"
          label="Buyer Response"
          placeholder="Write the official response that will be broadcast to every invited bidder..."
          :rows="4"
          required
          :error="answerModalError"
          @update:model-value="answerModalError = ''"
        />
        <FormFileUpload
          v-model:file-ref="answerForm.document_attachment_id"
          label="Supporting Attachment"
          optional
          size="sm"
          single
          formats="PDF, DOC, DOCX, PNG, JPG up to 10 MB"
        />
      </div>
      <template #footer-left>
        <AppButton variant="secondary-gray" size="sm" @click="submitBuyerAnswer(false)">
          Save Draft
        </AppButton>
      </template>
    </QuickCreateModal>

    <!-- Utility Modal 1B: Issue Formal Addendum (is_addendum = true, no Bidder/Question fields) -->
    <QuickCreateModal
      v-model:show="showAddendumModal"
      title="Issue RFQ Update (Addendum)"
      save-label="Publish Update"
      :show-expand-button="false"
      @save="submitFormalAddendum(true)"
    >
      <div class="modal-form-stack">
        <BaseAlert
          type="subtle"
          status="info"
          title="Formal Tender Addendum"
          description="Use an addendum when revising specifications, terms, or closing dates for all bidders. Publishing broadcasts this notice immediately to every invited supplier."
        />
        <FormSelect
          v-model="addendumForm.rfq_line_id"
          label="Affected Line"
          placeholder="Select Line"
          :options="rfqLineSelectOptions"
        />
        <FormTextarea
          v-model="addendumForm.answer"
          label="Addendum Notice"
          placeholder="Describe the revised specification, schedule change, or commercial term update..."
          :rows="4"
          required
          :error="addendumModalError"
          @update:model-value="addendumModalError = ''"
        />
        <FormInput
          v-model="addendumForm.extended_closing_at"
          type="date"
          label="Extend Closing Date (Optional)"
        />
        <FormFileUpload
          v-model:file-ref="addendumForm.document_attachment_id"
          label="Revised Document"
          optional
          size="sm"
          single
          formats="PDF, DOC, DOCX, XLSX up to 10 MB"
        />
      </div>
      <template #footer-left>
        <AppButton variant="secondary-gray" size="sm" @click="submitFormalAddendum(false)">
          Save Draft
        </AppButton>
      </template>
    </QuickCreateModal>

    <!-- Utility Modal 2: Log Physical Bid Envelope (Walk-In / Courier Paper Bids Only) -->
    <QuickCreateModal
      v-model:show="showBidModal"
      title="Log Physical Bid Envelope"
      save-label="Log Envelope"
      :show-expand-button="false"
      @save="saveBidSubmission"
    >
      <div class="modal-form-stack">
        <BaseAlert
          type="subtle"
          status="info"
          title="Walk-In &amp; Courier Envelopes Only"
          description="Portal submissions are logged and hashed automatically. Use this form only when registering a physical paper envelope delivered to the procurement desk."
        />
        <FormSelect
          v-model="bidForm.rfq_supplier_id"
          label="Participating Supplier"
          placeholder="Select Supplier"
          :options="suppliers.map((s) => ({ value: String(s.id), label: getSourcingSupplierLabel(s.supplier_id) }))"
          required
          :error="bidSupplierError"
          @update:model-value="bidSupplierError = ''"
        />
        <div class="modal-grid-2">
          <FormInput
            v-if="!tenderDetail?.is_two_envelope"
            model-value="Single Envelope (Locked by Tender Setup)"
            label="Envelope Type"
            disabled
          />
          <FormSelect
            v-else
            v-model="bidForm.envelope_type_lookup_value_id"
            label="Envelope Type"
            placeholder="Select Envelope"
            :options="allowedPhysicalEnvelopeOptions"
            required
          />
          <FormSelect
            v-model="bidForm.currency_id"
            label="Bid Currency"
            placeholder="Select Currency"
            :options="currencyOptions"
          />
        </div>
        <FormInput
          v-model="bidForm.envelope_seal_reference"
          label="Physical Seal / Tag Reference"
          placeholder="e.g. WAX-SEAL-091 or BOX-A-04"
        />
        <FormInput v-model="bidForm.read_out_discount" label="Envelope Discount Note" />
        <FormTextarea v-model="bidForm.late_acceptance_reason" label="Late Acceptance Reason" :rows="2" />
      </div>
    </QuickCreateModal>

    <!-- Utility Modal 3: Create / Correct Bid Opening (Zero-Guesswork: Envelope & Mandated Committee auto-locked from schema) -->
    <QuickCreateModal
      v-model:show="showOpeningModal"
      :title="
        openingForm.correction_of_id
          ? 'Issue Correction Bid Opening Minutes'
          : openingForm.envelope_type_lookup_value_id === 'technical'
            ? 'Open Technical Envelopes'
            : openingForm.envelope_type_lookup_value_id === 'financial'
              ? 'Open Financial Envelopes'
              : 'Open Sealed Envelopes'
      "
      save-label="Create Draft & Review Quorum"
      :show-expand-button="false"
      @save="saveBidOpening"
    >
      <div class="modal-form-stack">
        <BaseAlert
          v-if="openingTwoEnvError"
          type="subtle"
          status="error"
          title="Two-Envelope Sequence Blocked"
          :description="openingTwoEnvError"
        />
        <BaseAlert
          v-else-if="!openingForm.correction_of_id"
          type="subtle"
          status="info"
          :title="`${getBidEnvelopeLabel(openingForm.envelope_type_lookup_value_id)} · ${openingTargetSealedCount} Sealed Envelope(s)`"
          :description="
            openingForm.envelope_type_lookup_value_id === 'technical'
              ? 'Opens technical proposals only. Financial envelopes remain sealed until Technical Evaluation passes in Stage 4.'
              : openingForm.envelope_type_lookup_value_id === 'financial'
                ? 'Technical Evaluation passed. Opening financial envelopes will reveal read-out prices for qualified bidders.'
                : 'Single-envelope tender: opening reveals read-out prices and unlocks combined evaluation.'
          "
        />
        <FormInput
          v-if="openingForm.correction_of_id"
          :model-value="openingForm.correction_of_number"
          label="Corrects Finalised Opening"
          disabled
        />
        <div class="modal-grid-2">
          <FormInput
            :model-value="getBidEnvelopeLabel(openingForm.envelope_type_lookup_value_id)"
            label="Envelope to Open"
            disabled
          />
          <FormSelect
            v-model="openingForm.committee_id"
            label="Opening Committee"
            placeholder="Select Committee"
            :options="sourcingCommitteeOptions"
            :hint="`Default from mandate: ${mandatedOpeningLabel} (editable)`"
            required
          />
        </div>
        <FormInput
          v-model="openingForm.opening_location"
          label="Opening Location"
          required
          :error="openingLocationError"
          @update:model-value="openingLocationError = ''"
        />
        <FormTextarea v-model="openingForm.minutes" label="Opening Minutes" :rows="3" />
        <FormTextarea
          v-if="openingForm.correction_of_id"
          v-model="openingForm.correction_reason"
          label="Correction Reason"
          :rows="2"
          required
          :error="openingCorrectionError"
          @update:model-value="openingCorrectionError = ''"
        />
      </div>
    </QuickCreateModal>

    <!-- Utility Modal 6: Review Bidder Document & Attachment (RfqSupplierDocument.document_attachment_id) -->
    <QuickCreateModal
      v-model:show="showDocReviewModal"
      title="Review Bidder Document"
      save-label="Save"
      :show-expand-button="false"
      width="sm"
      @save="saveDocReviewModal"
    >
      <div class="modal-form-stack">
        <FormInput :model-value="docReviewContextLabel" label="Bidder &amp; Document" disabled />
        <FormSelect
          v-model="docReviewForm.review_result_lookup_value_id"
          label="Review Result"
          placeholder="Select Result"
          :options="docReviewResultOptions"
          required
        />
        <FormFileUpload
          v-model:file-ref="docReviewForm.document_attachment_id"
          label="Submitted Document"
          optional
          size="sm"
          single
          formats="PDF, DOC, DOCX, PNG, JPG up to 10 MB"
        />
        <FormTextarea v-model="docReviewForm.remark" label="Reviewer Remark" :rows="2" />
      </div>
    </QuickCreateModal>

    <!-- Utility Modal 7: Withdraw Sealed Bid Envelope (BidSubmission.withdrawal_reason) -->
    <QuickCreateModal
      v-model:show="showWithdrawBidModal"
      title="Withdraw Bid Envelope"
      save-label="Withdraw Envelope"
      :show-expand-button="false"
      width="sm"
      @save="confirmWithdrawBid"
    >
      <div class="modal-form-stack">
        <FormInput
          :model-value="
            withdrawBidTarget
              ? `${withdrawBidTarget.submission_number} — ${getSupplierForRfqSupplier(withdrawBidTarget.rfq_supplier_id)}`
              : ''
          "
          label="Sealed Envelope"
          disabled
        />
        <FormTextarea
          v-model="withdrawBidReason"
          label="Withdrawal Reason"
          :rows="3"
          required
          :error="withdrawBidError"
        />
      </div>
    </QuickCreateModal>

    <!-- Utility Modal 4: Create Evaluation Stage -->
    <QuickCreateModal
      v-model:show="showEvalModal"
      title="Create Evaluation Stage"
      save-label="Save"
      :show-expand-button="false"
      @save="saveEvaluationStage"
    >
      <div class="modal-form-stack">
        <div class="modal-grid-2">
          <FormSelect
            v-model="evalForm.stage_lookup_value_id"
            label="Evaluation Stage"
            placeholder="Select Stage"
            :options="evaluationStageOptions"
            required
            :error="evalStageError"
            @update:model-value="evalStageError = ''"
          />
          <FormSelect
            v-model="evalForm.committee_id"
            label="Evaluation Committee"
            placeholder="Select Committee"
            :options="[{ value: '', label: 'Buyer Direct (No Committee)' }, ...sourcingCommitteeOptions]"
            :hint="`Default from mandate: ${getMandatedEvalForStage(evalForm.stage_lookup_value_id).label} (editable)`"
          />
        </div>
        <FormTextarea v-model="evalForm.methodology_note" label="Methodology Note" :rows="3" />
      </div>
    </QuickCreateModal>

    <!-- Utility Modal 4B: Change Evaluation Committee (Auto-Drafted / Returned Stage) -->
    <QuickCreateModal
      v-model:show="showChangeEvalCommitteeModal"
      title="Change Evaluation Committee"
      save-label="Update Committee"
      :show-expand-button="false"
      width="sm"
      @save="confirmChangeEvalCommittee"
    >
      <div class="modal-form-stack">
        <FormSelect
          v-model="changeEvalCommitteeValue"
          label="Assigned Evaluation Committee"
          placeholder="Select Committee"
          :options="[{ value: '', label: 'Buyer Direct (No Committee)' }, ...sourcingCommitteeOptions]"
          :hint="`Auto-selected from Committee Mandates (${activeStageMandatedEval.label}). You may reassign before finalising.`"
        />
      </div>
    </QuickCreateModal>

    <!-- Utility Modal 4C: Return Finalised Evaluation for Re-Scoring (EVALUATION_STATUS = 'returned') -->
    <QuickCreateModal
      v-model:show="showReturnEvalModal"
      title="Return Evaluation for Re-Scoring"
      save-label="Return &amp; Reopen"
      :show-expand-button="false"
      width="sm"
      @save="confirmReturnEval"
    >
      <div class="modal-form-stack">
        <BaseAlert
          type="subtle"
          status="warning"
          :title="returnEvalTarget ? `Reopen ${returnEvalTarget.evaluation_number}` : 'Reopen Evaluation'"
          description="Sets evaluation status to Returned, unlocks score sliders for editing, and clears frozen ranks until re-finalised. Logged permanently in the Activity Log."
        />
        <FormTextarea
          v-model="returnEvalReason"
          label="Reason for Returning Evaluation"
          placeholder="Explain why scores are being revised (e.g. committee reassessment, clarified specification)..."
          :rows="3"
          required
          :error="returnEvalError"
          @update:model-value="returnEvalError = ''"
        />
      </div>
    </QuickCreateModal>

    <!-- In-Stage Bottom Drawer: Create Award Recommendation Linked to Selected Winner (Full-Width Sheet, Concise Centered Column) -->
    <BaseDrawer
      :show="Boolean(showAwardDrawer && selectedWinnerQuotation)"
      position="bottom"
      height="94vh"
      max-height="94vh"
      title="Create Award Recommendation"
      :subtitle="
        selectedWinnerQuotation
          ? `Pre-linked to winning quotation ${selectedWinnerQuotation.quotation_number} (${formatMoney(selectedWinnerQuotation.grand_total, selectedWinnerQuotation.currency_id)}).`
          : ''
      "
      :show-full-form="true"
      full-form-label="Open Full Form"
      close-label="Close award recommendation drawer"
      :body-padding="false"
      @close="showAwardDrawer = false"
      @open-full-form="openFullAwardForm"
    >
      <template #badge>
        <BaseBadge v-if="selectedWinnerQuotation" color="success" size="sm">
          Rank #{{ selectedWinnerQuotation.rank ?? 1 }} · {{ getSupplierForRfqSupplier(selectedWinnerQuotation.rfq_supplier_id) }}
        </BaseBadge>
      </template>

      <div v-if="selectedWinnerQuotation" class="award-drawer-scroll">
        <div class="award-drawer-body--stack">
          <!-- 1. Selected Winning Supplier (Top — Matching Neutral Surface as Awarded Lines) -->
          <div class="award-winner-card">
            <div class="award-winner-card-top">
              <span class="ranked-metric-lbl">Selected Winning Supplier</span>
              <BaseBadge color="success" size="sm">Rank #{{ selectedWinnerQuotation.rank ?? 1 }}</BaseBadge>
            </div>

            <div class="award-winner-identity">
              <BaseAvatar
                :src="getSupplierLogoForRfqSupplier(selectedWinnerQuotation.rfq_supplier_id)"
                :name="getSupplierForRfqSupplier(selectedWinnerQuotation.rfq_supplier_id)"
                size="md"
              />
              <div class="award-winner-identity-copy">
                <div class="award-winner-name">
                  {{ getSupplierForRfqSupplier(selectedWinnerQuotation.rfq_supplier_id) }}
                </div>
                <div class="award-winner-meta">
                  {{ selectedWinnerQuotation.quotation_number }}
                  <template v-if="selectedWinnerQuotation.valid_until">
                    · Valid until {{ formatDisplayDate(selectedWinnerQuotation.valid_until) }}
                  </template>
                </div>
              </div>
            </div>

            <div class="award-winner-metrics">
              <div class="award-winner-metric">
                <span class="award-winner-metric-lbl">Evaluated Total</span>
                <span class="award-winner-metric-val award-winner-metric-val--brand">
                  <MoneyValue :value="formatMoney(selectedWinnerQuotation.grand_total, selectedWinnerQuotation.currency_id)" />
                </span>
              </div>
              <div class="award-winner-metric">
                <span class="award-winner-metric-lbl">Weighted Score</span>
                <span class="award-winner-metric-val">
                  {{ selectedWinnerQuotation.total_score !== null ? `${selectedWinnerQuotation.total_score.toFixed(1)} / 100` : '—' }}
                </span>
              </div>
              <div class="award-winner-metric">
                <span class="award-winner-metric-lbl">Lead Time</span>
                <span class="award-winner-metric-val">
                  {{ selectedWinnerQuotation.lead_time_days !== null ? `${selectedWinnerQuotation.lead_time_days} days` : '—' }}
                </span>
              </div>
            </div>
          </div>

          <!-- 2. Awarded Quotation Lines -->
          <div class="award-lines-box">
            <h4 class="award-sub-heading">
              Awarded Quotation Lines ({{ getQuotationLines(selectedWinnerQuotation.id).length }})
            </h4>
            <div
              v-for="ql in getQuotationLines(selectedWinnerQuotation.id)"
              :key="ql.id"
              class="award-line-item"
            >
              <div class="award-line-copy">
                <span class="award-line-desc">{{ ql.description }}</span>
                <span class="award-line-sub">
                  Line #{{ ql.line_number }} · Qty {{ ql.quoted_quantity }} {{ getUnitLabel(ql.measurement_id || '') }}
                </span>
              </div>
              <span class="award-line-amt"><MoneyValue :value="formatMoney(ql.line_total, selectedWinnerQuotation.currency_id)" /></span>
            </div>
          </div>

          <!-- 3. Core Award Decision Inputs -->
          <div class="award-drawer-form-col">
            <FormSelect
              v-model="awardDrawerForm.award_basis_lookup_value_id"
              label="Award Basis"
              :options="awardBasisDrawerOptions"
              required
            />
            <FormTextarea
              v-model="awardDrawerForm.justification"
              label="Award Justification"
              placeholder="Summarize why this supplier achieved the winning rank..."
              :rows="4"
              required
              :error="awardJustificationError"
              @update:model-value="awardJustificationError = ''"
            />

            <!-- 4. Optional Negotiation Note — Collapsed by Default (QMT BaseCollapsible) -->
            <BaseCollapsible
              v-model="isAwardNegotiationOpen"
              title="Negotiation / BAFO Note (Optional)"
              surface="subtle"
              chevron-position="inline"
            >
              <FormTextarea
                v-model="awardDrawerForm.negotiation_note"
                placeholder="Record any final commercial concessions or warranty commitments..."
                :rows="3"
              />
            </BaseCollapsible>
          </div>
        </div>
      </div>

      <template #footer>
        <AppButton variant="secondary-gray" size="sm" @click="showAwardDrawer = false">
          Cancel
        </AppButton>
        <AppButton variant="primary" size="sm" @click="confirmAwardFromDrawer">
          <template #icon-left><Award :size="15" /></template>
          Confirm &amp; Create Award
        </AppButton>
      </template>
    </BaseDrawer>

    <!-- Slide-Over Drawer: Minimal Inspector-First Supplier Compliance Dossier (680px BaseDrawer) -->
    <BaseDrawer
      :show="Boolean(inspectedSupplier && inspectedSupplierSummary)"
      position="right"
      width="680px"
      close-label="Close supplier dossier"
      @close="closeSupplierDrawer"
    >
      <template v-if="inspectedSupplier" #header-left>
        <BaseAvatar
          :src="getSourcingSupplierLogo(inspectedSupplier.supplier_id)"
          :name="getSourcingSupplierLabel(inspectedSupplier.supplier_id)"
          size="md"
        />
        <div class="supplier-drawer-title-group">
          <div class="supplier-drawer-title-row">
            <h3 class="supplier-drawer-name">{{ getSourcingSupplierLabel(inspectedSupplier.supplier_id) }}</h3>
            <BaseBadge
              :color="getRfqSupplierStatusColor(inspectedSupplier.rfq_supplier_status_lookup_value_id)"
              size="sm"
            >
              {{ getRfqSupplierStatusLabel(inspectedSupplier.rfq_supplier_status_lookup_value_id) }}
            </BaseBadge>
          </div>
          <span class="supplier-drawer-sub">
            {{ getSourcingSupplierEmail(inspectedSupplier.supplier_id) || inspectedSupplier.contact_party_id || 'Corporate Contact' }}
            <template v-if="inspectedSupplier.declined_at">
              · Declined {{ formatDisplayDate(inspectedSupplier.declined_at) }}
            </template>
            <template v-else-if="inspectedSupplier.responded_at">
              · Accepted {{ formatDisplayDate(inspectedSupplier.acknowledged_at || inspectedSupplier.responded_at) }} · Bid sent {{ formatDisplayDate(inspectedSupplier.responded_at) }}
            </template>
            <template v-else-if="inspectedSupplier.acknowledged_at">
              · Accepted {{ formatDisplayDate(inspectedSupplier.acknowledged_at) }} · Awaiting bid
            </template>
            <template v-else>
              · Not yet accepted
            </template>
          </span>
        </div>
      </template>

      <template v-if="inspectedSupplier && inspectedSupplierSummary">
        <!-- Critical Blockers Only (Declined or Knockout Rejected) -->
        <BaseAlert
          v-if="inspectedSupplier.declined_at"
          type="subtle"
          status="error"
          title="Supplier Declined Participation"
              :description="inspectedSupplier.decline_reason || 'The supplier indicated they will not participate in this sourcing event.'"
            />
            <BaseAlert
              v-else-if="inspectedSupplierSummary.knockoutFailed > 0"
              type="subtle"
              status="error"
              title="Knockout Requirement Rejected"
              :description="`${inspectedSupplierSummary.knockoutFailed} knockout document(s) rejected. This supplier is disqualified from price evaluation.`"
            />

            <!-- Compact Acceptance Bar (ONLY when supplier has not yet accepted/responded during active Bidding) -->
            <div
              v-if="
                rfq &&
                ['issued', 'open'].includes(rfq.rfq_status_lookup_value_id) &&
                ['invited', 'acknowledged'].includes(inspectedSupplier.rfq_supplier_status_lookup_value_id)
              "
              class="drawer-accept-bar"
            >
              <div v-if="!showInlineDeclineBox" class="drawer-accept-row">
                <span class="drawer-accept-hint">
                  {{
                    inspectedSupplier.rfq_supplier_status_lookup_value_id === 'invited'
                      ? 'Invitation not yet accepted by supplier'
                      : 'Supplier accepted — awaiting bid submission'
                  }}
                </span>
                <div class="drawer-action-row">
                  <AppButton
                    v-if="inspectedSupplier.rfq_supplier_status_lookup_value_id === 'invited'"
                    variant="secondary-color"
                    size="sm"
                    @click="markDrawerSupplierAccepted"
                  >
                    <template #icon-left><CheckCircle2 :size="14" /></template>
                    Mark Accepted
                  </AppButton>
                  <AppButton
                    variant="secondary-gray"
                    size="sm"
                    @click="showInlineDeclineBox = true"
                  >
                    Record Declined
                  </AppButton>
                </div>
              </div>

              <div v-else class="drawer-inline-form drawer-inline-form--flush">
                <FormTextarea
                  v-model="inlineDeclineReason"
                  :rows="2"
                  :error="inlineDeclineError"
                  placeholder="Record why this supplier declined to participate..."
                  @update:model-value="inlineDeclineError = ''"
                />
                <div class="drawer-inline-form-actions">
                  <AppButton variant="secondary-gray" size="sm" @click="showInlineDeclineBox = false; inlineDeclineError = ''">
                    Cancel
                  </AppButton>
                  <AppButton variant="error" size="sm" @click="submitDrawerSupplierDecline">
                    Confirm Declined
                  </AppButton>
                </div>
              </div>
            </div>

            <!-- PRIMARY SECTION: Compliance & Knockout Documents -->
            <section class="drawer-section">
              <div class="drawer-section-head">
                <h4 class="drawer-section-title">Compliance Documents</h4>
                <span class="drawer-section-meta">
                  {{ inspectedSupplierSummary.submitted }}/{{ inspectedSupplierSummary.total }} Uploaded
                  <template v-if="inspectedSupplierSummary.knockoutTotal > 0">
                    · {{ inspectedSupplierSummary.knockoutUploaded }}/{{ inspectedSupplierSummary.knockoutTotal }} Knockout
                  </template>
                </span>
              </div>

              <div v-if="requiredDocs.length === 0" class="empty-block">
                No required compliance documents configured for this RFQ.
              </div>

              <div v-else class="drawer-doc-list">
                <div
                  v-for="doc in requiredDocs"
                  :key="doc.id"
                  class="drawer-doc-card"
                  :class="{
                    'is-rejected': getSupplierDocRecord(inspectedSupplier.id, doc.id)?.review_result_lookup_value_id === 'non_compliant'
                  }"
                >
                  <!-- Row 1: Title + quiet inline Knockout/Mandatory label | Single Verdict Badge (or Not uploaded) -->
                  <div class="drawer-doc-top">
                    <div class="drawer-doc-title-line">
                      <span class="drawer-doc-title">{{ getRequiredDocTypeLabel(doc.document_type_lookup_value_id) }}</span>
                      <span v-if="doc.is_knockout" class="drawer-doc-rule drawer-doc-rule--knockout">· Knockout</span>
                      <span v-else-if="doc.is_mandatory" class="drawer-doc-rule">· Mandatory</span>
                    </div>

                    <BaseBadge
                      v-if="
                        getSupplierDocRecord(inspectedSupplier.id, doc.id)?.submitted_at ||
                        getSupplierDocRecord(inspectedSupplier.id, doc.id)?.review_result_lookup_value_id === 'waived'
                      "
                      :color="getDocReviewColor(getSupplierDocRecord(inspectedSupplier.id, doc.id)!.review_result_lookup_value_id)"
                      size="sm"
                    >
                      {{ getComplianceBadgeLabel(getSupplierDocRecord(inspectedSupplier.id, doc.id)!.review_result_lookup_value_id) }}
                    </BaseBadge>
                    <span
                      v-else
                      class="drawer-doc-unsubmitted"
                      :class="{ 'is-knockout-missing': doc.is_knockout && Boolean(inspectedSupplier.responded_at) }"
                    >
                      {{ doc.is_knockout && inspectedSupplier.responded_at ? 'Missing knockout' : 'Not uploaded' }}
                    </span>
                  </div>

                  <!-- Row 2: Submitted File Link OR Waived Without Upload OR Missing Doc + Waive / Log Paper Copy -->
                  <div class="drawer-doc-subrow">
                    <template v-if="getSupplierDocRecord(inspectedSupplier.id, doc.id)?.submitted_at">
                      <button
                        type="button"
                        class="drawer-file-link"
                        @click="previewSupplierAttachment(getSupplierDocRecord(inspectedSupplier.id, doc.id)?.document_attachment_id ?? 'Uploaded File')"
                      >
                        <FileText :size="14" class="drawer-file-icon" />
                        <span class="drawer-file-name">
                          {{ getSupplierDocRecord(inspectedSupplier.id, doc.id)?.document_attachment_id || 'Submitted Document' }}
                        </span>
                        <span class="drawer-file-date">
                          · {{ formatDisplayDate(getSupplierDocRecord(inspectedSupplier.id, doc.id)!.submitted_at!) }}
                        </span>
                      </button>

                      <AppButton
                        v-if="
                          getSupplierDocRecord(inspectedSupplier.id, doc.id)?.review_result_lookup_value_id !== 'pending' &&
                          editingDocVerdictId !== doc.id &&
                          (!inlineDocAction || inlineDocAction.reqDocId !== doc.id)
                        "
                        variant="tertiary-gray"
                        size="xs"
                        @click="editingDocVerdictId = doc.id"
                      >
                        Change
                      </AppButton>
                    </template>

                    <template v-else-if="getSupplierDocRecord(inspectedSupplier.id, doc.id)?.review_result_lookup_value_id === 'waived'">
                      <span class="drawer-doc-desc">
                        Requirement waived · No file upload required
                      </span>

                      <div class="drawer-subrow-links">
                        <AppButton
                          variant="tertiary-gray"
                          size="xs"
                          @click="setDocReview(inspectedSupplier.id, doc.id, 'pending')"
                        >
                          Undo waive
                        </AppButton>
                        <AppButton
                          v-if="inlinePaperUploadDocId !== doc.id"
                          variant="tertiary-gray"
                          size="xs"
                          @click="startInlinePaperUpload(doc.id)"
                        >
                          <template #icon-left><Upload :size="13" /></template>
                          Log paper copy
                        </AppButton>
                      </div>
                    </template>

                    <template v-else>
                      <span class="drawer-doc-desc">
                        {{ stripHtml(doc.description) || 'Required compliance document' }}
                      </span>

                      <div v-if="inlinePaperUploadDocId !== doc.id" class="drawer-subrow-links">
                        <AppButton
                          variant="tertiary-gray"
                          size="xs"
                          @click="setDocReview(inspectedSupplier.id, doc.id, 'waived')"
                        >
                          Waive
                        </AppButton>
                        <AppButton
                          variant="tertiary-gray"
                          size="xs"
                          @click="startInlinePaperUpload(doc.id)"
                        >
                          <template #icon-left><Upload :size="13" /></template>
                          Log paper copy
                        </AppButton>
                      </div>
                    </template>
                  </div>

                  <!-- Reviewer Remark (quiet single strip only when a note exists) -->
                  <div
                    v-if="getSupplierDocRecord(inspectedSupplier.id, doc.id)?.remark"
                    class="drawer-doc-remark"
                  >
                    <span>“{{ getSupplierDocRecord(inspectedSupplier.id, doc.id)?.remark }}”</span>
                    <span
                      v-if="getSupplierDocRecord(inspectedSupplier.id, doc.id)?.checked_by"
                      class="drawer-doc-remark-by"
                    >
                      — {{ getSupplierDocRecord(inspectedSupplier.id, doc.id)?.checked_by }}
                    </span>
                  </div>

                  <!-- Inline Paper Copy Upload Form (QMT Dropzone sm) -->
                  <div v-if="inlinePaperUploadDocId === doc.id" class="drawer-inline-form">
                    <FormFileUpload
                      v-model:file-ref="inlinePaperFileRef"
                      :error="inlinePaperFileError"
                      size="sm"
                      single
                      formats="PDF, DOC, DOCX, PNG, JPG up to 10 MB"
                      @update:file-ref="inlinePaperFileError = ''"
                    />
                    <div class="drawer-inline-form-actions">
                      <AppButton variant="secondary-gray" size="sm" @click="inlinePaperUploadDocId = null; inlinePaperFileError = ''">
                        Cancel
                      </AppButton>
                      <AppButton variant="primary" size="sm" @click="submitInlinePaperUpload(doc.id)">
                        Save Upload
                      </AppButton>
                    </div>
                  </div>

                  <!-- Inline Return / Reject Remark Box (QMT FormTextarea) -->
                  <div v-else-if="inlineDocAction && inlineDocAction.reqDocId === doc.id" class="drawer-inline-form">
                    <FormTextarea
                      v-model="inlineDocAction.remark"
                      :rows="2"
                      :error="inlineDocActionError"
                      :placeholder="
                        inlineDocAction.mode === 'non_compliant'
                          ? doc.is_knockout
                            ? 'Enter rejection reason (will disqualify bidder on knockout failure)...'
                            : 'Enter rejection reason...'
                          : 'Explain what the supplier needs to fix or re-upload...'
                      "
                      @update:model-value="inlineDocActionError = ''"
                    />
                    <div class="drawer-inline-form-actions">
                      <AppButton variant="secondary-gray" size="sm" @click="inlineDocAction = null; inlineDocActionError = ''">
                        Cancel
                      </AppButton>
                      <AppButton
                        :variant="inlineDocAction.mode === 'non_compliant' ? 'error' : 'warning'"
                        size="sm"
                        @click="submitInlineDocAction"
                      >
                        {{ inlineDocAction.mode === 'non_compliant' ? 'Confirm Reject' : 'Confirm Return' }}
                      </AppButton>
                    </div>
                  </div>

                  <!-- Verification Action Row (Authoritative QMT AppButton — Full Light & Dark Theme Support) -->
                  <div
                    v-else-if="
                      getSupplierDocRecord(inspectedSupplier.id, doc.id)?.submitted_at &&
                      (getSupplierDocRecord(inspectedSupplier.id, doc.id)?.review_result_lookup_value_id === 'pending' ||
                        editingDocVerdictId === doc.id)
                    "
                    class="drawer-doc-actions"
                  >
                    <AppButton
                      :variant="
                        getSupplierDocRecord(inspectedSupplier.id, doc.id)?.review_result_lookup_value_id === 'compliant'
                          ? 'success'
                          : 'secondary-gray'
                      "
                      size="xs"
                      @click="setDocReview(inspectedSupplier.id, doc.id, 'compliant'); editingDocVerdictId = null"
                    >
                      <template #icon-left><Check :size="14" /></template>
                      Verify
                    </AppButton>

                    <AppButton
                      :variant="
                        getSupplierDocRecord(inspectedSupplier.id, doc.id)?.review_result_lookup_value_id === 'returned'
                          ? 'warning'
                          : 'secondary-gray'
                      "
                      size="xs"
                      @click="startInlineDocAction(doc.id, 'returned')"
                    >
                      <template #icon-left><RotateCcw :size="14" /></template>
                      Return
                    </AppButton>

                    <AppButton
                      :variant="
                        getSupplierDocRecord(inspectedSupplier.id, doc.id)?.review_result_lookup_value_id === 'non_compliant'
                          ? 'error'
                          : 'secondary-gray'
                      "
                      size="xs"
                      @click="startInlineDocAction(doc.id, 'non_compliant')"
                    >
                      <template #icon-left><XCircle :size="14" /></template>
                      Reject
                    </AppButton>

                    <AppButton
                      :variant="
                        getSupplierDocRecord(inspectedSupplier.id, doc.id)?.review_result_lookup_value_id === 'waived'
                          ? 'secondary-color'
                          : 'tertiary-gray'
                      "
                      size="xs"
                      class="drawer-waive-btn"
                      @click="setDocReview(inspectedSupplier.id, doc.id, 'waived'); editingDocVerdictId = null"
                    >
                      Waive
                    </AppButton>
                  </div>
                </div>
              </div>
            </section>

            <!-- SECONDARY COLLAPSIBLE SECTION (Authoritative QMT BaseCollapsible) -->
            <BaseCollapsible
              v-model="isDrawerDetailsOpen"
              title="Participation & Qualification Details"
              surface="subtle"
              chevron-position="inline"
            >
              <div class="drawer-mini-stepper-box">
                <BaseStepper :steps="inspectedSupplierSteps" variant="compact" />
              </div>

              <div class="drawer-kv-grid">
                <div class="drawer-kv">
                  <span class="drawer-kv-label">Invitation Method</span>
                  <span class="drawer-kv-val">{{ getInvitationMethodLabel(inspectedSupplier.invitation_method_lookup_value_id) }}</span>
                </div>
                <div class="drawer-kv">
                  <span class="drawer-kv-label">Contact Person</span>
                  <span class="drawer-kv-val">{{ inspectedSupplier.contact_party_id || 'Primary Contact' }}</span>
                </div>
                <div class="drawer-kv">
                  <span class="drawer-kv-label">Eligibility Verified</span>
                  <span class="drawer-kv-val">
                    {{ inspectedSupplier.supplier_qualification_id || 'Verified Active' }}
                    <template v-if="inspectedSupplier.qualification_verified_at">
                      · {{ formatDisplayDate(inspectedSupplier.qualification_verified_at) }}
                    </template>
                  </span>
                </div>
                <div class="drawer-kv">
                  <span class="drawer-kv-label">Document Fee Receipt</span>
                  <span class="drawer-kv-val">{{ inspectedSupplier.document_fee_reference || 'Not paid / N/A' }}</span>
                </div>
                <div v-if="tenderDetail?.is_sealed" class="drawer-kv drawer-kv--full">
                  <span class="drawer-kv-label">Sealed Envelopes</span>
                  <span class="drawer-kv-val">
                    {{
                      inspectedSupplierEnvelopes.length > 0
                        ? `${inspectedSupplierEnvelopes.length} logged (${inspectedSupplierEnvelopes.map((e) => e.submission_number).join(', ')})`
                        : 'None received yet'
                    }}
                  </span>
                </div>
              </div>
            </BaseCollapsible>
      </template>
    </BaseDrawer>

    <!-- Slide-Over Drawer: Sealed Envelope Dossier (680px BaseDrawer — BidSubmission 1:1) -->
    <BaseDrawer
      :show="Boolean(inspectedEnvelope)"
      position="right"
      width="680px"
      close-label="Close envelope dossier"
      @close="closeEnvelopeDrawer"
    >
      <template v-if="inspectedEnvelope" #header-left>
        <BaseAvatar
          :src="getSupplierLogoForRfqSupplier(inspectedEnvelope.rfq_supplier_id)"
          :name="getSupplierForRfqSupplier(inspectedEnvelope.rfq_supplier_id)"
          size="md"
        />
        <div class="supplier-drawer-title-group">
          <div class="supplier-drawer-title-row">
            <h3 class="supplier-drawer-name">{{ getSupplierForRfqSupplier(inspectedEnvelope.rfq_supplier_id) }}</h3>
            <BaseBadge
              :color="getBidSubmissionStatusColor(inspectedEnvelope.bid_submission_status_lookup_value_id)"
              size="sm"
            >
              {{ getBidSubmissionStatusLabel(inspectedEnvelope.bid_submission_status_lookup_value_id) }}
            </BaseBadge>
          </div>
          <span class="supplier-drawer-sub">
            {{ inspectedEnvelope.submission_number }} · {{ getBidEnvelopeLabel(inspectedEnvelope.envelope_type_lookup_value_id) }}
            · Received {{ formatDateTimeDisplay(inspectedEnvelope.received_at) }}
          </span>
        </div>
      </template>

      <template v-if="inspectedEnvelope">
            <!-- Critical Blockers Only (Withdrawn or Rejected Late) -->
            <BaseAlert
              v-if="inspectedEnvelope.bid_submission_status_lookup_value_id === 'withdrawn'"
              type="subtle"
              status="error"
              title="Envelope Withdrawn Before Opening"
              :description="inspectedEnvelope.withdrawal_reason || 'Withdrawn by the bidder prior to closing.'"
            />
            <BaseAlert
              v-else-if="['rejected_late', 'rejected_at_opening'].includes(inspectedEnvelope.bid_submission_status_lookup_value_id)"
              type="subtle"
              status="error"
              title="Envelope Rejected Unopened"
              :description="inspectedEnvelope.late_acceptance_reason || 'Submitted past deadline or rejected at public opening.'"
            />

            <!-- PRIMARY SECTION: Read-Out & Quotation Handoff (or Technical Envelope Status) -->
            <section class="drawer-section">
              <div class="drawer-section-head">
                <h4 class="drawer-section-title">
                  {{
                    inspectedEnvelope.envelope_type_lookup_value_id === 'technical'
                      ? 'Technical Envelope Status'
                      : 'Read-Out & Quotation Handoff'
                  }}
                </h4>
                <AppButton
                  v-if="
                    inspectedEnvelope.bid_submission_status_lookup_value_id === 'opened' &&
                    inspectedEnvelope.envelope_type_lookup_value_id !== 'technical' &&
                    !editingReadOut
                  "
                  variant="tertiary-gray"
                  size="xs"
                  @click="startEditReadOut"
                >
                  Edit read-out
                </AppButton>
              </div>

              <div class="drawer-doc-card">
                <div v-if="!editingReadOut" class="drawer-kv-grid">
                  <div v-if="inspectedEnvelope.envelope_type_lookup_value_id !== 'technical'" class="drawer-kv">
                    <span class="drawer-kv-label">Read-Out Amount</span>
                    <span v-if="inspectedEnvelope.bid_submission_status_lookup_value_id === 'received'" class="sealed-mask">
                      <Lock :size="13" /> Sealed until opening finalised
                    </span>
                    <span
                      v-else-if="inspectedEnvelope.read_out_amount !== null"
                      class="drawer-kv-val drawer-kv-val--brand"
                    >
                      <MoneyValue :value="formatMoney(inspectedEnvelope.read_out_amount, inspectedEnvelope.currency_id || rfq?.currency_id || 'ETB')" />
                    </span>
                    <span v-else class="drawer-kv-val">Not recorded</span>
                  </div>

                  <div v-else class="drawer-kv">
                    <span class="drawer-kv-label">Envelope Scope</span>
                    <span class="drawer-kv-val">Technical proposal only (prices held in separate financial envelope)</span>
                  </div>

                  <div v-if="inspectedEnvelope.envelope_type_lookup_value_id !== 'technical'" class="drawer-kv">
                    <span class="drawer-kv-label">Unconditional Discount</span>
                    <span class="drawer-kv-val">{{ inspectedEnvelope.read_out_discount || 'None' }}</span>
                  </div>

                  <div v-else class="drawer-kv">
                    <span class="drawer-kv-label">Proposal Cover Document</span>
                    <span v-if="inspectedEnvelope.bid_submission_status_lookup_value_id === 'received'" class="sealed-mask">
                      <Lock :size="13" /> Unlocks on opening
                    </span>
                    <span v-else class="drawer-kv-val drawer-kv-val--brand">
                      {{ inspectedEnvelope.document_id || 'No cover scan attached' }}
                    </span>
                  </div>

                  <div class="drawer-kv">
                    <span class="drawer-kv-label">Opening Session</span>
                    <button
                      v-if="inspectedEnvelopeOpening"
                      type="button"
                      class="drawer-inline-link"
                      @click="openOpeningDrawer(inspectedEnvelopeOpening.id)"
                    >
                      {{ inspectedEnvelopeOpening.opening_number }} ({{ getBidOpeningStatusLabel(inspectedEnvelopeOpening.bid_opening_status_lookup_value_id) }})
                    </button>
                    <span v-else class="drawer-kv-val">Not opened yet</span>
                  </div>

                  <div class="drawer-kv">
                    <span class="drawer-kv-label">Linked Quotation</span>
                    <button
                      v-if="inspectedEnvelopeQuotation"
                      type="button"
                      class="drawer-inline-link"
                      @click="closeEnvelopeDrawer(); router.push(`/procurement/quotations/${inspectedEnvelopeQuotation.id}`)"
                    >
                      {{ inspectedEnvelopeQuotation.quotation_number }}
                    </button>
                    <span v-else class="drawer-kv-val">
                      {{ inspectedEnvelope.envelope_type_lookup_value_id === 'technical' ? 'Not applicable' : 'Not recorded yet' }}
                    </span>
                  </div>
                </div>

                <!-- Inline Edit Read-Out Form (QMT FormInput) -->
                <div v-else class="drawer-inline-form drawer-inline-form--flush">
                  <div class="drawer-kv-grid">
                    <FormInput
                      v-model="readOutEditForm.amount"
                      type="number"
                      :label="`Read-Out Amount (${inspectedEnvelope.currency_id || rfq?.currency_id || 'ETB'})`"
                      placeholder="0.00"
                      :error="readOutAmountError"
                      @update:model-value="readOutAmountError = ''"
                    />
                    <FormInput
                      v-model="readOutEditForm.discount"
                      label="Unconditional Discount"
                      placeholder="e.g. 2% prompt payment or None"
                    />
                  </div>
                  <div class="drawer-inline-form-actions">
                    <AppButton variant="secondary-gray" size="sm" @click="editingReadOut = false; readOutAmountError = ''">
                      Cancel
                    </AppButton>
                    <AppButton variant="primary" size="sm" @click="saveReadOutEdit">
                      Save Read-Out
                    </AppButton>
                  </div>
                </div>

                <!-- Quotation Creation CTA when Opened & Non-Technical -->
                <div
                  v-if="
                    !editingReadOut &&
                    !inspectedEnvelopeQuotation &&
                    inspectedEnvelope.bid_submission_status_lookup_value_id === 'opened' &&
                    inspectedEnvelope.envelope_type_lookup_value_id !== 'technical' &&
                    rfq
                  "
                  class="drawer-doc-actions"
                >
                  <AppButton
                    variant="secondary-color"
                    size="sm"
                    @click="
                      closeEnvelopeDrawer();
                      router.push({
                        path: '/procurement/quotations/create',
                        query: {
                          rfqId: String(rfq.id),
                          supplierId: String(inspectedEnvelope.rfq_supplier_id),
                          bidSubmissionId: String(inspectedEnvelope.id)
                        }
                      })
                    "
                  >
                    <template #icon-left><Receipt :size="14" /></template>
                    Record Quotation from Envelope
                  </AppButton>
                </div>

                <!-- Pre-Opening Custody Actions (Authoritative QMT Components) -->
                <template v-if="inspectedEnvelope.bid_submission_status_lookup_value_id === 'received'">
                  <div v-if="envelopeInlineAction" class="drawer-inline-form">
                    <FormTextarea
                      v-model="envelopeInlineAction.reason"
                      :rows="2"
                      :error="envelopeActionError"
                      :placeholder="
                        envelopeInlineAction.mode === 'reject_late'
                          ? 'Enter reason for rejecting late envelope unopened...'
                          : 'Enter bidder withdrawal reason...'
                      "
                      @update:model-value="envelopeActionError = ''"
                    />
                    <div class="drawer-inline-form-actions">
                      <AppButton variant="secondary-gray" size="sm" @click="envelopeInlineAction = null; envelopeActionError = ''">
                        Cancel
                      </AppButton>
                      <AppButton variant="error" size="sm" @click="submitEnvelopeInlineAction">
                        {{ envelopeInlineAction.mode === 'reject_late' ? 'Confirm Reject Late' : 'Confirm Withdraw' }}
                      </AppButton>
                    </div>
                  </div>
                  <div v-else class="drawer-doc-actions">
                    <AppButton
                      variant="error"
                      size="xs"
                      @click="envelopeActionError = ''; envelopeInlineAction = { mode: 'reject_late', reason: '' }"
                    >
                      <template #icon-left><XCircle :size="14" /></template>
                      Reject Late (Unopened)
                    </AppButton>
                    <AppButton
                      variant="secondary-gray"
                      size="xs"
                      @click="envelopeActionError = ''; envelopeInlineAction = { mode: 'withdraw', reason: '' }"
                    >
                      <template #icon-left><Ban :size="14" /></template>
                      Withdraw Envelope
                    </AppButton>
                  </div>
                </template>
              </div>
            </section>

            <!-- TECHNICAL PROPOSAL CONTENTS (Visible Once Technical Envelope is Opened — Prices Strictly Masked) -->
            <section
              v-if="
                inspectedEnvelope.envelope_type_lookup_value_id === 'technical' &&
                inspectedEnvelope.bid_submission_status_lookup_value_id === 'opened'
              "
              class="drawer-section"
            >
              <div class="drawer-section-head">
                <h4 class="drawer-section-title">Submitted Technical Proposal</h4>
                <AppButton
                  variant="tertiary-color"
                  size="xs"
                  @click="openSupplierDrawer(inspectedEnvelope.rfq_supplier_id)"
                >
                  Review Documents
                  <template #icon-right><ExternalLink :size="12" /></template>
                </AppButton>
              </div>

              <div class="drawer-doc-card">
                <!-- Technical Offer Summary (Non-Price Fields from SupplierQuotation) -->
                <template v-if="inspectedEnvelopeSupplierQuotation">
                  <div class="drawer-kv-grid">
                    <div class="drawer-kv">
                      <span class="drawer-kv-label">Delivery Lead Time</span>
                      <span class="drawer-kv-val">
                        {{
                          inspectedEnvelopeSupplierQuotation.lead_time_days !== null
                            ? `${inspectedEnvelopeSupplierQuotation.lead_time_days} days`
                            : 'Not specified'
                        }}
                      </span>
                    </div>
                    <div class="drawer-kv">
                      <span class="drawer-kv-label">Delivery Terms</span>
                      <span class="drawer-kv-val">{{ inspectedEnvelopeSupplierQuotation.delivery_terms || '—' }}</span>
                    </div>
                    <div class="drawer-kv drawer-kv--full">
                      <span class="drawer-kv-label">Warranty &amp; After-Sales Support</span>
                      <span class="drawer-kv-val">{{ inspectedEnvelopeSupplierQuotation.warranty_terms || '—' }}</span>
                    </div>
                  </div>

                  <div
                    v-if="getQuotationLines(inspectedEnvelopeSupplierQuotation.id).length > 0"
                    class="tech-mini-list"
                  >
                    <span class="drawer-kv-label">
                      Proposed Items &amp; Specifications ({{ getQuotationLines(inspectedEnvelopeSupplierQuotation.id).length }})
                    </span>
                    <div
                      v-for="ql in getQuotationLines(inspectedEnvelopeSupplierQuotation.id)"
                      :key="ql.id"
                      class="tech-line-mini-row"
                    >
                      <div class="tech-line-mini-copy">
                        <span class="tech-line-mini-title">{{ ql.description }}</span>
                        <span class="tech-line-mini-sub">
                          Qty {{ ql.quoted_quantity }} {{ getUnitLabel(ql.measurement_id || '') }}
                          <template v-if="ql.supplier_item_code"> · Code {{ ql.supplier_item_code }}</template>
                          <template v-if="ql.brand_offered_id"> · Brand {{ ql.brand_offered_id }}</template>
                          <template v-if="ql.country_of_origin_id"> · Origin {{ ql.country_of_origin_id }}</template>
                        </span>
                      </div>
                      <span class="sealed-mask"><Lock :size="12" /> Price sealed</span>
                    </div>
                  </div>
                </template>

                <div v-else class="tech-empty-offer">
                  <span class="drawer-doc-desc">
                    No structured offer lines entered yet for this physical technical envelope. You can transcribe the supplier's line specs now so evaluators can compare them side-by-side.
                  </span>
                  <AppButton
                    v-if="rfq"
                    variant="secondary-color"
                    size="xs"
                    @click="
                      closeEnvelopeDrawer();
                      router.push({
                        path: '/procurement/quotations/create',
                        query: {
                          rfqId: String(rfq.id),
                          supplierId: String(inspectedEnvelope.rfq_supplier_id),
                          bidSubmissionId: String(inspectedEnvelope.id)
                        }
                      })
                    "
                  >
                    <template #icon-left><Receipt :size="13" /></template>
                    Record Quotation Details
                  </AppButton>
                </div>

                <!-- Submitted Required Documents List (RfqSupplierDocument) -->
                <div v-if="requiredDocs.length > 0" class="tech-mini-list">
                  <span class="drawer-kv-label">Compliance Attachments ({{ requiredDocs.length }})</span>
                  <div
                    v-for="item in getSupplierDocChecklist(inspectedEnvelope.rfq_supplier_id)"
                    :key="item.req.id"
                    class="tech-doc-mini-row"
                  >
                    <div class="tech-line-mini-copy">
                      <span class="tech-line-mini-title">{{ getRequiredDocTypeLabel(item.req.document_type_lookup_value_id) }}</span>
                      <span class="tech-line-mini-sub">
                        {{ item.rec?.document_attachment_id || 'No file uploaded' }}
                      </span>
                    </div>
                    <BaseBadge
                      :color="item.rec ? getDocReviewColor(item.rec.review_result_lookup_value_id) : 'warning'"
                      size="sm"
                    >
                      {{ item.rec ? getComplianceBadgeLabel(item.rec.review_result_lookup_value_id) : 'Missing' }}
                    </BaseBadge>
                  </div>
                </div>
              </div>
            </section>

            <!-- SECONDARY COLLAPSIBLE SECTION (Authoritative QMT BaseCollapsible) -->
            <BaseCollapsible
              v-model="isEnvelopeDetailsOpen"
              title="Custody & Seal Details"
              surface="subtle"
              chevron-position="inline"
            >
              <div class="drawer-mini-stepper-box">
                <BaseStepper :steps="inspectedEnvelopeSteps" variant="compact" />
              </div>

              <div class="drawer-kv-grid">
                <div class="drawer-kv">
                  <span class="drawer-kv-label">Seal / Portal Hash</span>
                  <span class="drawer-kv-val">{{ inspectedEnvelope.envelope_seal_reference || '—' }}</span>
                </div>
                <div class="drawer-kv">
                  <span class="drawer-kv-label">Received By</span>
                  <span class="drawer-kv-val">{{ inspectedEnvelope.received_by || '—' }}</span>
                </div>
                <div class="drawer-kv">
                  <span class="drawer-kv-label">Envelope Cover Document</span>
                  <span class="drawer-kv-val">{{ inspectedEnvelope.document_id || '—' }}</span>
                </div>
                <div class="drawer-kv">
                  <span class="drawer-kv-label">Received Timestamp</span>
                  <span class="drawer-kv-val">{{ formatDateTimeDisplay(inspectedEnvelope.received_at) }}</span>
                </div>
                <div v-if="inspectedEnvelope.late_acceptance_reason" class="drawer-kv drawer-kv--full">
                  <span class="drawer-kv-label">Late Note</span>
                  <span class="drawer-kv-val">{{ inspectedEnvelope.late_acceptance_reason }}</span>
                </div>
              </div>
            </BaseCollapsible>
      </template>
    </BaseDrawer>

    <!-- Slide-Over Drawer: Opening Session Minutes Dossier (680px BaseDrawer — BidOpening 1:1) -->
    <BaseDrawer
      :show="Boolean(inspectedOpening)"
      position="right"
      width="680px"
      close-label="Close opening minutes dossier"
      @close="closeOpeningDrawer"
    >
      <template v-if="inspectedOpening" #header-left>
        <div class="supplier-drawer-title-group">
          <div class="supplier-drawer-title-row">
            <h3 class="supplier-drawer-name">{{ inspectedOpening.opening_number }}</h3>
            <BaseBadge
              :color="getBidOpeningStatusColor(inspectedOpening.bid_opening_status_lookup_value_id)"
              size="sm"
            >
              {{ getBidOpeningStatusLabel(inspectedOpening.bid_opening_status_lookup_value_id) }}
            </BaseBadge>
          </div>
          <span class="supplier-drawer-sub">
            {{ getBidEnvelopeLabel(inspectedOpening.envelope_type_lookup_value_id) }}
            · {{ formatDateTimeDisplay(inspectedOpening.opened_at) }}
            · {{ inspectedOpening.opening_location }}
          </span>
        </div>
      </template>

      <template v-if="inspectedOpening">
            <!-- Correction Notice (Only when superseding a prior finalised opening) -->
            <BaseAlert
              v-if="inspectedOpening.correction_of_id"
              type="subtle"
              status="warning"
              :title="`Correction of ${getBidOpeningNumber(inspectedOpening.correction_of_id)}`"
              :description="inspectedOpening.correction_reason || 'Superseding correction minutes issued by the Opening Committee.'"
            />

            <!-- PRIMARY SECTION 1: Recorded Opening Minutes -->
            <section class="drawer-section">
              <div class="drawer-section-head">
                <h4 class="drawer-section-title">Opening Minutes</h4>
                <span class="drawer-section-meta">
                  {{ inspectedOpening.finalised_at ? `Locked ${formatDateTimeDisplay(inspectedOpening.finalised_at)}` : 'Editable until finalised' }}
                </span>
              </div>

              <div class="drawer-doc-card">
                <FormTextarea
                  v-if="!inspectedOpening.finalised_at"
                  v-model="inspectedOpening.minutes"
                  :rows="4"
                  placeholder="Record what was read aloud, seal checks, and attendance observations..."
                />
                <p v-else class="drawer-minutes-body">{{ inspectedOpening.minutes }}</p>

                <div class="drawer-doc-actions">
                  <BaseTooltip
                    v-if="!inspectedOpening.finalised_at"
                    :text="`Need ${mandatedOpeningQuorum} signed committee members to reach quorum (currently ${getOpeningSignedCount(inspectedOpening.id)}/${mandatedOpeningQuorum})`"
                    :disabled="isOpeningQuorumMet(inspectedOpening.id)"
                    placement="top"
                    theme="dark"
                    :arrow="true"
                    :delay="80"
                  >
                    <AppButton
                      variant="primary"
                      size="sm"
                      :disabled="!isOpeningQuorumMet(inspectedOpening.id)"
                      @click="finaliseOpening(inspectedOpening)"
                    >
                      <template #icon-left><Lock :size="14" /></template>
                      Finalise &amp; Lock Opening
                    </AppButton>
                  </BaseTooltip>
                  <AppButton
                    v-else-if="inspectedOpening.bid_opening_status_lookup_value_id === 'finalised'"
                    variant="secondary-gray"
                    size="sm"
                    @click="closeOpeningDrawer(); openBidOpeningCorrectionModal(inspectedOpening)"
                  >
                    <template #icon-left><RotateCcw :size="14" /></template>
                    Issue Correction Minutes
                  </AppButton>
                </div>
              </div>
            </section>

            <!-- PRIMARY SECTION 1B: Committee Attendance & Quorum Sign-Off (ProcurementCommitteeAttendance 1:1) -->
            <section class="drawer-section">
              <div class="drawer-section-head">
                <h4 class="drawer-section-title">Committee Attendance &amp; Quorum</h4>
                <span
                  class="doc-summary-inline"
                  :class="isOpeningQuorumMet(inspectedOpening.id) ? 'doc-summary-inline--success' : 'doc-summary-inline--warning'"
                >
                  {{ getOpeningSignedCount(inspectedOpening.id) }}/{{ mandatedOpeningQuorum }}
                  {{ isOpeningQuorumMet(inspectedOpening.id) ? 'Quorum Met' : 'Signed (Need Quorum)' }}
                </span>
              </div>

              <div class="drawer-quorum-list">
                <div
                  v-for="att in getOpeningAttendances(inspectedOpening.id)"
                  :key="att.id"
                  class="drawer-quorum-row"
                >
                  <div class="drawer-quorum-left">
                    <span class="drawer-quorum-name">{{ att.attendee_name }}</span>
                    <span class="drawer-quorum-role">{{ att.attendee_role_lookup_value_id.replace('_', ' ') }}</span>
                  </div>
                  <div class="drawer-quorum-right">
                    <template v-if="inspectedOpening.finalised_at">
                      <span v-if="att.signed_at" class="doc-summary-inline doc-summary-inline--success">
                        Signed · {{ formatDateTimeDisplay(att.signed_at) }}
                      </span>
                      <span v-else class="cell-muted">Not signed</span>
                    </template>
                    <AppButton
                      v-else
                      :variant="att.signed_at ? 'success' : 'secondary-gray'"
                      size="xs"
                      @click="toggleAttendeeSignature(att)"
                    >
                      <template v-if="att.signed_at" #icon-left><Check :size="13" /></template>
                      {{ att.signed_at ? 'Signed' : 'Sign Minutes' }}
                    </AppButton>
                  </div>
                </div>
              </div>
            </section>

            <!-- PRIMARY SECTION 2: Envelopes Covered by This Session -->
            <section class="drawer-section">
              <div class="drawer-section-head">
                <h4 class="drawer-section-title">
                  {{ inspectedOpening.finalised_at ? 'Opened Envelopes' : 'Envelopes Queued for Opening' }}
                </h4>
                <span class="drawer-section-meta">{{ inspectedOpeningEnvelopes.length }} envelope(s)</span>
              </div>

              <div v-if="inspectedOpeningEnvelopes.length === 0" class="empty-block">
                No matching envelopes linked to this session.
              </div>

              <div v-else class="drawer-doc-list">
                <button
                  v-for="env in inspectedOpeningEnvelopes"
                  :key="env.id"
                  type="button"
                  class="drawer-env-row"
                  @click="openEnvelopeDrawer(env.id)"
                >
                  <div class="supplier-avatar-head">
                    <BaseAvatar
                      :src="getSupplierLogoForRfqSupplier(env.rfq_supplier_id)"
                      :name="getSupplierForRfqSupplier(env.rfq_supplier_id)"
                      size="sm"
                    />
                    <div class="cell-stack">
                      <span class="cell-primary">{{ getSupplierForRfqSupplier(env.rfq_supplier_id) }}</span>
                      <span class="cell-sub">{{ env.submission_number }} · {{ env.envelope_seal_reference || 'No seal ref' }}</span>
                    </div>
                  </div>

                  <span v-if="env.bid_submission_status_lookup_value_id === 'received'" class="sealed-mask">
                    <Lock :size="13" /> Sealed
                  </span>
                  <span v-else-if="env.read_out_amount !== null" class="numeric-cell numeric-cell--brand">
                    <MoneyValue :value="formatMoney(env.read_out_amount, env.currency_id || rfq?.currency_id || 'ETB')" />
                  </span>
                  <span v-else class="cell-muted">Technical</span>
                </button>
              </div>
            </section>

            <!-- SECONDARY COLLAPSIBLE SECTION (Authoritative QMT BaseCollapsible) -->
            <BaseCollapsible
              v-model="isOpeningDetailsOpen"
              title="Session & Committee Details"
              surface="subtle"
              chevron-position="inline"
            >
              <div class="drawer-kv-grid">
                <div class="drawer-kv">
                  <span class="drawer-kv-label">Opening Committee</span>
                  <span class="drawer-kv-val">{{ getSourcingCommitteeLabel(inspectedOpening.committee_id) }}</span>
                </div>
                <div class="drawer-kv">
                  <span class="drawer-kv-label">Signed Minutes Doc</span>
                  <span class="drawer-kv-val">{{ inspectedOpening.document_id || '—' }}</span>
                </div>
                <div class="drawer-kv">
                  <span class="drawer-kv-label">Opened At</span>
                  <span class="drawer-kv-val">{{ formatDateTimeDisplay(inspectedOpening.opened_at) }}</span>
                </div>
                <div class="drawer-kv">
                  <span class="drawer-kv-label">Finalised At</span>
                  <span class="drawer-kv-val">{{ inspectedOpening.finalised_at ? formatDateTimeDisplay(inspectedOpening.finalised_at) : 'Draft (not locked)' }}</span>
                </div>
              </div>
            </BaseCollapsible>
      </template>
    </BaseDrawer>

    <!-- Slide-Over Drawer: Bidder Scoring Scorecard (680px BaseDrawer — QuotationEvaluationScore 1:1) -->
    <BaseDrawer
      :show="Boolean(inspectedScoreQuotation)"
      position="right"
      width="680px"
      close-label="Close bidder scorecard"
      @close="closeScoreDrawer"
    >
      <template v-if="inspectedScoreQuotation" #header-left>
        <BaseAvatar
          :src="getSupplierLogoForRfqSupplier(inspectedScoreQuotation.rfq_supplier_id)"
          :name="getSupplierForRfqSupplier(inspectedScoreQuotation.rfq_supplier_id)"
          size="md"
        />
        <div class="supplier-drawer-title-group">
          <div class="supplier-drawer-title-row">
            <h3 class="supplier-drawer-name">{{ getSupplierForRfqSupplier(inspectedScoreQuotation.rfq_supplier_id) }}</h3>
            <BaseBadge
              :color="getEvaluationBidderBadge(inspectedScoreQuotation, Math.max(inspectedScoreIndex, 0)).color"
              size="sm"
            >
              {{ getEvaluationBidderBadge(inspectedScoreQuotation, Math.max(inspectedScoreIndex, 0)).label }}
            </BaseBadge>
          </div>
          <span class="supplier-drawer-sub">
            {{ inspectedScoreQuotation.quotation_number }}
            <template v-if="inspectedScoreQuotation.lead_time_days !== null"> · {{ inspectedScoreQuotation.lead_time_days }}d lead time</template>
            ·
            <template v-if="arePricesUnsealedInStage4">
              <MoneyValue :value="formatMoney(inspectedScoreQuotation.evaluated_total ?? inspectedScoreQuotation.grand_total, 'ETB')" />
            </template>
            <template v-else>Price sealed until Financial Opening</template>
          </span>
        </div>
      </template>

      <template v-if="inspectedScoreQuotation">
            <!-- Inline Validation Error & Critical Blockers -->
            <BaseAlert
              v-if="scoreDrawerError"
              type="subtle"
              status="error"
              title="Score Required"
              :description="scoreDrawerError"
            />
            <BaseAlert
              v-if="inspectedScoreQuotation.quotation_status_lookup_value_id === 'non_responsive'"
              type="subtle"
              status="error"
              title="Quotation Disqualified (Non-Responsive)"
              :description="inspectedScoreQuotation.non_responsive_reason || 'Failed mandatory compliance or knockout criterion.'"
            />
            <BaseAlert
              v-else-if="drawerLiveSummary.hasKnockoutFail"
              type="subtle"
              status="warning"
              title="Below Knockout Minimum Pass Score"
              description="Finalising this evaluation while a knockout criterion is below its minimum floor will disqualify this bidder."
            />

            <!-- Compact Top Live Score & Instant Prev / Next Bidder Switcher -->
            <div class="score-nav-strip">
              <div class="score-live-readout">
                <span class="score-live-label">
                  {{ isFinalEvaluationApproved ? 'Final Weighted Score' : arePricesUnsealedInStage4 ? 'Live Combined Score' : 'Live Technical Score' }}
                </span>
                <span
                  class="score-live-value"
                  :class="{ 'is-error': drawerLiveSummary.hasKnockoutFail }"
                >
                  {{
                    drawerLiveSummary.score !== null
                      ? `${drawerLiveSummary.score.toFixed(1)} / ${drawerLiveSummary.maxWeight} pts`
                      : `0.0 / ${drawerLiveSummary.maxWeight} pts`
                  }}
                </span>
              </div>

              <div v-if="rankedQuotations.length > 1" class="score-pager">
                <AppButton
                  variant="secondary-gray"
                  size="xs"
                  :icon-only="true"
                  :disabled="inspectedScoreIndex <= 0"
                  title="Previous bidder"
                  @click="navigateScoreDrawer(-1)"
                >
                  <ChevronLeft :size="15" />
                </AppButton>
                <span class="score-pager-count">
                  {{ inspectedScoreIndex + 1 }} of {{ rankedQuotations.length }}
                </span>
                <AppButton
                  variant="secondary-gray"
                  size="xs"
                  :icon-only="true"
                  :disabled="inspectedScoreIndex >= rankedQuotations.length - 1"
                  title="Next bidder"
                  @click="navigateScoreDrawer(1)"
                >
                  <ChevronRight :size="15" />
                </AppButton>
              </div>
            </div>

            <!-- Compact Supplier Submitted Proposal Card with Integrated Collapsible Lines & Terms -->
            <div class="proposal-snapshot-card">
              <div class="proposal-snapshot-head">
                <div class="proposal-snapshot-title-wrap">
                  <FileText :size="14" class="proposal-snapshot-icon" />
                  <span class="proposal-snapshot-title">Supplier Submitted Proposal</span>
                  <span class="proposal-snapshot-ref">
                    ·
                    {{
                      getSupplierTechEnvelope(inspectedScoreQuotation.rfq_supplier_id)?.document_id ||
                      inspectedScoreQuotation.document_id ||
                      inspectedScoreQuotation.quotation_number
                    }}
                  </span>
                </div>
              </div>

              <div v-if="requiredDocs.length > 0" class="proposal-snapshot-docs">
                <span class="proposal-snap-lbl">
                  Compliance docs:
                  {{
                    getSupplierDocChecklist(inspectedScoreQuotation.rfq_supplier_id).filter(
                      (d) => d.rec && ['compliant', 'waived'].includes(d.rec.review_result_lookup_value_id)
                    ).length
                  }}/{{ requiredDocs.length }} cleared
                </span>
                <button
                  type="button"
                  class="stage-inline-link"
                  @click="openSupplierDrawer(inspectedScoreQuotation.rfq_supplier_id)"
                >
                  Inspect docs
                </button>
              </div>

              <!-- Expandable Bottom Section: Key Submitted Terms & Quoted Lines -->
              <div class="proposal-snapshot-expand">
                <BaseCollapsible
                  v-model="isScoreDrawerOfferOpen"
                  :title="`Submitted Lines & Terms (${getQuotationLines(inspectedScoreQuotation.id).length})`"
                  surface="card"
                  chevron-position="inline"
                  radius="md"
                >
                  <div class="proposal-snapshot-grid">
                    <div class="proposal-snap-item">
                      <span class="proposal-snap-lbl">Lead Time</span>
                      <span class="proposal-snap-val">
                        {{ inspectedScoreQuotation.lead_time_days !== null ? `${inspectedScoreQuotation.lead_time_days} days` : '—' }}
                      </span>
                    </div>
                    <div class="proposal-snap-item">
                      <span class="proposal-snap-lbl">Delivery Terms</span>
                      <span class="proposal-snap-val">{{ inspectedScoreQuotation.delivery_terms || '—' }}</span>
                    </div>
                    <div class="proposal-snap-item">
                      <span class="proposal-snap-lbl">Warranty</span>
                      <span class="proposal-snap-val">{{ inspectedScoreQuotation.warranty_terms || '—' }}</span>
                    </div>
                  </div>

                  <div v-if="getQuotationLines(inspectedScoreQuotation.id).length > 0" class="score-lines-list">
                    <div
                      v-for="ql in getQuotationLines(inspectedScoreQuotation.id)"
                      :key="ql.id"
                      class="score-line-row"
                    >
                      <div class="score-line-info">
                        <span class="score-line-desc">{{ ql.description }}</span>
                        <span class="score-line-meta">
                          Qty {{ ql.quoted_quantity }} {{ getUnitLabel(ql.measurement_id || '') }}
                          <template v-if="ql.supplier_item_code"> · {{ ql.supplier_item_code }}</template>
                          <template v-if="arePricesUnsealedInStage4"> · <MoneyValue :value="formatMoney(ql.line_total, inspectedScoreQuotation.currency_id)" /></template>
                        </span>
                      </div>
                      <div class="score-line-spec">
                        <span class="score-line-spec-lbl">Meets Spec</span>
                        <FormCheckbox
                          v-model="ql.meets_specification"
                          size="sm"
                          :label="ql.meets_specification ? 'Yes' : 'No'"
                          aria-label="Meets specification"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <AppButton
                      variant="tertiary-color"
                      size="xs"
                      @click="closeScoreDrawer(); router.push(`/procurement/quotations/${inspectedScoreQuotation.id}`)"
                    >
                      Open Full Quotation {{ inspectedScoreQuotation.quotation_number }}
                      <template #icon-right><ExternalLink :size="13" /></template>
                    </AppButton>
                  </div>
                </BaseCollapsible>
              </div>
            </div>

            <!-- PRIMARY SECTION: All Evaluation Criteria on One Minimal Screen -->
            <section class="drawer-section">
              <div class="drawer-section-head">
                <h4 class="drawer-section-title">Evaluation Criteria</h4>
                <span class="drawer-section-meta">
                  {{
                    activeDraftEvaluation
                      ? `${getEvaluationStageLabel(activeDraftEvaluation.stage_lookup_value_id)} Stage · Drag or type score`
                      : 'Locked Evaluation'
                  }}
                </span>
              </div>

              <div class="drawer-doc-list">
                <div
                  v-for="rc in criteria"
                  :key="rc.id"
                  class="drawer-doc-card"
                  :class="{
                    'drawer-doc-card--sealed': !arePricesUnsealedInStage4 && isFinancialCriterion(rc),
                    'is-rejected':
                      canEditCriterionInDrawer(rc) &&
                      draftScoreMap[rc.id]?.raw_score !== null &&
                      rc.is_knockout &&
                      (draftScoreMap[rc.id]?.is_pass === false ||
                        (rc.minimum_pass_score !== null && (draftScoreMap[rc.id]?.raw_score ?? 0) < rc.minimum_pass_score))
                  }"
                >
                  <!-- Case 1: Financial Criterion Sealed During Technical Evaluation -->
                  <template v-if="!arePricesUnsealedInStage4 && isFinancialCriterion(rc)">
                    <div class="drawer-doc-top">
                      <div class="drawer-doc-title-line">
                        <span class="drawer-doc-title">{{ getCriterionById(rc.evaluation_criterion_id)?.name ?? `Criterion #${rc.id}` }}</span>
                        <span class="drawer-doc-rule">· {{ rc.weight_percent }}%</span>
                      </div>
                      <span class="sealed-mask">
                        <Lock :size="13" /> Scored after Financial Opening
                      </span>
                    </div>
                  </template>

                  <!-- Case 2: Auto-Computed Lowest-Price Formula (Prices Unsealed) -->
                  <template v-else-if="isAutoLowestPriceCriterion(rc)">
                    <div class="drawer-doc-top">
                      <div class="drawer-doc-title-line">
                        <span class="drawer-doc-title">{{ getCriterionById(rc.evaluation_criterion_id)?.name ?? 'Price' }}</span>
                        <span class="drawer-doc-rule">· {{ rc.weight_percent }}% · Auto Formula</span>
                      </div>
                      <span class="score-pts-value">
                        <template v-if="getAutoLowestPriceInfo(inspectedScoreQuotation, rc)">
                          +{{ getAutoLowestPriceInfo(inspectedScoreQuotation, rc)!.weighted.toFixed(1) }} / {{ rc.weight_percent }} pts
                        </template>
                        <template v-else>—</template>
                      </span>
                    </div>
                    <div class="drawer-doc-subrow">
                      <span v-if="getAutoLowestPriceInfo(inspectedScoreQuotation, rc)" class="drawer-doc-desc">
                        <MoneyValue :value="formatMoney(getAutoLowestPriceInfo(inspectedScoreQuotation, rc)!.val, 'ETB')" />
                        {{
                          getAutoLowestPriceInfo(inspectedScoreQuotation, rc)!.isLowest
                            ? '(Lowest responsive offer)'
                            : `(Lowest: ${formatMoney(getAutoLowestPriceInfo(inspectedScoreQuotation, rc)!.lowest, 'ETB')})`
                        }}
                        → {{ getAutoLowestPriceInfo(inspectedScoreQuotation, rc)!.raw.toFixed(1) }} / {{ rc.maximum_score }}
                        · Formula: (Lowest ÷ Offer) × {{ rc.maximum_score }} (<code>lowest_price</code> method)
                      </span>
                      <span v-else class="drawer-doc-desc">Calculated automatically from responsive offers.</span>
                    </div>
                  </template>

                  <!-- Case 3: Active Editable Criterion (Slider + Number OR Pass/Fail) -->
                  <template v-else-if="canEditCriterionInDrawer(rc) && draftScoreMap[rc.id]">
                    <div class="drawer-doc-top">
                      <div class="drawer-doc-title-line">
                        <span class="drawer-doc-title">{{ getCriterionById(rc.evaluation_criterion_id)?.name ?? `Criterion #${rc.id}` }}</span>
                        <span class="drawer-doc-rule">· {{ rc.weight_percent }}%</span>
                        <span v-if="rc.is_knockout" class="drawer-doc-rule drawer-doc-rule--knockout">
                          · Knockout{{ rc.minimum_pass_score !== null ? ` (min ${rc.minimum_pass_score})` : '' }}
                        </span>
                      </div>
                      <span
                        class="score-pts-value"
                        :class="{
                          'is-muted': draftScoreMap[rc.id].raw_score === null,
                          'is-error':
                            draftScoreMap[rc.id].raw_score !== null &&
                            (!draftScoreMap[rc.id].is_pass ||
                              (rc.minimum_pass_score !== null && (draftScoreMap[rc.id].raw_score ?? 0) < rc.minimum_pass_score))
                        }"
                      >
                        <template v-if="draftScoreMap[rc.id].raw_score === null">Unscored</template>
                        <template
                          v-else-if="
                            !draftScoreMap[rc.id].is_pass ||
                            (rc.minimum_pass_score !== null && (draftScoreMap[rc.id].raw_score ?? 0) < rc.minimum_pass_score)
                          "
                        >
                          Below min {{ rc.minimum_pass_score }}
                        </template>
                        <template v-else>
                          +{{ getCriterionWeightedContribution(rc, draftScoreMap[rc.id].raw_score)?.toFixed(1) }} / {{ rc.weight_percent }} pts
                        </template>
                      </span>
                    </div>

                    <!-- Pass / Fail One-Click Control (Authoritative QMT AppButton) -->
                    <div
                      v-if="getCriterionById(rc.evaluation_criterion_id)?.scoring_method_lookup_value_id === 'pass_fail'"
                      class="score-passfail-row"
                    >
                      <AppButton
                        :variant="draftScoreMap[rc.id].touched && draftScoreMap[rc.id].is_pass ? 'success' : 'secondary-gray'"
                        size="xs"
                        @click="scoreDrawerError = ''; setDraftPassFail(rc, true)"
                      >
                        <template #icon-left><Check :size="14" /></template>
                        Pass
                      </AppButton>
                      <AppButton
                        :variant="draftScoreMap[rc.id].touched && !draftScoreMap[rc.id].is_pass ? 'error' : 'secondary-gray'"
                        size="xs"
                        @click="scoreDrawerError = ''; setDraftPassFail(rc, false)"
                      >
                        <template #icon-left><X :size="14" /></template>
                        Fail
                      </AppButton>
                    </div>

                    <!-- Effortless Range Slider + QMT FormInput Numeric Box -->
                    <div v-else class="score-slider-row">
                      <input
                        type="range"
                        class="score-range-input"
                        :min="0"
                        :max="rc.maximum_score"
                        step="1"
                        :value="draftScoreMap[rc.id].raw_score ?? 0"
                        @input="scoreDrawerError = ''; setDraftNumericScore(rc, ($event.target as HTMLInputElement).value)"
                      />
                      <div class="score-num-wrap">
                        <div class="score-num-field">
                          <FormInput
                            type="number"
                            :min="0"
                            :max="rc.maximum_score"
                            :step="1"
                            placeholder="—"
                            :model-value="draftScoreMap[rc.id].raw_score ?? ''"
                            @update:model-value="(val) => { scoreDrawerError = ''; setDraftNumericScore(rc, val); }"
                          />
                        </div>
                        <span class="score-num-max">/ {{ rc.maximum_score }}</span>
                      </div>
                    </div>

                    <FormInput
                      v-model="draftScoreMap[rc.id].remark"
                      label="Evaluator Note (Optional)"
                      placeholder="Explain your score justification for this criterion..."
                    />
                  </template>

                  <!-- Case 4: Locked / Already-Evaluated Criterion (Read-Only) -->
                  <template v-else>
                    <div class="drawer-doc-top">
                      <div class="drawer-doc-title-line">
                        <span class="drawer-doc-title">{{ getCriterionById(rc.evaluation_criterion_id)?.name ?? `Criterion #${rc.id}` }}</span>
                        <span class="drawer-doc-rule">· {{ rc.weight_percent }}%</span>
                      </div>
                      <span class="score-pts-value">
                        <template v-if="getStoredCriterionScoreSummary(inspectedScoreQuotation.id, rc.id)">
                          +{{
                            getCriterionWeightedContribution(
                              rc,
                              getStoredCriterionScoreSummary(inspectedScoreQuotation.id, rc.id)!.avg
                            )?.toFixed(1)
                          }} / {{ rc.weight_percent }} pts
                        </template>
                        <template v-else>—</template>
                      </span>
                    </div>
                    <div class="drawer-doc-subrow">
                      <span v-if="getStoredCriterionScoreSummary(inspectedScoreQuotation.id, rc.id)" class="drawer-doc-desc">
                        Raw {{ getStoredCriterionScoreSummary(inspectedScoreQuotation.id, rc.id)!.avg }} / {{ rc.maximum_score }}
                        <template v-if="getStoredCriterionScoreSummary(inspectedScoreQuotation.id, rc.id)!.remark">
                          · Evaluator note: {{ getStoredCriterionScoreSummary(inspectedScoreQuotation.id, rc.id)!.remark }}
                        </template>
                      </span>
                      <span v-else class="drawer-doc-desc">No score recorded</span>
                    </div>
                  </template>
                </div>
              </div>
            </section>
      </template>

      <template v-if="inspectedScoreQuotation && hasEditableCriteriaInDrawer" #footer>
        <AppButton
          :variant="inspectedScoreIndex < rankedQuotations.length - 1 ? 'secondary-gray' : 'primary'"
          size="sm"
          @click="saveBidderScores(false)"
        >
          Save Scores
        </AppButton>
        <AppButton
          v-if="inspectedScoreIndex < rankedQuotations.length - 1"
          variant="primary"
          size="sm"
          @click="saveBidderScores(true)"
        >
          Save &amp; Next Bidder
          <template #icon-right><ArrowRight :size="15" /></template>
        </AppButton>
      </template>
    </BaseDrawer>

    <!-- Bottom Drawer: Create Policy Exception (Pre-filled RFQ Context, Centered 720px Stack) -->
    <BaseDrawer
      :show="Boolean(showExceptionDrawer && rfq && !linkedPolicyException)"
      position="bottom"
      height="92vh"
      max-height="92vh"
      title="Create Policy Exception"
      :subtitle="rfq ? `${rfq.rfq_number} · ${rfq.title}` : ''"
      :show-full-form="true"
      full-form-label="Open Full Form"
      close-label="Close policy exception drawer"
      :body-padding="false"
      @close="showExceptionDrawer = false"
      @open-full-form="openFullExceptionForm"
    >
      <template #badge>
        <BaseBadge color="warning" size="sm">Below Minimum Quotes</BaseBadge>
      </template>

      <div v-if="rfq" class="pex-drawer-scroll">
        <div class="pex-drawer-stack">
          <div class="pex-summary-card">
            <div class="pex-summary-top">
              <div>
                <div class="pex-summary-title">{{ rfq.title }}</div>
                <div class="pex-summary-sub">
                  {{ rfq.rfq_number }} · {{ getBuyerLabel(rfq.buyer_employee_id) }} · {{ getUnitLabel(rfq.procurement_unit_id) }}
                </div>
              </div>
            </div>
            <div class="pex-summary-metrics">
              <div class="pex-meta-pair">
                <span class="pex-meta-label">Received Quotes</span>
                <span class="pex-meta-value">{{ responsiveQuotationCount }} of {{ rfq.minimum_quotations }}</span>
              </div>
              <div class="pex-meta-pair">
                <span class="pex-meta-label">Estimate</span>
                <span class="pex-meta-value pex-meta-accent"><MoneyValue :value="formatMoney(rfq.estimated_value, rfq.currency_id)" /></span>
              </div>
              <div class="pex-meta-pair">
                <span class="pex-meta-label">Method</span>
                <span class="pex-meta-value">{{ getMethodLabel(rfq.purchase_method_id) }}</span>
              </div>
            </div>
          </div>

          <div class="pex-form-grid">
            <FormSelect
              v-model="exceptionForm.exception_type_lookup_value_id"
              label="Exception Type"
              :options="policyExceptionTypeOptions"
              required
            />
            <FormInput
              v-model="exceptionForm.budget_line_id"
              label="Budget Line Ref"
              placeholder="e.g. BL-5101"
            />
            <FormInput
              v-model.number="exceptionForm.requested_amount"
              type="number"
              :label="`Requested Amount (${rfq.currency_id})`"
              :min="0"
              required
            />
            <FormInput
              v-model="exceptionForm.available_amount"
              type="number"
              :label="`Available Amount (${rfq.currency_id})`"
              placeholder="Optional"
              :min="0"
            />
            <FormInput
              v-model="exceptionForm.expires_at"
              type="date"
              label="Expires On"
              hint="Leave blank to apply only to this sourcing event."
            />
          </div>

          <FormTextarea
            v-model="exceptionForm.justification"
            label="Justification"
            placeholder="Explain why sourcing should proceed with fewer than the required minimum quotations..."
            :rows="4"
            required
            :error="exceptionDrawerError"
            @update:model-value="exceptionDrawerError = ''"
          />
        </div>
      </div>

      <template #footer-left>
        <AppButton variant="secondary-gray" size="sm" @click="saveExceptionFromDrawer(false)">
          Save Draft
        </AppButton>
      </template>

      <template #footer>
        <AppButton variant="secondary-gray" size="sm" @click="showExceptionDrawer = false">
          Cancel
        </AppButton>
        <AppButton variant="primary" size="sm" @click="saveExceptionFromDrawer(true)">
          <template #icon-left><ShieldAlert :size="15" /></template>
          Submit Exception
        </AppButton>
      </template>
    </BaseDrawer>
  </div>
</template>

<style scoped>
.pex-drawer-scroll {
  flex: 1;
  overflow-y: auto;
  width: 100%;
  padding: 24px 28px 36px;
}

.pex-drawer-stack {
  width: 100%;
  max-width: 720px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.pex-summary-card {
  padding: 16px 20px;
  border-radius: 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pex-summary-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.pex-summary-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin-top: 2px;
}

.pex-summary-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.pex-meta-pair {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.pex-meta-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.pex-meta-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.pex-meta-accent {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.pex-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.winner-row {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
}

.compliance-accordion-body {
  display: flex;
  flex-direction: column;
}

.award-drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1250;
  background-color: var(--alias-color-background-overlay, rgba(10, 13, 18, 0.45));
  backdrop-filter: blur(2px);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

/* ═══ NEW 3-CARD LAYOUT (Figma 11558:84605) ═══ */
.rfq-top-card--inline {
  display: flex;
  flex-direction: row !important;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  border-radius: 16px;
}

.rfq-stepper-card {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  border-radius: 16px;
}

.rfq-stepper-inline-wrap {
  width: 100%;
}

.rfq-stepper-divider {
  width: 100%;
  height: 1px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
}

.rfq-stepper-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
}

.card3-alert-zone {
  padding: 16px 24px 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.supplier-avatar-head {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.stage-cards-pad {
  padding: 18px 24px 20px;
}

.stage-card-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

/* Outline-only cards (Figma 11601:88937): transparent default, subtle background ONLY on hover */
.stage-item-card {
  background: transparent;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 16px 18px;
  min-height: 104px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.stage-item-card:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.stage-item-card--clickable {
  cursor: pointer;
}

.stage-item-card--clickable:hover {
  border-color: var(--alias-color-border-brand, #83bff6);
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
}

.item-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.item-card-title-group {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.item-card-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.item-card-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.item-card-weight {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 700;
  color: var(--alias-color-text-brand-primary, #0b529c);
  white-space: nowrap;
}

.item-card-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.item-card-meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
}

.item-card-meta-row--split {
  justify-content: space-between;
  width: 100%;
}

.pub-card-excerpt {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.45;
  color: var(--alias-color-text-tertiary, #737373);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.pub-card-menu-btn {
  margin: -4px -6px 0 0;
  flex-shrink: 0;
}

.item-card-meta {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.ranked-cards-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ranked-supplier-card {
  background: transparent;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.ranked-supplier-card:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
}

.ranked-supplier-card.is-selected-winner {
  border-color: var(--alias-color-border-brand, #83bff6);
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
}

.ranked-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.ranked-card-id {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.ranked-sup-name {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.ranked-quo-no {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.ranked-metrics-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.ranked-metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ranked-metric-lbl {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.ranked-metric-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.ranked-metric-val--accent {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.award-drawer-sheet {
  width: 100%;
  max-width: 1220px;
  height: 86vh;
  max-height: 86vh;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-top-left-radius: 16px;
  border-top-right-radius: 16px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom: none;
  box-shadow: 0 -16px 40px var(--qmt-color-shadow-medium, rgba(0, 0, 0, 0.16));
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.award-drawer-scroll {
  flex: 1;
  overflow-y: auto;
  width: 100%;
  padding: 24px 28px 36px;
}

.award-drawer-body--stack {
  width: 100%;
  max-width: 720px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.award-drawer-summary-col,
.award-drawer-form-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.award-winner-card {
  padding: 18px 20px;
  border-radius: 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.award-winner-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.award-winner-identity {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.award-winner-identity-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.award-winner-name {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.3;
}

.award-winner-meta {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.award-winner-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.award-winner-metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.award-winner-metric-lbl {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.award-winner-metric-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.award-winner-metric-val--brand {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 700;
}

.award-line-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.award-line-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.stage-empty-card {
  margin: 16px 24px 28px;
  padding: 28px 24px;
  border-radius: 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 10px;
}

.stage-empty-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.stage-empty-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-width: 460px;
}

.stage-empty-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.stage-empty-desc {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.5;
  color: var(--alias-color-text-tertiary, #737373);
}

.stage-inline-link {
  background: transparent;
  border: none;
  padding: 0 2px;
  margin-left: 4px;
  font-size: inherit;
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.stage-inline-link:hover {
  opacity: 0.8;
}

.stage-missing-quote-wrap {
  padding: 12px 24px 0;
}

.tech-mini-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.tech-line-mini-row,
.tech-doc-mini-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 10px;
  border-radius: 8px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.tech-line-mini-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.tech-line-mini-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.tech-line-mini-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.tech-empty-offer {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.proposal-snapshot-card {
  padding: 12px 14px;
  border-radius: 10px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.proposal-snapshot-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.proposal-snapshot-title-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}

.proposal-snapshot-icon {
  color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.proposal-snapshot-title {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.proposal-snapshot-ref {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.proposal-snapshot-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.proposal-snap-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.proposal-snap-lbl {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.proposal-snap-val {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.proposal-snapshot-docs {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: var(--qmt-font-size-xs, 11px);
}

.proposal-snapshot-expand {
  margin-top: 2px;
}

@media (max-width: 900px) {
  .award-drawer-scroll {
    padding: 20px 16px 28px;
  }

  .award-winner-metrics,
  .proposal-snapshot-grid {
    grid-template-columns: 1fr;
  }
}

.award-lines-box {
  padding: 16px 18px;
  border-radius: 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.award-sub-heading {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.award-line-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  padding-top: 8px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.award-line-amt {
  font-weight: 600;
}

.award-drawer-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.award-drawer-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.award-drawer-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.award-drawer-sub {
  margin: 4px 0 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.award-drawer-body {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.award-drawer-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.award-drawer-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 16px 24px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}
.rfq-detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.detail-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
  overflow: hidden;
}

.empty-detail-card {
  padding: 48px 24px;
  text-align: center;
}

.empty-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-sub {
  margin: 6px 0 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-card {
  padding: 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}

.hero-identity {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-code,
.hero-meta {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 12px;
}

.hero-badges {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.hero-meta-grid {
  display: flex;
  align-items: center;
  gap: 24px;
  flex-wrap: wrap;
}

.meta-pair {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.meta-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.meta-value-accent {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.blueprint-card {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.overview-top-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.detail-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
  flex-wrap: wrap;
}

.lifecycle-cta-group {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lifecycle-strip {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}

.lifecycle-step {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.lifecycle-dot {
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  background-color: var(--alias-color-border-primary, #d4d4d4);
  flex-shrink: 0;
}

.lifecycle-step.step-done {
  background-color: var(--alias-color-background-success-surface, #ecfdf5);
  border-color: var(--alias-color-border-success, #5ee9b5);
  color: var(--alias-color-icon-success, #009966);
}

.lifecycle-step.step-done .lifecycle-dot {
  background-color: var(--alias-color-icon-success, #009966);
}

.lifecycle-step.step-active {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border-color: var(--alias-color-border-brand-subtle, #bddbfa);
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
}

.lifecycle-step.step-active .lifecycle-dot {
  background-color: var(--alias-color-background-brand-blue, #0b529c);
}

.lifecycle-step.step-error {
  background-color: var(--alias-color-background-error-surface, #fef2f2);
  border-color: var(--alias-color-border-error, #ffa2a2);
  color: var(--alias-color-icon-error, #e7000b);
}

.lifecycle-step.step-error .lifecycle-dot {
  background-color: var(--alias-color-icon-error, #e7000b);
}

.card-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.card-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.card-subtitle {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px 24px;
}

.detail-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.detail-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.detail-link-btn {
  border: none;
  background: transparent;
  padding: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
  cursor: pointer;
  text-align: left;
}

.detail-link-btn:hover {
  text-decoration: underline;
}

.alert-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.workspace-tabs-bar {
  display: flex;
  align-items: center;
}

.workspace-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.table-card-header {
  padding: 18px 24px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.header-action-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.inner-alert-pad {
  padding: 16px 24px 0;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  padding: var(--qmt-table-head-compact-padding-y, 8px) 16px;
  height: 36px;
  box-sizing: border-box;
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: var(--qmt-font-weight-semibold, 600);
  line-height: var(--qmt-font-line-height-xs, 18px);
  letter-spacing: 0;
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table td {
  padding: 14px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
}

.erp-row:last-child td {
  border-bottom: none;
}

.clickable-row {
  cursor: pointer;
}

.clickable-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.th-seq,
.td-seq {
  width: 48px;
  text-align: center;
  color: var(--alias-color-text-secondary, #404040);
}

.th-right,
.td-right {
  text-align: left;
}

.th-actions,
.td-actions {
  width: 64px;
  text-align: center;
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-muted {
  color: var(--alias-color-text-secondary, #404040);
}

.numeric-cell {
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--alias-color-text-secondary, #404040);
}

.sealed-mask {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
}

.empty-cell,
.empty-block {
  padding: 28px 24px;
  text-align: center;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.doc-check-cell {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.doc-check-pill-btn {
  border: none;
  background: transparent;
  padding: 0;
  cursor: pointer;
}

.doc-attach-ref {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.cell-withdraw-note {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-icon-error, #e7000b);
}

.clar-attach-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.clar-attach-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 6px;
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.opening-correction-note {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-icon-warning, #e17100);
}

/* Clarifications & Openings */
/* ═══ 2-COLUMN CLARIFICATION CHAT INTERFACE (RfqClarification 1:1) ═══ */
.clar-chat-shell {
  margin-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  min-height: 460px;
}

.clar-chat-sidebar {
  border-right: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.clar-sidebar-label {
  padding: 12px 10px 4px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0;
  color: var(--alias-color-text-tertiary, #737373);
}

.clar-thread-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.clar-thread-item:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.clar-thread-item.is-active {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border-color: var(--alias-color-border-brand-subtle, #bddbfa);
}

.clar-broadcast-avatar {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  background-color: var(--alias-color-background-accent-primary-surface-default, #faf5ff);
  border: 1px solid var(--alias-color-background-accent-primary-subtle-default, #e9d4ff);
  color: var(--alias-color-text-accent-primary-default, #8200db);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.clar-thread-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.clar-thread-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.clar-thread-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.clar-thread-count {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  flex-shrink: 0;
}

.clar-thread-preview {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.clar-chat-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.clar-chat-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 20px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.clar-chat-header-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.clar-chat-header-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.clar-chat-header-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.clar-chat-header-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.clar-chat-messages {
  flex: 1;
  padding: 18px 20px;
  background-color: var(--alias-color-background-primary, #fafafa);
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-height: 380px;
  overflow-y: auto;
}

.clar-chat-empty {
  margin: auto;
  text-align: center;
  padding: 36px 20px;
  max-width: 380px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.clar-empty-icon {
  color: var(--alias-color-text-tertiary, #737373);
  margin-bottom: 4px;
}

.clar-empty-title {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.clar-empty-sub {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 1.5;
  color: var(--alias-color-text-tertiary, #737373);
}

.clar-msg-row {
  display: flex;
  width: 100%;
}

.clar-msg-row--incoming {
  justify-content: flex-start;
}

.clar-msg-row--outgoing {
  justify-content: flex-end;
}

.clar-bubble {
  max-width: 82%;
  min-width: 280px;
  border-radius: 12px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transition: border-color 0.15s ease;
}

.clar-bubble--incoming {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.clar-bubble--incoming.is-targeted {
  border-color: var(--alias-color-brand-primary, #0b529c);
}

.clar-bubble--outgoing {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border-color: var(--alias-color-border-brand-subtle, #bddbfa);
}

.clar-bubble--outgoing.is-addendum {
  background-color: var(--alias-color-background-accent-primary-surface-default, #faf5ff);
  border-color: var(--alias-color-background-accent-primary-subtle-default, #e9d4ff);
}

.clar-bubble-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  flex-wrap: wrap;
}

.clar-bubble--outgoing .clar-bubble-head {
  border-bottom-color: rgba(11, 82, 156, 0.12);
}

.clar-bubble--outgoing.is-addendum .clar-bubble-head {
  border-bottom-color: rgba(130, 0, 219, 0.12);
}

.clar-bubble-head-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.clar-bubble-sender {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.clar-bubble-time {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.clar-bubble-body {
  margin: 0;
  padding: 12px 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.55;
  color: var(--alias-color-text-secondary, #404040);
}

.clar-bubble-footer {
  padding: 0 14px 10px;
  display: flex;
  justify-content: flex-end;
}

.clar-reply-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: none;
  background: transparent;
  padding: 2px 4px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-brand-primary, #0b529c);
  cursor: pointer;
}

.clar-reply-link:hover {
  text-decoration: underline;
}

.clar-composer {
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: 12px 16px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.clar-reply-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  border-left: 2px solid var(--alias-color-brand-primary, #0b529c);
  border-radius: 0 8px 8px 0;
  background-color: var(--alias-color-background-primary, #fafafa);
}

.clar-reply-banner-text {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.clar-reply-banner-icon {
  color: var(--alias-color-brand-primary, #0b529c);
  flex-shrink: 0;
}

.clar-reply-banner-label {
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  flex-shrink: 0;
}

.clar-reply-banner-quote {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.clar-reply-clear {
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  padding: 2px;
  display: inline-flex;
}

.clar-reply-clear:hover {
  color: var(--alias-color-text-secondary, #404040);
}

.clar-attach-input-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  background-color: var(--alias-color-background-primary, #fafafa);
}

.clar-attach-icon {
  color: var(--alias-color-text-tertiary, #737373);
  flex-shrink: 0;
}

.clar-attach-field {
  border: none;
  outline: none;
  background: transparent;
  width: 100%;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-secondary, #404040);
}

.clar-composer-input {
  width: 100%;
  resize: none;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  padding: 10px 14px;
  font-family: inherit;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.5;
  color: var(--alias-color-text-secondary, #404040);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  box-sizing: border-box;
  outline: none;
  transition: border-color 0.15s ease;
}

.clar-composer-input:focus {
  border-color: var(--alias-color-text-secondary, #404040);
}

.clar-composer-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.clar-composer-left {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.clar-tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.clar-tool-btn:hover,
.clar-tool-btn.is-active {
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-brand-primary, #0b529c);
}

@media (max-width: 860px) {
  .clar-chat-shell {
    grid-template-columns: 1fr;
  }
  .clar-chat-sidebar {
    border-right: none;
    border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  }
}

.opening-list {
  display: flex;
  flex-direction: column;
}

.opening-card {
  padding: 18px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.opening-card:last-child {
  border-bottom: none;
}

.opening-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.opening-head-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.opening-code {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.opening-meta {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.opening-minutes {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.55;
  color: var(--alias-color-text-secondary, #404040);
}

.modal-question-preview {
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.modal-question-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.modal-question-meta strong {
  color: var(--alias-color-text-secondary, #404040);
}

.modal-question-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.5;
  color: var(--alias-color-text-secondary, #404040);
}

/* Evaluation Stage Selector & Rubric */
.eval-stage-bar {
  padding: 14px 24px;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.eval-stage-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
  cursor: pointer;
}

.eval-stage-chip.active {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
}

.eval-chip-code {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.eval-meta-strip {
  padding: 12px 24px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-wrap: wrap;
  gap: 12px 24px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.eval-meta-strip strong {
  color: var(--alias-color-text-secondary, #404040);
}

.rubric-strip {
  padding: 16px 24px 20px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.rubric-strip-title {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-tertiary, #737373);
  text-transform: uppercase;
  letter-spacing: 0;
}

.rubric-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.rubric-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 10px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.rubric-chip-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.rubric-chip-meta {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Accordion Card */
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
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.header-chevron {
  color: var(--alias-color-text-tertiary, #737373);
}

.card-accordion-body {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.detail-description,
.detail-notes-sub {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.6;
  color: var(--alias-color-text-secondary, #404040);
}

/* Canonical Activity Log (Figma 10679:31692) */
.activity-log-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 8px;
}

.activity-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.activity-section-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.activity-empty-state {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-timeline {
  display: flex;
  flex-direction: column;
}

.activity-row {
  display: flex;
  align-items: stretch;
  gap: 14px;
}

.timeline-track {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 12px;
  flex-shrink: 0;
  padding-top: 8px;
}

.timeline-dot {
  width: 5px;
  height: 5px;
  border-radius: 9999px;
  background-color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.timeline-dot.latest {
  background-color: var(--alias-color-icon-secondary, #404040);
}

.timeline-line {
  width: 1px;
  flex: 1;
  min-height: 24px;
  margin-top: 8px;
  margin-bottom: 8px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
}

.activity-body {
  flex: 1;
  min-width: 0;
  padding-bottom: 18px;
}

.activity-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-inline-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-left: 10px;
  vertical-align: middle;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s ease;
}

.activity-row:hover .activity-inline-actions,
.activity-row:focus-within .activity-inline-actions {
  opacity: 1;
  pointer-events: auto;
}

.activity-text strong {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
}

.activity-footer {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.activity-time {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Modal Forms */
.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.modal-checkbox-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  padding-top: 4px;
}

@media (max-width: 960px) {
  .detail-grid-3,
  .award-meta-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .detail-grid-3,
  .award-meta-grid,
  .modal-grid-2,
  .modal-checkbox-pair {
    grid-template-columns: 1fr;
  }
}

/* ── Unified Top Hero Card + 2-Tab Stepper Workspace Styles (100% CSS Tokens) */
.rfq-top-card {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.rfq-top-header-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rfq-summary-metrics {
  display: flex;
  align-items: center;
  gap: 6px 16px;
  flex-wrap: wrap;
}

.hero-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 18px;
}

.hero-meta-label {
  color: var(--alias-color-text-tertiary, #737373);
  font-weight: 400;
}

.hero-meta-val {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.hero-meta-val--accent {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 600;
}

.hero-meta-sep {
  color: var(--alias-color-border-primary, #d4d4d4);
  font-size: var(--qmt-font-size-sm, 13px);
  user-select: none;
}

.rfq-top-tabs-row {
  display: flex;
  align-items: center;
}

.progress-tab-stack,
.details-tab-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

.context-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.stepper-workspace-card {
  display: flex;
  flex-direction: column;
  overflow: visible;
  border-radius: 16px;
}

.stepper-header-zone {
  padding: 20px 24px 16px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.completed-stage-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 24px;
  background-color: var(--alias-color-background-brand-blue-subtle, #f1f7fe);
  border-bottom: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  flex-wrap: wrap;
}

.completed-stage-text {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.stage-body {
  display: flex;
  flex-direction: column;
}

.stage-action-bar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px 16px;
  border-bottom: none;
  flex-wrap: wrap;
}

.stage-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  width: 100%;
}

.stage-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  gap: 12px;
  flex-wrap: wrap;
}

.stage-cta-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.readiness-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 24px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  flex-wrap: wrap;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.readiness-meta-item strong {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 600;
}

.readiness-meta-sep {
  color: var(--alias-color-border-primary, #d4d4d4);
}

.stage-response-bar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 24px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.stage-response-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.stage-response-label {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.stage-response-label strong {
  color: var(--alias-color-text-secondary, #404040);
  font-weight: 600;
}

.stage-response-meta {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.stage-progress-track {
  width: 100%;
  height: 7px;
  border-radius: 9999px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
  overflow: hidden;
}

.stage-progress-fill {
  height: 100%;
  border-radius: 9999px;
  background-color: var(--alias-color-background-brand-blue, #0b529c);
  transition: width 0.25s ease;
}

.stage-secondary-tabs {
  padding: 0 24px;
}

.stage-table-wrap {
  width: 100%;
  overflow-x: auto;
}

.stage-table-wrap--below-tabs {
  margin-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.stage-table-wrap--below-header {
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.erp-row--clickable {
  cursor: pointer;
}

.numeric-cell--brand {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
}

.stage-sub-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.stage-inner-divider-section {
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
}

.stage-inner-subhead {
  padding: 18px 24px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.subhead-title {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.subhead-desc {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.award-summary-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px 24px;
}

.award-summary-card {
  padding: 18px 20px;
  border-radius: 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.award-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.award-card-id {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.award-meta-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px 20px;
}

.award-justification {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.55;
  color: var(--alias-color-text-secondary, #404040);
}

.required-docs-ref-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.doc-ref-chips {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

/* ═══ CLICKABLE SUPPLIER ROWS, FLIPPED COMPLIANCE MATRIX & DETAIL DRAWER ═══ */
.erp-row--clickable {
  cursor: pointer;
  transition: background-color 0.14s ease;
}

.erp-row--clickable:hover td {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.doc-summary-inline {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  white-space: nowrap;
}

.doc-summary-inline--muted {
  color: var(--alias-color-text-tertiary, #737373);
}

.doc-summary-inline--success {
  color: var(--alias-color-text-success, #007a55);
}

.doc-summary-inline--warning {
  color: var(--alias-color-text-warning, #bb4d00);
}

.doc-summary-inline--error {
  color: var(--alias-color-text-error, #c10007);
}

.matrix-doc-th {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.matrix-th-knockout {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-error, #c10007);
  text-transform: none;
  letter-spacing: 0;
}

.matrix-th-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 400;
  color: var(--alias-color-text-tertiary, #737373);
  text-transform: none;
  letter-spacing: 0;
}

.doc-not-uploaded {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.doc-not-uploaded--missing {
  color: var(--alias-color-text-error, #c10007);
  font-weight: 500;
}

/* Right Slide-Over Supplier Dossier Drawer (680px Minimal Inspector-First) */
.supplier-drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1260;
  background-color: var(--alias-color-background-overlay, rgba(10, 13, 18, 0.36));
  backdrop-filter: blur(2px);
  display: flex;
  justify-content: flex-end;
  align-items: stretch;
}

.supplier-drawer-panel {
  width: 680px;
  max-width: 94vw;
  height: 100vh;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border-left: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  box-shadow: -10px 0 32px rgba(0, 0, 0, 0.08);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-family: var(--qmt-font-family-sans);
}

.supplier-drawer-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 22px 28px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  flex-shrink: 0;
}

.supplier-drawer-head-left {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.supplier-drawer-title-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.supplier-drawer-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.supplier-drawer-name {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 22px;
}

.supplier-drawer-sub {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  line-height: 18px;
}

.supplier-drawer-close {
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.supplier-drawer-close:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-secondary, #404040);
}

.supplier-drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 24px 28px 32px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Compact Acceptance Strip (Invited / Awaiting Bid Only) */
.drawer-accept-bar {
  padding: 12px 16px;
  border-radius: 12px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-primary, #fafafa);
}

.drawer-accept-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.drawer-accept-hint {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.drawer-action-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.drawer-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.drawer-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.drawer-section-title {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.drawer-section-meta {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Minimal Outline Compliance Document Cards */
.drawer-doc-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.drawer-doc-card {
  background: transparent;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 15px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.drawer-doc-card:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.drawer-doc-card.is-rejected {
  border-color: var(--alias-color-border-error, #ffa2a2);
}

.drawer-doc-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.drawer-doc-title-line {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}

.drawer-doc-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.drawer-doc-rule {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.drawer-doc-rule--knockout {
  color: var(--alias-color-text-error, #c10007);
  font-weight: 600;
}

.drawer-doc-unsubmitted {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}

.drawer-doc-unsubmitted.is-knockout-missing {
  color: var(--alias-color-text-error, #c10007);
  font-weight: 500;
}

.drawer-doc-subrow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.drawer-doc-desc {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 1.45;
  color: var(--alias-color-text-tertiary, #737373);
}

.drawer-file-link {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  border: none;
  background: transparent;
  padding: 0;
  text-align: left;
  cursor: pointer;
}

.drawer-file-icon {
  color: var(--alias-color-icon-brand, #0b529c);
  flex-shrink: 0;
}

.drawer-file-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.drawer-file-link:hover .drawer-file-name {
  text-decoration: underline;
}

.drawer-file-date {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  white-space: nowrap;
}

.drawer-subrow-links {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.drawer-doc-remark {
  padding: 8px 12px;
  border-radius: 8px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 1.45;
  color: var(--alias-color-text-secondary, #404040);
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
}

.drawer-doc-remark-by {
  color: var(--alias-color-text-tertiary, #737373);
}

.drawer-doc-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.drawer-waive-btn {
  margin-left: auto;
}

.drawer-inline-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.drawer-inline-form--flush {
  padding-top: 0;
  border-top: none;
}

.drawer-inline-form-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.drawer-mini-stepper-box {
  padding: 14px 16px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
}

.drawer-kv-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 18px;
}

.drawer-kv {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.drawer-kv--full {
  grid-column: 1 / -1;
}

.drawer-kv-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.drawer-kv-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  word-break: break-word;
}

.drawer-kv-val--brand {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
}

.drawer-inline-link {
  border: none;
  background: transparent;
  padding: 0;
  text-align: left;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
  cursor: pointer;
}

.drawer-inline-link:hover {
  text-decoration: underline;
}

.drawer-minutes-body {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.55;
  color: var(--alias-color-text-secondary, #404040);
  white-space: pre-wrap;
}

.drawer-env-row {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition: background-color 0.14s ease, border-color 0.14s ease;
}

.drawer-env-row:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.opening-card-title-line {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
}

.opening-card-env {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

.opening-card-corr {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-warning, #bb4d00);
}

.drawer-quorum-list {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  overflow: hidden;
}

.drawer-quorum-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.drawer-quorum-row:last-child {
  border-bottom: none;
}

.drawer-quorum-left {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.drawer-quorum-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.drawer-quorum-role {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  text-transform: capitalize;
}

.drawer-quorum-right {
  flex-shrink: 0;
}

/* Stage 4 Bidder Scoring Drawer (Minimalist All-in-One Sliders) */
.score-nav-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.score-live-readout {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.score-live-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.score-live-value {
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-variant-numeric: tabular-nums;
}

.score-live-value.is-error {
  color: var(--alias-color-text-error, #c10007);
}

.score-pager {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.score-pager-count {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
  min-width: 44px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.drawer-doc-card--sealed {
  background-color: var(--alias-color-background-primary, #fafafa);
  border-style: dashed;
}

.score-pts-value {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
  white-space: nowrap;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
}

.score-pts-value.is-muted {
  color: var(--alias-color-text-tertiary, #737373);
  font-weight: 500;
}

.score-pts-value.is-error {
  color: var(--alias-color-text-error, #c10007);
}

.score-passfail-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.score-slider-row {
  display: flex;
  align-items: center;
  gap: 14px;
}

.score-range-input {
  flex: 1;
  min-width: 0;
  height: 6px;
  accent-color: var(--alias-color-brand-blue-primary, #0b529c);
  cursor: pointer;
}

.score-num-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.score-num-field {
  width: 84px;
}

.score-num-max {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  font-variant-numeric: tabular-nums;
}

.score-lines-list {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  overflow: hidden;
}

.score-line-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.score-line-row:last-child {
  border-bottom: none;
}

.score-line-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.score-line-desc {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.score-line-meta {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.score-line-spec {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.score-line-spec-lbl {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.drawer-footer-bar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: var(--qmt-modal-footer-padding, 12px 24px);
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  flex-shrink: 0;
}

@media (max-width: 768px) {
  .rfq-top-card {
    padding: 16px;
    gap: 12px;
  }

  .rfq-stepper-inline-wrap {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    padding-bottom: 4px;
  }

  .rfq-stepper-actions {
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    padding: 12px 14px;
  }

  .stepper-header-zone,
  .stage-action-bar,
  .readiness-strip,
  .stage-response-bar,
  .completed-stage-banner {
    padding: 14px 16px;
  }

  .stage-secondary-tabs {
    padding: 0 16px;
  }

  .drawer-footer-bar {
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom, 0px));
    flex-wrap: wrap;
  }
}
</style>
