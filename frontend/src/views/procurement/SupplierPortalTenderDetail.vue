<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  MessageSquare, Megaphone, Upload, Lock, Award, Paperclip, Ban, Send, ShieldCheck, ArrowRight
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseBadge, { type BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import BaseStepper, { type BaseStepperItem } from '../../components/common/workflow/BaseStepper.vue';
import UnderlineTabs, { type UnderlineTabItem } from '../../components/common/navigation/UnderlineTabs.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import DynamicSubTable, { type DynamicTableColumn } from '../../components/common/tables/DynamicSubTable.vue';
import FormCheckbox from '../../components/common/forms/FormCheckbox.vue';
import FormFileUpload from '../../components/common/forms/FormFileUpload.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import FormTextarea from '../../components/common/forms/FormTextarea.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import {
  activePortalSupplierId as numericPortalSupplierId,
  activePortalSupplier,
  setActivePortalSupplierById
} from './supplierPortalData';
import {
  getEntityLabel,
  getCategoryLabel,
  getMethodLabel,
  getLocationLabel,
  currencyOptions,
  productOptions,
  formatMoney
} from './purchaseRequisitionData';
import {
  rfqSuppliersStore,
  rfqSupplierDocumentsStore,
  rfqClarificationsStore,
  bidSubmissionsStore,
  supplierQuotationsStore,
  supplierQuotationLinesStore,
  sourcingActivityLogsStore,
  activePortalSupplierId,
  sourcingSupplierOptions,
  bidEnvelopeTypeOptions,
  incotermOptions,
  taxRateOptions,
  brandOptions,
  countryOptions,
  type BidEnvelopeType,
  type Incoterm,
  getRfqById,
  isPastClosing,
  getRfqTenderDetail,
  getRfqLines,
  getRfqCriteria,
  getCriterionById,
  getRfqRequiredDocs,
  getRfqStatusLabel,
  getRfqStatusColor,
  getScoringMethodLabel,
  getRequiredDocTypeLabel,
  getDocReviewLabel,
  getDocReviewColor,
  getBidEnvelopeLabel,
  getBidEnvelopeColor,
  getBidSubmissionStatusLabel,
  getBidSubmissionStatusColor,
  getQuotationStatusLabel,
  getQuotationStatusColor,
  generateSubmissionNumber,
  generateQuotationNumber
} from './sourcingData';

const route = useRoute();
const { toast } = useToast();

const rfqId = computed(() => Number(route.params.id));
const rfq = computed(() => getRfqById(rfqId.value));
const tenderDetail = computed(() => getRfqTenderDetail(rfqId.value));
const lines = computed(() => getRfqLines(rfqId.value));
const criteria = computed(() => getRfqCriteria(rfqId.value));
const requiredDocs = computed(() => getRfqRequiredDocs(rfqId.value));

const activeSupplier = computed(
  () => sourcingSupplierOptions.find((s) => s.value === activePortalSupplierId.value) ?? sourcingSupplierOptions[0]
);

// Only THIS supplier's invitation record
const myRfqSupplier = computed(
  () =>
    rfqSuppliersStore.value.find(
      (s) => s.rfq_id === rfqId.value && s.supplier_id === activePortalSupplierId.value
    ) ?? null
);

// Strict visibility check: internal drafts never visible on portal
const isAccessibleOnPortal = computed(() => {
  if (!rfq.value) return false;
  if (['draft', 'approved'].includes(rfq.value.rfq_status_lookup_value_id)) return false;
  return !!myRfqSupplier.value || rfq.value.is_public;
});

const isBiddingOpen = computed(
  () =>
    ['issued', 'open'].includes(rfq.value?.rfq_status_lookup_value_id ?? '') &&
    !isPastClosing(rfq.value?.closing_at)
);

const todayIso = () => new Date().toISOString().split('T')[0];
const nowStamp = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

watch(
  () => route.params.supplierId,
  (rawId) => {
    const parsed = Number(rawId);
    if (Number.isFinite(parsed) && parsed > 0) {
      setActivePortalSupplierById(parsed);
    }
  },
  { immediate: true }
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Supplier Portal', to: '/procurement/supplier-portal' },
  {
    label: activePortalSupplier.value?.legal_name ?? activeSupplier.value.label,
    to: `/procurement/supplier-portal/${numericPortalSupplierId.value}?tab=bidding`
  },
  { label: rfq.value?.title ?? 'Tender Workspace' }
]);

// Strictly THIS supplier's documents, bids, quotations, and visible clarifications
const getMyDocRecord = (reqDocId: number) =>
  myRfqSupplier.value
    ? rfqSupplierDocumentsStore.value.find(
        (d) => d.rfq_supplier_id === myRfqSupplier.value!.id && d.rfq_required_document_id === reqDocId
      ) ?? null
    : null;

const myEnvelopes = computed(() =>
  myRfqSupplier.value
    ? bidSubmissionsStore.value.filter(
        (b) => b.rfq_id === rfqId.value && b.rfq_supplier_id === myRfqSupplier.value!.id
      )
    : []
);

const activeEnvelopes = computed(() =>
  myEnvelopes.value.filter((b) => b.bid_submission_status_lookup_value_id !== 'withdrawn')
);

const myQuotation = computed(() =>
  myRfqSupplier.value
    ? supplierQuotationsStore.value.find(
        (q) => q.rfq_id === rfqId.value && q.rfq_supplier_id === myRfqSupplier.value!.id
      ) ?? null
    : null
);

const myQuotationLines = computed(() =>
  myQuotation.value
    ? supplierQuotationLinesStore.value.filter((l) => l.supplier_quotation_id === myQuotation.value!.id)
    : []
);

// Only published clarifications/addenda + THIS supplier's own pending questions (never other bidders' drafts)
const visibleClarifications = computed(() =>
  rfqClarificationsStore.value
    .filter((c) => {
      if (c.rfq_id !== rfqId.value) return false;
      const isMine = myRfqSupplier.value !== null && c.rfq_supplier_id === myRfqSupplier.value.id;
      return c.is_published || isMine;
    })
    .sort((a, b) => a.sequence_number - b.sequence_number)
);

const hasSubmittedBid = computed(() => activeEnvelopes.value.length > 0 || !!myQuotation.value);

const participationBadge = computed<{ label: string; color: BadgeColor }>(() => {
  if (myRfqSupplier.value?.rfq_supplier_status_lookup_value_id === 'declined') {
    return { label: 'Declined', color: 'warning' };
  }
  if (myRfqSupplier.value?.rfq_supplier_status_lookup_value_id === 'disqualified') {
    return { label: 'Non-Responsive', color: 'error' };
  }
  if (myQuotation.value && ['awarded', 'partially_awarded'].includes(myQuotation.value.quotation_status_lookup_value_id)) {
    return { label: 'Awarded', color: 'success' };
  }
  if (hasSubmittedBid.value) {
    return { label: 'Bid Submitted', color: 'success' };
  }
  if (myRfqSupplier.value?.acknowledged_at) {
    return { label: 'Acknowledged', color: 'primary' };
  }
  if (myRfqSupplier.value) {
    return { label: 'Invited', color: 'indigo' };
  }
  return { label: 'Public Notice', color: 'blue' };
});

// ─── Top Tabs + 4-Stage Supplier Stepper ─────────────────────────────────────
const activeMainTab = ref<'progress' | 'specs'>('progress');
const mainTabs: BaseTabItem<'progress' | 'specs'>[] = [
  { id: 'progress', label: 'Bidding Progress' },
  { id: 'specs', label: 'Tender Specifications' }
];

type SupplierStage = 'invitation' | 'clarifications' | 'submission' | 'outcome';

const currentLiveStage = computed<SupplierStage>(() => {
  const st = rfq.value?.rfq_status_lookup_value_id ?? 'issued';
  if (['closed', 'under_evaluation', 'awarded', 'cancelled', 'failed'].includes(st)) return 'outcome';
  if (hasSubmittedBid.value) return 'submission';
  if (myRfqSupplier.value?.acknowledged_at) return 'clarifications';
  return 'invitation';
});

const inspectedStage = ref<SupplierStage>(currentLiveStage.value);
const stage3SubTab = ref<'offer' | 'docs'>('offer');
watch(
  [rfqId, activePortalSupplierId, currentLiveStage, () => route.query.view],
  () => {
    const viewParam = String(route.query.view || '').trim();
    if (viewParam === 'clarifications' && (myRfqSupplier.value?.acknowledged_at || currentLiveStage.value !== 'invitation')) {
      inspectedStage.value = 'clarifications';
      return;
    }
    if (viewParam === 'docs' && myRfqSupplier.value?.acknowledged_at) {
      inspectedStage.value = 'submission';
      stage3SubTab.value = 'docs';
      return;
    }
    if (viewParam === 'submission' && myRfqSupplier.value?.acknowledged_at) {
      inspectedStage.value = 'submission';
      stage3SubTab.value = 'offer';
      return;
    }
    stage3SubTab.value = 'offer';
    inspectedStage.value = currentLiveStage.value;
  },
  { immediate: true }
);

const stageOrder: SupplierStage[] = ['invitation', 'clarifications', 'submission', 'outcome'];

const stepperItems = computed<BaseStepperItem<SupplierStage>[]>(() => {
  const liveIdx = stageOrder.indexOf(currentLiveStage.value);
  const declined = myRfqSupplier.value?.rfq_supplier_status_lookup_value_id === 'declined';
  const defs: { id: SupplierStage; label: string; lockReason: string }[] = [
    { id: 'invitation', label: 'Invitation', lockReason: '' },
    { id: 'clarifications', label: 'Clarifications', lockReason: 'Acknowledge invitation first to ask questions and read addenda' },
    { id: 'submission', label: 'Submission', lockReason: 'Acknowledge invitation before uploading documents or submitting a bid' },
    { id: 'outcome', label: 'Outcome', lockReason: 'Available once bidding closes' }
  ];

  return defs.map((d, idx) => {
    const isPast = idx < liveIdx;
    const isCurrent = idx === liveIdx;
    const isAwardedFinal =
      d.id === 'outcome' &&
      currentLiveStage.value === 'outcome' &&
      rfq.value?.rfq_status_lookup_value_id === 'awarded';
    const unlockedByAck = !!myRfqSupplier.value?.acknowledged_at && idx <= 2;
    const unlocked = isPast || isCurrent || unlockedByAck || d.id === 'invitation';

    const state: BaseStepperItem<SupplierStage>['state'] =
      declined && idx > 0
        ? 'error'
        : isPast || isAwardedFinal
          ? 'done'
          : isCurrent
            ? 'active'
            : 'queued';

    return {
      id: d.id,
      label: d.label,
      state,
      disabled: !unlocked,
      tooltip: !unlocked ? d.lockReason : undefined
    };
  });
});

// Secondary Sub-Tabs inside Stage 1 & Stage 2
const stage1SubTab = ref<'lines' | 'criteria' | 'terms'>('lines');
const stage1SubTabs = computed<UnderlineTabItem<'lines' | 'criteria' | 'terms'>[]>(() => [
  { id: 'lines', label: 'RFQ Lines', count: lines.value.length },
  { id: 'criteria', label: 'Evaluation Criteria', count: criteria.value.length },
  { id: 'terms', label: 'Tender Terms & Rules' }
]);

const uploadedPortalDocsCount = computed(() =>
  requiredDocs.value.filter((req) => Boolean(getMyDocRecord(req.id)?.document_attachment_id)).length
);

const pendingPortalDocsCount = computed(() =>
  requiredDocs.value.filter((req) => {
    const rec = getMyDocRecord(req.id);
    if (req.is_mandatory && !rec?.document_attachment_id) return true;
    return rec?.review_result_lookup_value_id === 'non_compliant';
  }).length
);

// ─── Clarification chat (mirrors the RFQ clarification chat workspace) ───────
const chatChannel = ref<'mine' | 'broadcast'>('mine');
const chatThreads = computed(() => {
  const mineId = myRfqSupplier.value?.id ?? null;
  return {
    mine: visibleClarifications.value.filter((c) => mineId !== null && c.rfq_supplier_id === mineId),
    broadcast: visibleClarifications.value.filter((c) => c.is_published && !(mineId !== null && c.rfq_supplier_id === mineId))
  };
});
const activeChatMessages = computed(() => (chatChannel.value === 'mine' ? chatThreads.value.mine : chatThreads.value.broadcast));
const unansweredMineCount = computed(() => chatThreads.value.mine.filter((c) => !c.answer.trim()).length);
const lastBroadcastPreview = computed(() => {
  const list = chatThreads.value.broadcast;
  const last = list[list.length - 1];
  return last ? last.answer || last.question : 'Official addenda and published answers';
});
const lastMinePreview = computed(() => {
  const list = chatThreads.value.mine;
  const last = list[list.length - 1];
  return last ? last.question : 'Ask the buyer a question about this tender';
});

// Secondary Sub-Tabs inside Stage 3 (Submission: Quotation / Envelopes + Required Documents)
const stage3SubTabs = computed<UnderlineTabItem<'offer' | 'docs'>[]>(() => [
  {
    id: 'offer',
    label: tenderDetail.value?.is_sealed ? 'Sealed Envelopes' : 'Quotation',
    count: tenderDetail.value?.is_sealed ? activeEnvelopes.value.length : myQuotation.value ? 1 : quoteLines.value.length
  },
  {
    id: 'docs',
    label: 'Required Documents',
    count: `${uploadedPortalDocsCount.value}/${requiredDocs.value.length}`,
    countColor: pendingPortalDocsCount.value > 0 ? 'warning' : undefined
  }
]);

const getLineRefLabel = (rfqLineId: number | null) => {
  if (!rfqLineId) return '';
  const line = lines.value.find((l) => l.id === rfqLineId);
  return line ? `Line #${line.line_number} · ${line.description}` : `Line #${rfqLineId}`;
};

const rfqLineSelectOptions = computed(() => [
  { value: '', label: 'Whole Tender / General Question' },
  ...lines.value.map((l) => ({
    value: String(l.id),
    label: `Line #${l.line_number} — ${l.description}`
  }))
]);

// ─── Stage 1 Actions: Acknowledge / Decline Invitation ───────────────────────
const ensureSupplierRecord = () => {
  if (myRfqSupplier.value) return myRfqSupplier.value;
  if (!rfq.value) return null;
  const created = {
    id: Date.now(),
    uuid: `rs-${Date.now()}`,
    rfq_id: rfq.value.id,
    supplier_id: activeSupplier.value.value,
    contact_party_id: activeSupplier.value.contact,
    supplier_qualification_id: activeSupplier.value.qualId,
    invitation_method_lookup_value_id: 'portal' as const,
    invited_at: todayIso(),
    acknowledged_at: null,
    responded_at: null,
    declined_at: null,
    decline_reason: '',
    qualification_verified_at: todayIso(),
    document_fee_reference: null,
    outcome_notified_at: null,
    rfq_supplier_status_lookup_value_id: 'invited' as const,
    state: 'active' as const
  };
  rfqSuppliersStore.value.push(created);
  return created;
};

const acknowledgeInvitation = () => {
  const rs = ensureSupplierRecord();
  if (!rs || !rfq.value) return;
  rs.acknowledged_at = todayIso();
  if (rs.rfq_supplier_status_lookup_value_id === 'invited') {
    rs.rfq_supplier_status_lookup_value_id = 'acknowledged';
  }
  sourcingActivityLogsStore.value.unshift({
    id: Date.now(),
    entityType: 'rfq',
    entityId: rfq.value.id,
    actor: `${activeSupplier.value.label} (Portal)`,
    action: `acknowledged invitation for ${rfq.value.rfq_number}.`,
    timestamp: formatDisplayDate(todayIso())
  });
  inspectedStage.value = 'clarifications';
  toast.success('Invitation acknowledged. You can now ask questions, upload documents, and submit your bid.');
};

const showDeclineModal = ref(false);
const declineReason = ref('');
const confirmDecline = () => {
  if (!declineReason.value.trim()) {
    toast.error('Please state a reason for declining this invitation.');
    return;
  }
  const rs = ensureSupplierRecord();
  if (!rs || !rfq.value) return;
  rs.declined_at = todayIso();
  rs.decline_reason = declineReason.value.trim();
  rs.rfq_supplier_status_lookup_value_id = 'declined';
  showDeclineModal.value = false;
  toast.warning('Invitation declined. The buyer has been notified.');
};

// ─── Stage 2A Action: Supplier Ask Question Modal (ONLY Question input!) ─────
const showAskModal = ref(false);
const askForm = ref({
  rfq_line_id: '',
  question: ''
});

const openAskModal = () => {
  askForm.value = { rfq_line_id: '', question: '' };
  showAskModal.value = true;
};

const submitSupplierQuestion = () => {
  if (!rfq.value) return;
  if (!askForm.value.question.trim()) {
    toast.error('Please enter your question before submitting.');
    return;
  }
  const rs = ensureSupplierRecord();
  if (!rs) return;
  if (!rs.acknowledged_at) {
    rs.acknowledged_at = todayIso();
    if (rs.rfq_supplier_status_lookup_value_id === 'invited') {
      rs.rfq_supplier_status_lookup_value_id = 'acknowledged';
    }
  }
  const existingForRfq = rfqClarificationsStore.value.filter((c) => c.rfq_id === rfq.value!.id);
  const nextSeq = existingForRfq.reduce((m, c) => Math.max(m, c.sequence_number), 0) + 1;
  rfqClarificationsStore.value.push({
    id: Date.now(),
    uuid: `clr-${Date.now()}`,
    rfq_id: rfq.value.id,
    sequence_number: nextSeq,
    rfq_supplier_id: rs.id,
    rfq_line_id: askForm.value.rfq_line_id ? Number(askForm.value.rfq_line_id) : null,
    question: askForm.value.question.trim(),
    answer: '',
    is_published: false,
    is_addendum: false,
    asked_at: todayIso(),
    answered_at: null,
    published_at: null,
    document_attachment_id: null,
    answered_by: null,
    state: 'active'
  });
  sourcingActivityLogsStore.value.unshift({
    id: Date.now() + 1,
    entityType: 'rfq',
    entityId: rfq.value.id,
    actor: `${activeSupplier.value.label} (Portal)`,
    action: `submitted Clarification Question #${nextSeq} via Supplier Portal.`,
    timestamp: formatDisplayDate(todayIso())
  });
  askForm.value = { rfq_line_id: '', question: '' };
  chatChannel.value = 'mine';
  showAskModal.value = false;
  toast.success(`Question #${nextSeq} submitted to the buyer. You will see the response once published.`);
};

// ─── Stage 2B Action: Supplier Upload Required Document ──────────────────────
const showUploadDocModal = ref(false);
const uploadDocTargetId = ref<number | null>(null);
const uploadDocForm = ref({
  document_attachment_id: '',
  note: ''
});

const uploadDocLabel = computed(() => {
  const doc = requiredDocs.value.find((d) => d.id === uploadDocTargetId.value);
  return doc ? getRequiredDocTypeLabel(doc.document_type_lookup_value_id) : '';
});

const openUploadDocModal = (reqDocId: number) => {
  uploadDocTargetId.value = reqDocId;
  const existing = getMyDocRecord(reqDocId);
  uploadDocForm.value = {
    document_attachment_id: existing?.document_attachment_id || '',
    note: ''
  };
  showUploadDocModal.value = true;
};

const submitSupplierDocument = () => {
  if (!uploadDocTargetId.value) return;
  if (!uploadDocForm.value.document_attachment_id.trim()) {
    toast.error('Please enter or select a document file reference.');
    return;
  }
  const rs = ensureSupplierRecord();
  if (!rs) return;
  const existing = getMyDocRecord(uploadDocTargetId.value);
  if (existing) {
    existing.document_attachment_id = uploadDocForm.value.document_attachment_id.trim();
    existing.submitted_at = todayIso();
    existing.review_result_lookup_value_id = 'pending';
  } else {
    rfqSupplierDocumentsStore.value.push({
      id: Date.now(),
      uuid: `rsd-${Date.now()}`,
      rfq_supplier_id: rs.id,
      rfq_required_document_id: uploadDocTargetId.value,
      submitted_at: todayIso(),
      review_result_lookup_value_id: 'pending',
      remark: '',
      document_attachment_id: uploadDocForm.value.document_attachment_id.trim(),
      checked_by: null,
      state: 'active'
    });
  }
  showUploadDocModal.value = false;
  toast.success(`${uploadDocLabel.value} uploaded and submitted for compliance check.`);
};

// ─── Stage 3A Action: Submit Sealed Envelope (Sealed Tenders) ────────────────
const showEnvelopeModal = ref(false);
const envelopeForm = ref({
  envelope_type_lookup_value_id: 'single' as BidEnvelopeType,
  currency_id: 'ETB',
  document_id: '',
  read_out_discount: ''
});

const openEnvelopeModal = (envType?: BidEnvelopeType) => {
  envelopeForm.value = {
    envelope_type_lookup_value_id:
      envType ?? (tenderDetail.value?.is_two_envelope ? 'technical' : 'single'),
    currency_id: rfq.value?.currency_id ?? 'ETB',
    document_id: '',
    read_out_discount: ''
  };
  showEnvelopeModal.value = true;
};

const submitSealedEnvelope = () => {
  if (!rfq.value) return;
  // Re-checked on submit: the page may have stayed open past the deadline
  if (isPastClosing(rfq.value.closing_at)) {
    toast.error('The closing date has passed. Envelopes can no longer be submitted.');
    return;
  }
  const rs = ensureSupplierRecord();
  if (!rs) return;
  const alreadyExists = activeEnvelopes.value.some(
    (b) => b.envelope_type_lookup_value_id === envelopeForm.value.envelope_type_lookup_value_id
  );
  if (alreadyExists) {
    toast.warning('You already have an active sealed envelope of this type. Withdraw it first to replace.');
    return;
  }
  const subNo = generateSubmissionNumber();
  const hash = `SHA256-${Math.random().toString(16).slice(2, 8).toUpperCase()}`;
  bidSubmissionsStore.value.push({
    id: Date.now(),
    uuid: `bs-${Date.now()}`,
    rfq_id: rfq.value.id,
    rfq_supplier_id: rs.id,
    bid_opening_id: null,
    submission_number: subNo,
    envelope_type_lookup_value_id: envelopeForm.value.envelope_type_lookup_value_id,
    received_at: nowStamp(),
    late_acceptance_reason: '',
    envelope_seal_reference: hash,
    read_out_amount: null,
    currency_id:
      envelopeForm.value.envelope_type_lookup_value_id === 'technical'
        ? null
        : envelopeForm.value.currency_id,
    read_out_discount: envelopeForm.value.read_out_discount.trim(),
    withdrawn_at: null,
    withdrawal_reason: '',
    document_id: envelopeForm.value.document_id.trim() || `DOC-${subNo}`,
    received_by: `${activeSupplier.value.contact} (Portal)`,
    bid_submission_status_lookup_value_id: 'received',
    state: 'active'
  });
  rs.acknowledged_at = rs.acknowledged_at || todayIso();
  rs.responded_at = todayIso();
  rs.rfq_supplier_status_lookup_value_id = 'responded';
  if (rfq.value.rfq_status_lookup_value_id === 'issued') {
    rfq.value.rfq_status_lookup_value_id = 'open';
  }
  sourcingActivityLogsStore.value.unshift({
    id: Date.now() + 2,
    entityType: 'rfq',
    entityId: rfq.value.id,
    actor: `${activeSupplier.value.label} (Portal)`,
    action: `submitted sealed ${getBidEnvelopeLabel(envelopeForm.value.envelope_type_lookup_value_id)} ${subNo} (${hash}).`,
    timestamp: formatDisplayDate(todayIso())
  });
  showEnvelopeModal.value = false;
  toast.success(`Sealed envelope ${subNo} submitted and cryptographically locked until opening.`);
};

const showWithdrawModal = ref(false);
const withdrawTarget = ref<(typeof myEnvelopes.value)[number] | null>(null);
const withdrawReason = ref('');

const openWithdrawModal = (env: (typeof myEnvelopes.value)[number]) => {
  withdrawTarget.value = env;
  withdrawReason.value = '';
  showWithdrawModal.value = true;
};

const confirmWithdraw = () => {
  if (!withdrawTarget.value) return;
  if (!withdrawReason.value.trim()) {
    toast.error('Please enter a withdrawal reason.');
    return;
  }
  withdrawTarget.value.bid_submission_status_lookup_value_id = 'withdrawn';
  withdrawTarget.value.withdrawn_at = nowStamp();
  withdrawTarget.value.withdrawal_reason = withdrawReason.value.trim();
  showWithdrawModal.value = false;
  toast.warning(`Envelope ${withdrawTarget.value.submission_number} withdrawn.`);
};

// ─── Stage 3B Action: Direct Quotation Entry (Unsealed RFQs — DynamicSubTable + RFQ rule gating) ─
interface PortalQuoteLineDraft {
  id: number;
  rfq_line_id: string;
  supplier_item_code: string;
  description: string;
  quoted_quantity: number;
  unit_price: number;
  discount_percent: number;
  tax_rate_id: string;
  lead_time_days: string;
  is_alternative: boolean;
  deviation_note: string;
  brand_offered_id: string;
  country_of_origin_id: string;
  product_id: string | null;
  measurement_id: string | null;
  line_total_display: string;
  _lastRfqLineId?: string;
  _wasAlternative?: boolean;
}

const allowsPartialBid = computed(() => Boolean(rfq.value?.allows_partial_bid));
const allowsAlternativeOffer = computed(() => Boolean(rfq.value?.allows_alternative_offer));

const quoteForm = ref({
  supplier_reference: '',
  currency_id: 'ETB',
  incoterm_lookup_value_id: 'ddp' as Incoterm,
  lead_time_days: 14,
  freight_amount: 0,
  other_charges: 0,
  is_alternative_offer: false,
  warranty_terms: '',
  delivery_terms: ''
});
const quoteLines = ref<PortalQuoteLineDraft[]>([]);
const quoteValidationError = ref('');

const getRfqLineById = (lineId: string | number | null | undefined) =>
  lineId ? lines.value.find((l) => String(l.id) === String(lineId)) ?? null : null;

const quoteRfqLineOptions = computed(() =>
  lines.value.map((l) => ({
    value: String(l.id),
    label: `Line ${l.line_number} ${l.description} (${l.quantity} ${l.measurement_id || 'pcs'}${l.allows_partial_quantity ? ', partial ok' : ''})`
  }))
);

const quotedRfqLineIds = computed(
  () => new Set(quoteLines.value.map((r) => String(r.rfq_line_id)).filter(Boolean))
);

const unquotedRfqLines = computed(() =>
  lines.value.filter((l) => !quotedRfqLineIds.value.has(String(l.id)))
);

const isQuoteQtyLocked = (row: Record<string, any>): boolean => {
  const src = getRfqLineById(row.rfq_line_id);
  return src ? !src.allows_partial_quantity : false;
};

const isQuoteLineSelectorLocked = (row: Record<string, any>): boolean =>
  !allowsPartialBid.value && !allowsAlternativeOffer.value && Boolean(row.rfq_line_id);

const getRowQuoteLineOptions = (row: Record<string, any>) => {
  if (allowsAlternativeOffer.value) return quoteRfqLineOptions.value;
  const currentId = String(row.rfq_line_id || '');
  return quoteRfqLineOptions.value.filter(
    (opt) => opt.value === currentId || !quotedRfqLineIds.value.has(opt.value)
  );
};

const canAddQuoteRow = computed(() => allowsAlternativeOffer.value || unquotedRfqLines.value.length > 0);
const canDeleteQuoteRow = computed(() => {
  if (allowsPartialBid.value) return quoteLines.value.length > 1;
  return allowsAlternativeOffer.value && quoteLines.value.length > lines.value.length;
});
const canDuplicateQuoteRow = computed(() => allowsAlternativeOffer.value);

const rfqRulesSummary = computed(() => {
  if (!rfq.value) return '';
  const parts: string[] = [
    allowsPartialBid.value ? 'Partial bid allowed (you may omit lines)' : 'All RFQ lines required',
    lines.value.some((l) => l.allows_partial_quantity)
      ? lines.value.every((l) => l.allows_partial_quantity)
        ? 'Partial quantity editable on all lines'
        : 'Partial quantity enabled per line'
      : 'Full line quantities locked',
    allowsAlternativeOffer.value
      ? 'Alternative and variant offers allowed (toggle Alternative to substitute or click Add Row for a variant)'
      : 'Exact specification required (no alternatives)'
  ];
  return parts.join(' · ');
});

const computeQuoteLineDiscount = (r: PortalQuoteLineDraft) => {
  const gross = Number(r.quoted_quantity || 0) * Number(r.unit_price || 0);
  return (gross * Math.min(100, Math.max(0, Number(r.discount_percent || 0)))) / 100;
};

const computeQuoteLineTax = (r: PortalQuoteLineDraft) => {
  const net = Number(r.quoted_quantity || 0) * Number(r.unit_price || 0) - computeQuoteLineDiscount(r);
  const tr = taxRateOptions.find((t) => t.value === r.tax_rate_id);
  const rate = tr && 'rate' in tr ? Number(tr.rate) : 0;
  return net * rate;
};

const computeQuoteLineTotal = (r: PortalQuoteLineDraft) =>
  Math.max(0, Number(r.quoted_quantity || 0) * Number(r.unit_price || 0) - computeQuoteLineDiscount(r) + computeQuoteLineTax(r));

const seedQuoteLines = () => {
  const cur = rfq.value?.currency_id ?? 'ETB';
  quoteForm.value.currency_id = cur;
  quoteForm.value.is_alternative_offer = false;
  quoteForm.value.freight_amount = 0;
  quoteForm.value.other_charges = 0;
  quoteValidationError.value = '';
  quoteLines.value = lines.value.map((l, idx) => ({
    id: Date.now() + idx + 1,
    rfq_line_id: String(l.id),
    supplier_item_code: '',
    description: l.description,
    quoted_quantity: l.quantity,
    unit_price: 0,
    discount_percent: 0,
    tax_rate_id: '',
    lead_time_days: String(quoteForm.value.lead_time_days || 14),
    is_alternative: false,
    deviation_note: '',
    brand_offered_id: '',
    country_of_origin_id: 'ET',
    product_id: l.product_id,
    measurement_id: l.measurement_id,
    line_total_display: formatMoney(0, cur),
    _lastRfqLineId: String(l.id),
    _wasAlternative: false
  }));
};

const createQuoteLineRow = (): PortalQuoteLineDraft => {
  const nextLine = unquotedRfqLines.value[0] ?? lines.value[0] ?? null;
  const isVariant = unquotedRfqLines.value.length === 0 && allowsAlternativeOffer.value;
  const cur = quoteForm.value.currency_id || rfq.value?.currency_id || 'ETB';
  return {
    id: Date.now() + Math.floor(Math.random() * 10000),
    rfq_line_id: nextLine ? String(nextLine.id) : '',
    supplier_item_code: '',
    description: nextLine ? (isVariant ? `${nextLine.description} (Alternative)` : nextLine.description) : '',
    quoted_quantity: nextLine?.quantity ?? 1,
    unit_price: 0,
    discount_percent: 0,
    tax_rate_id: '',
    lead_time_days: String(quoteForm.value.lead_time_days || 14),
    is_alternative: isVariant,
    deviation_note: '',
    brand_offered_id: '',
    country_of_origin_id: 'ET',
    product_id: nextLine?.product_id ?? null,
    measurement_id: nextLine?.measurement_id ?? 'pcs',
    line_total_display: formatMoney(0, cur),
    _lastRfqLineId: nextLine ? String(nextLine.id) : '',
    _wasAlternative: isVariant
  };
};

watch([rfqId, lines], () => seedQuoteLines(), { immediate: true });

watch(
  [quoteLines, () => quoteForm.value.currency_id],
  () => {
    const cur = quoteForm.value.currency_id || 'ETB';
    quoteLines.value.forEach((row) => {
      const src = getRfqLineById(row.rfq_line_id);
      if (src) {
        if (row._lastRfqLineId !== String(src.id)) {
          row.description = row.is_alternative ? `${src.description} (Alternative)` : src.description;
          row.product_id = src.product_id;
          row.measurement_id = src.measurement_id;
          row.quoted_quantity = src.quantity;
          row._lastRfqLineId = String(src.id);
        }
        if (!src.allows_partial_quantity && Number(row.quoted_quantity) !== Number(src.quantity)) {
          row.quoted_quantity = src.quantity;
        }
        if (!allowsAlternativeOffer.value && row.is_alternative) {
          row.is_alternative = false;
        }
        if (row._wasAlternative && !row.is_alternative) {
          row.description = src.description;
          row.product_id = src.product_id;
        }
        row._wasAlternative = Boolean(row.is_alternative);
      }
      const nextDisplay = formatMoney(computeQuoteLineTotal(row), cur);
      if (row.line_total_display !== nextDisplay) {
        row.line_total_display = nextDisplay;
      }
    });
  },
  { deep: true }
);

const quoteLineColumns = computed<DynamicTableColumn[]>(() => {
  const cols: DynamicTableColumn[] = [
    {
      key: 'rfq_line_id',
      label: 'RFQ Line',
      type: 'select',
      options: quoteRfqLineOptions.value,
      rowOptions: getRowQuoteLineOptions,
      disabled: isQuoteLineSelectorLocked,
      disabledTitle: 'All RFQ lines are required (partial bidding and alternative offers are disabled).',
      placeholder: 'Select Line',
      searchable: quoteRfqLineOptions.value.length > 5,
      minWidth: '215px'
    },
    {
      key: 'description',
      label: 'Offered Item',
      type: 'text',
      disabled: (row) => !allowsAlternativeOffer.value || !row.is_alternative,
      disabledTitle: () =>
        !allowsAlternativeOffer.value
          ? 'Alternative items are disabled on this RFQ.'
          : 'Turn on Alternative to substitute or rename the offered item.',
      minWidth: '200px'
    },
    {
      key: 'quoted_quantity',
      label: 'Quoted Qty',
      type: 'number',
      min: (row) => (isQuoteQtyLocked(row) ? getRfqLineById(row.rfq_line_id)?.quantity ?? 1 : 1),
      max: (row) => getRfqLineById(row.rfq_line_id)?.quantity,
      disabled: isQuoteQtyLocked,
      disabledTitle: 'Locked to full RFQ line quantity (partial quantity not allowed on this line).',
      step: 1,
      width: '120px'
    },
    {
      key: 'unit_price',
      label: `Unit Price (${quoteForm.value.currency_id})`,
      type: 'number',
      min: 0,
      step: 1,
      width: '140px'
    }
  ];
  if (allowsAlternativeOffer.value) {
    cols.push({
      key: 'is_alternative',
      label: 'Alternative',
      type: 'checkbox',
      width: '108px',
      modalLabel: 'Alternative',
      modalDescription: 'Mark this line as an alternative model or variant offered instead of the base specification.'
    });
  }
  cols.push({
    key: 'line_total_display',
    label: 'Line Total',
    type: 'readonly',
    width: '132px'
  });
  return cols;
});

const directQuoteSubtotal = computed(() =>
  quoteLines.value.reduce((sum, r) => sum + Number(r.quoted_quantity || 0) * Number(r.unit_price || 0), 0)
);
const directQuoteDiscount = computed(() =>
  quoteLines.value.reduce((sum, r) => sum + computeQuoteLineDiscount(r), 0)
);
const directQuoteTax = computed(() =>
  quoteLines.value.reduce((sum, r) => sum + computeQuoteLineTax(r), 0)
);
const directQuoteTotal = computed(
  () =>
    Math.max(0, directQuoteSubtotal.value - directQuoteDiscount.value + directQuoteTax.value) +
    Number(quoteForm.value.freight_amount || 0) +
    Number(quoteForm.value.other_charges || 0)
);

const submitDirectQuotation = () => {
  quoteValidationError.value = '';
  if (!rfq.value) return;
  if (isPastClosing(rfq.value.closing_at)) {
    quoteValidationError.value = 'The closing date has passed. Quotations can no longer be submitted.';
    return;
  }

  if (quoteLines.value.length === 0) {
    quoteValidationError.value = 'Add at least one quoted line before submitting.';
    return;
  }

  if (!allowsPartialBid.value && unquotedRfqLines.value.length > 0) {
    const missing = unquotedRfqLines.value.map((l) => `Line ${l.line_number} (${l.description})`).join(', ');
    quoteValidationError.value = `Partial bidding is disabled on this RFQ. Price all requested lines: ${missing}.`;
    return;
  }

  for (const row of quoteLines.value) {
    const src = getRfqLineById(row.rfq_line_id);
    if (!src) {
      quoteValidationError.value = 'Select the corresponding RFQ line on every row.';
      return;
    }
    const qty = Number(row.quoted_quantity || 0);
    if (qty <= 0) {
      quoteValidationError.value = `Quoted quantity must be greater than 0 on Line ${src.line_number}.`;
      return;
    }
    if (!src.allows_partial_quantity && qty !== Number(src.quantity)) {
      quoteValidationError.value = `Line ${src.line_number} requires the full quantity (${src.quantity} ${src.measurement_id || 'pcs'}).`;
      return;
    }
    if (qty > Number(src.quantity)) {
      quoteValidationError.value = `Quoted quantity on Line ${src.line_number} cannot exceed ${src.quantity} ${src.measurement_id || 'pcs'}.`;
      return;
    }
    if (Number(row.unit_price || 0) <= 0) {
      quoteValidationError.value = `Enter a unit price above 0 for ${row.description || src.description}.`;
      return;
    }
    if (row.is_alternative && !row.description.trim()) {
      quoteValidationError.value = `Provide the offered item description for the alternative on Line ${src.line_number}.`;
      return;
    }
  }

  const rs = ensureSupplierRecord();
  if (!rs) return;
  const qNo = generateQuotationNumber();
  const qId = Date.now();
  const today = todayIso();
  const validDate = new Date(Date.now() + (rfq.value.validity_days || 30) * 86400000)
    .toISOString()
    .split('T')[0];

  const hasAnyAlternative =
    Boolean(quoteForm.value.is_alternative_offer) || quoteLines.value.some((r) => r.is_alternative);

  supplierQuotationsStore.value.push({
    id: qId,
    uuid: `sq-${qId}`,
    quotation_number: qNo,
    supplier_reference: quoteForm.value.supplier_reference.trim() || `REF-${qId.toString().slice(-4)}`,
    quoted_at: today,
    valid_until: validDate,
    subtotal: directQuoteSubtotal.value,
    discount_total: directQuoteDiscount.value,
    tax_total: directQuoteTax.value,
    freight_amount: Number(quoteForm.value.freight_amount || 0),
    other_charges: Number(quoteForm.value.other_charges || 0),
    grand_total: directQuoteTotal.value,
    evaluated_total: directQuoteTotal.value,
    lead_time_days: Number(quoteForm.value.lead_time_days) || 14,
    delivery_terms: quoteForm.value.delivery_terms.trim() || 'Standard DDP delivery.',
    payment_terms_text: rfq.value.payment_terms_text || 'Net 30 Days.',
    warranty_terms: quoteForm.value.warranty_terms.trim() || 'Standard manufacturer warranty.',
    port_of_loading: '',
    port_of_discharge: '',
    carrier_name: '',
    revision_number: 0,
    is_alternative_offer: allowsAlternativeOffer.value && hasAnyAlternative,
    non_responsive_reason: '',
    total_score: null,
    rank: null,
    notes: 'Submitted directly via Haleta Supplier Portal.',
    rfq_id: rfq.value.id,
    rfq_supplier_id: rs.id,
    bid_submission_id: null,
    revised_from_id: null,
    entity_id: rfq.value.entity_id,
    currency_id: quoteForm.value.currency_id,
    payment_term_id: rfq.value.payment_term_id,
    incoterm_lookup_value_id: quoteForm.value.incoterm_lookup_value_id,
    document_id: `DOC-${qNo}`,
    quotation_status_lookup_value_id: 'received',
    state: 'active'
  });

  quoteLines.value.forEach((row, idx) => {
    const src = getRfqLineById(row.rfq_line_id);
    const qty = Number(row.quoted_quantity) || 0;
    const up = Number(row.unit_price) || 0;
    const discAmt = computeQuoteLineDiscount(row);
    const taxAmt = computeQuoteLineTax(row);
    supplierQuotationLinesStore.value.push({
      id: qId + idx + 1,
      uuid: `sql-${qId + idx + 1}`,
      supplier_quotation_id: qId,
      rfq_line_id: Number(row.rfq_line_id),
      line_number: idx + 1,
      supplier_item_code: row.supplier_item_code.trim(),
      description: row.description.trim() || src?.description || '',
      quoted_quantity: qty,
      unit_price: up,
      discount_percent: Number(row.discount_percent) || 0,
      discount_amount: discAmt,
      tax_amount: taxAmt,
      line_total: computeQuoteLineTotal(row),
      lead_time_days: row.lead_time_days ? Number(row.lead_time_days) : Number(quoteForm.value.lead_time_days) || 14,
      is_alternative: allowsAlternativeOffer.value && Boolean(row.is_alternative),
      meets_specification: null,
      deviation_note: row.deviation_note.trim(),
      product_id: row.product_id || src?.product_id || null,
      measurement_id: row.measurement_id || src?.measurement_id || 'pcs',
      tax_rate_id: row.tax_rate_id || null,
      brand_offered_id: row.brand_offered_id || null,
      country_of_origin_id: row.country_of_origin_id || 'ET',
      state: 'active'
    });
  });

  rs.acknowledged_at = rs.acknowledged_at || today;
  rs.responded_at = today;
  rs.rfq_supplier_status_lookup_value_id = 'responded';
  if (rfq.value.rfq_status_lookup_value_id === 'issued') {
    rfq.value.rfq_status_lookup_value_id = 'open';
  }
  sourcingActivityLogsStore.value.unshift({
    id: qId + quoteLines.value.length + 2,
    entityType: 'rfq',
    entityId: rfq.value.id,
    actor: `${activeSupplier.value.label} (Portal)`,
    action: `submitted Supplier Quotation ${qNo} (${formatMoney(directQuoteTotal.value, quoteForm.value.currency_id)}) for ${rfq.value.rfq_number}.`,
    timestamp: formatDisplayDate(today)
  });
  toast.success(`Supplier Quotation ${qNo} submitted and recorded against ${rfq.value.rfq_number}.`);
};
</script>

<template>
  <div class="portal-detail-page">
    <div class="portal-detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge
            v-if="rfq && isAccessibleOnPortal"
            :color="getRfqStatusColor(rfq.rfq_status_lookup_value_id)"
            size="sm"
          >
            {{ getRfqStatusLabel(rfq.rfq_status_lookup_value_id) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>
    </div>

    <div v-if="!rfq || !isAccessibleOnPortal" class="detail-card empty-state-card">
      <p class="empty-title">Tender not available on your Supplier Portal</p>
      <p class="empty-sub">
        This sourcing event is either still an internal draft or restricted to a different invited supplier list.
      </p>
    </div>

    <template v-else>
      <!-- UNIFIED TOP HEADER CARD (Strictly Supplier-Visible Info Only — ZERO internal estimates) -->
      <div class="detail-card top-summary-card">
        <div class="top-summary-head">
          <div class="title-row">
            <h1 class="hero-title">{{ rfq.title }}</h1>
            <BaseBadge :color="participationBadge.color" size="sm">
              {{ participationBadge.label }}
            </BaseBadge>
          </div>

          <div class="hero-meta-row">
            <span class="meta-inline">
              <span class="meta-inline-label">Tender No:</span>
              <span class="meta-inline-val">{{ rfq.rfq_number }}</span>
            </span>
            <span class="meta-sep">•</span>
            <span class="meta-inline">
              <span class="meta-inline-label">Closing Date:</span>
              <span class="meta-inline-val">{{ formatDisplayDate(rfq.closing_at) }}</span>
            </span>
            <span class="meta-sep">•</span>
            <span class="meta-inline">
              <span class="meta-inline-label">Q&amp;A Cutoff:</span>
              <span class="meta-inline-val">{{ rfq.clarification_deadline_at ? formatDisplayDate(rfq.clarification_deadline_at) : 'Until Closing' }}</span>
            </span>
            <span class="meta-sep">•</span>
            <span class="meta-inline">
              <span class="meta-inline-label">Offer Validity:</span>
              <span class="meta-inline-val">{{ rfq.validity_days }} days</span>
            </span>
          </div>
        </div>

        <div class="top-tabs-row">
          <BaseTabs v-model="activeMainTab" :tabs="mainTabs" type="rounded" size="sm" />
        </div>
      </div>

      <!-- TAB 1: BIDDING PROGRESS (CARD 2: INLINE STEPPER + ACTIONS | CARD 3: STAGE CONTENT — Matches RfqDetail.vue) -->
      <div v-if="activeMainTab === 'progress'" class="progress-tab-stack">
        <div class="detail-card portal-stepper-card">
          <div class="portal-stepper-inline-wrap">
            <BaseStepper v-model="inspectedStage" :steps="stepperItems" variant="inline" />
          </div>
          <template v-if="isBiddingOpen && myRfqSupplier?.rfq_supplier_status_lookup_value_id !== 'declined' && (inspectedStage === 'invitation' || inspectedStage === 'clarifications' || (inspectedStage === 'submission' && tenderDetail?.is_sealed))">
            <div class="portal-stepper-divider" />
            <div class="portal-stepper-actions">
              <template v-if="inspectedStage === 'invitation'">
                <AppButton
                  v-if="!hasSubmittedBid"
                  variant="secondary-gray"
                  size="md"
                  @click="showDeclineModal = true"
                >
                  <template #icon-left><Ban :size="14" /></template>
                  Decline Invitation
                </AppButton>
                <AppButton
                  v-if="!myRfqSupplier?.acknowledged_at"
                  variant="primary"
                  size="md"
                  @click="acknowledgeInvitation"
                >
                  Submit
                  <template #icon-right><ArrowRight :size="15" /></template>
                </AppButton>
                <AppButton
                  v-else
                  variant="primary"
                  size="md"
                  @click="inspectedStage = 'clarifications'"
                >
                  Continue to Clarifications
                  <template #icon-right><ArrowRight :size="15" /></template>
                </AppButton>
              </template>
              <template v-else-if="inspectedStage === 'clarifications'">
                <AppButton
                  variant="primary"
                  size="md"
                  @click="inspectedStage = 'submission'"
                >
                  Continue to Submission
                  <template #icon-right><ArrowRight :size="15" /></template>
                </AppButton>
              </template>
              <template v-else-if="inspectedStage === 'submission' && tenderDetail?.is_sealed">
                <AppButton variant="primary" size="md" @click="openEnvelopeModal()">
                  <template #icon-left><Lock :size="14" /></template>
                  Submit
                </AppButton>
              </template>
            </div>
          </template>
        </div>

        <div class="detail-card workspace-card">
        <!-- STEP 1: INVITATION & SPECIFICATIONS -->
        <div v-if="inspectedStage === 'invitation'" class="stage-body">
          <div class="stage-action-bar">
            <div class="stage-heading">
              <h3 class="card-title">Invitation Stage</h3>
              <p class="card-subtitle">
                Review requested items, announced evaluation criteria, and tender rules before acknowledging your intention to bid.
              </p>
            </div>
          </div>

          <div class="stage-secondary-tabs">
            <UnderlineTabs v-model="stage1SubTab" :tabs="stage1SubTabs" size="sm" color="brand" :show-bottom-border="false" />
          </div>

          <!-- Stage 1A: RFQ Lines (ZERO internal estimated unit prices!) -->
          <div v-if="stage1SubTab === 'lines'" class="stage-table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-seq">#</th>
                  <th>Item</th>
                  <th class="th-right">Quantity</th>
                  <th>UOM</th>
                  <th>Required Date</th>
                  <th>Partial Qty</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="l in lines" :key="l.id" class="erp-row">
                  <td class="td-seq">{{ l.line_number }}</td>
                  <td>
                    <div class="cell-stack">
                      <span class="cell-primary">{{ l.description }}</span>
                      <span v-if="l.specification" class="cell-sub">{{ l.specification }}</span>
                    </div>
                  </td>
                  <td class="td-right"><span class="numeric-cell">{{ l.quantity }}</span></td>
                  <td><span class="cell-muted">{{ l.measurement_id || 'pcs' }}</span></td>
                  <td><span class="cell-muted">{{ l.required_date ? formatDisplayDate(l.required_date) : '—' }}</span></td>
                  <td>
                    <BaseBadge :color="l.allows_partial_quantity ? 'blue' : 'indigo'" size="sm">
                      {{ l.allows_partial_quantity ? 'Allowed' : 'Full Line' }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Stage 1B: Announced Evaluation Criteria -->
          <div v-else-if="stage1SubTab === 'criteria'" class="stage-table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-seq">#</th>
                  <th>Evaluation Criterion</th>
                  <th>Scoring Method</th>
                  <th class="th-right">Weight</th>
                  <th class="th-right">Max Score</th>
                  <th class="th-right">Min Pass</th>
                  <th>Knockout</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="rc in criteria" :key="rc.id" class="erp-row">
                  <td class="td-seq">{{ rc.display_order }}</td>
                  <td>
                    <div class="cell-stack">
                      <span class="cell-primary">{{ getCriterionById(rc.evaluation_criterion_id)?.name }}</span>
                      <span class="cell-sub">{{ getCriterionById(rc.evaluation_criterion_id)?.code }}</span>
                    </div>
                  </td>
                  <td>
                    <span class="cell-muted">
                      {{
                        getCriterionById(rc.evaluation_criterion_id)
                          ? getScoringMethodLabel(getCriterionById(rc.evaluation_criterion_id)!.scoring_method_lookup_value_id)
                          : '—'
                      }}
                    </span>
                  </td>
                  <td class="td-right"><span class="numeric-cell">{{ rc.weight_percent }}%</span></td>
                  <td class="td-right"><span class="numeric-cell">{{ rc.maximum_score }}</span></td>
                  <td class="td-right"><span class="numeric-cell">{{ rc.minimum_pass_score ?? '—' }}</span></td>
                  <td>
                    <BaseBadge :color="rc.is_knockout ? 'error' : 'blue'" size="sm">
                      {{ rc.is_knockout ? 'Knockout' : 'Weighted' }}
                    </BaseBadge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Stage 1C: Tender Rules & Delivery Terms -->
          <div v-else class="terms-grid">
            <div class="term-item">
              <span class="term-label">Buying Organization</span>
              <span class="term-val">{{ getEntityLabel(rfq.entity_id) }}</span>
            </div>
            <div class="term-item">
              <span class="term-label">Purchase Method</span>
              <span class="term-val">{{ getMethodLabel(rfq.purchase_method_id) }}</span>
            </div>
            <div class="term-item">
              <span class="term-label">Delivery Location</span>
              <span class="term-val">{{ getLocationLabel(rfq.delivery_location_id || '') || 'Specified in Scope' }}</span>
            </div>
            <div class="term-item">
              <span class="term-label">Buyer Contact</span>
              <span class="term-val">{{ rfq.contact_information || 'Procurement Office' }}</span>
            </div>
            <div class="term-item">
              <span class="term-label">Delivery Terms</span>
              <span class="term-val">{{ rfq.delivery_terms || 'Standard Delivery' }}</span>
            </div>
            <div class="term-item">
              <span class="term-label">Payment Terms</span>
              <span class="term-val">{{ rfq.payment_terms_text || 'Net 30 Days' }}</span>
            </div>
            <template v-if="tenderDetail">
              <div class="term-item">
                <span class="term-label">Envelope Control</span>
                <span class="term-val">
                  {{ tenderDetail.is_sealed ? (tenderDetail.is_two_envelope ? 'Sealed Two-Envelope (Technical + Financial)' : 'Sealed Single Envelope') : 'Unsealed Direct RFQ' }}
                </span>
              </div>
              <div class="term-item">
                <span class="term-label">Public Opening</span>
                <span class="term-val">{{ formatDisplayDate(tenderDetail.opening_at.slice(0, 10)) }} · {{ tenderDetail.opening_location }}</span>
              </div>
              <div v-if="tenderDetail.bid_bond_required" class="term-item">
                <span class="term-label">Bid Bond Requirement</span>
                <span class="term-val">
                  {{ tenderDetail.bid_bond_percent ? `${tenderDetail.bid_bond_percent}% of bid value` : formatMoney(tenderDetail.bid_bond_amount || 0, rfq.currency_id) }}
                  ({{ tenderDetail.bid_bond_validity_days }} days validity)
                </span>
              </div>
              <div v-if="tenderDetail.eligibility_criteria" class="term-item term-item--full">
                <span class="term-label">Eligibility Criteria</span>
                <span class="term-val">{{ tenderDetail.eligibility_criteria }}</span>
              </div>
            </template>
          </div>
        </div>

        <!-- STEP 2: CLARIFICATIONS & ADDENDA (Focused Q&A chat — compliance documents live in Submission Stage) -->
        <div v-else-if="inspectedStage === 'clarifications'" class="stage-body">
          <div class="stage-action-bar">
            <div class="stage-heading">
              <h3 class="card-title">Clarifications Stage</h3>
              <p class="card-subtitle">
                Ask technical or commercial questions before the Q&amp;A cutoff and inspect official published addenda.
                <template v-if="isBiddingOpen && pendingPortalDocsCount > 0">
                  {{ pendingPortalDocsCount }} required compliance {{ pendingPortalDocsCount === 1 ? 'document is' : 'documents are' }} waiting in Submission.
                </template>
              </p>
            </div>
          </div>

          <div class="clar-chat-shell">
            <aside class="clar-chat-sidebar">
              <button type="button" class="clar-thread-item" :class="{ 'is-active': chatChannel === 'mine' }" @click="chatChannel = 'mine'">
                <span class="clar-avatar clar-avatar--mine"><MessageSquare :size="15" /></span>
                <div class="clar-thread-meta">
                  <div class="clar-thread-top">
                    <span class="clar-thread-name">Buyer Procurement Team</span>
                    <BaseBadge v-if="unansweredMineCount > 0" :type="chatChannel === 'mine' ? 'solid' : 'pill-color'" color="warning" size="sm">{{ unansweredMineCount }}</BaseBadge>
                    <span v-else-if="chatThreads.mine.length > 0" class="clar-thread-count">{{ chatThreads.mine.length }}</span>
                  </div>
                  <span class="clar-thread-preview">{{ lastMinePreview }}</span>
                </div>
              </button>
              <button type="button" class="clar-thread-item" :class="{ 'is-active': chatChannel === 'broadcast' }" @click="chatChannel = 'broadcast'">
                <span class="clar-avatar clar-avatar--broadcast"><Megaphone :size="15" /></span>
                <div class="clar-thread-meta">
                  <div class="clar-thread-top">
                    <span class="clar-thread-name">All Bidders · Addenda</span>
                    <span v-if="chatThreads.broadcast.length > 0" class="clar-thread-count">{{ chatThreads.broadcast.length }}</span>
                  </div>
                  <span class="clar-thread-preview">{{ lastBroadcastPreview }}</span>
                </div>
              </button>
            </aside>

            <section class="clar-chat-main">
              <div class="clar-chat-header">
                <span class="clar-avatar" :class="chatChannel === 'mine' ? 'clar-avatar--mine' : 'clar-avatar--broadcast'">
                  <MessageSquare v-if="chatChannel === 'mine'" :size="15" />
                  <Megaphone v-else :size="15" />
                </span>
                <div class="clar-chat-header-info">
                  <div class="clar-chat-header-title-row">
                    <span class="clar-chat-header-name">{{ chatChannel === 'mine' ? 'Buyer Procurement Team' : 'All Bidders · Formal Addenda' }}</span>
                    <BaseBadge v-if="chatChannel === 'broadcast'" color="purple" size="sm">Read Only</BaseBadge>
                  </div>
                  <span class="clar-chat-header-sub">
                    {{ chatChannel === 'mine' ? `Your questions on ${rfq?.rfq_number ?? 'this tender'} and the buyer's replies` : 'Official addenda and answers published to every invited bidder' }}
                  </span>
                </div>
              </div>

              <div class="clar-chat-messages">
                <div v-if="activeChatMessages.length === 0" class="clar-chat-empty">
                  <MessageSquare :size="20" class="clar-empty-icon" />
                  <p class="clar-empty-title">{{ chatChannel === 'mine' ? 'No questions yet' : 'No addenda published yet' }}</p>
                  <p class="clar-empty-sub">
                    {{ chatChannel === 'mine' ? 'Write your question below. The buyer replies here, and may publish the answer to all bidders.' : 'Official addenda and published answers will appear here.' }}
                  </p>
                </div>

                <template v-for="c in activeChatMessages" :key="c.id">
                  <div v-if="c.question" class="clar-msg-row" :class="chatChannel === 'mine' ? 'clar-msg-row--mine' : 'clar-msg-row--buyer'">
                    <div class="clar-bubble" :class="chatChannel === 'mine' ? 'clar-bubble--mine' : 'clar-bubble--other'">
                      <div class="clar-bubble-head">
                        <span class="clar-bubble-sender">{{ chatChannel === 'mine' ? 'You' : 'Another bidder' }}</span>
                        <span class="clar-bubble-time">
                          #{{ c.sequence_number }} · {{ formatDisplayDate(c.asked_at) }}<template v-if="c.rfq_line_id"> · {{ getLineRefLabel(c.rfq_line_id) }}</template>
                        </span>
                      </div>
                      <p class="clar-bubble-body">{{ c.question }}</p>
                    </div>
                  </div>

                  <div v-if="c.answer" class="clar-msg-row clar-msg-row--buyer">
                    <div class="clar-bubble clar-bubble--buyer" :class="{ 'is-addendum': c.is_addendum }">
                      <div class="clar-bubble-head">
                        <div class="clar-bubble-head-left">
                          <span class="clar-bubble-sender">{{ c.answered_by || 'Procurement Team' }}</span>
                          <BaseBadge v-if="c.is_addendum" color="purple" size="sm">Addendum #{{ c.sequence_number }}</BaseBadge>
                          <BaseBadge v-else-if="c.is_published" color="success" size="sm">Published to All</BaseBadge>
                          <BaseBadge v-else color="blue" size="sm">Sent to You Only</BaseBadge>
                        </div>
                        <span class="clar-bubble-time">{{ formatDisplayDate(c.published_at || c.answered_at || c.asked_at) }}</span>
                      </div>
                      <p class="clar-bubble-body">{{ c.answer }}</p>
                      <span v-if="c.document_attachment_id" class="attach-chip"><Paperclip :size="12" /> {{ c.document_attachment_id }}</span>
                    </div>
                  </div>
                  <div v-else-if="chatChannel === 'mine'" class="clar-wait">Waiting for the buyer's reply</div>
                </template>
              </div>

              <div v-if="chatChannel === 'mine'" class="clar-composer">
                <template v-if="isBiddingOpen">
                  <div class="clar-composer-line">
                    <FormSelect v-model="askForm.rfq_line_id" label="Related Line" placeholder="Select Line" :options="rfqLineSelectOptions" />
                  </div>
                  <div class="clar-composer-row">
                    <div class="clar-composer-input">
                      <FormTextarea v-model="askForm.question" label="Your Question" :rows="2" />
                    </div>
                    <AppButton variant="primary" size="md" :disabled="!askForm.question.trim()" @click="submitSupplierQuestion">
                      <template #icon-left><Send :size="14" /></template>
                      Send
                    </AppButton>
                  </div>
                </template>
                <span v-else class="cell-sub">Bidding is closed for this tender, so new questions can no longer be sent.</span>
              </div>
            </section>
          </div>
        </div>

        <!-- STEP 3: SUBMISSION (Quotation / Envelopes + Required Compliance Documents) -->
        <div v-else-if="inspectedStage === 'submission'" class="stage-body">
          <div class="stage-action-bar">
            <div class="stage-heading">
              <h3 class="card-title">Submission Stage</h3>
              <p class="card-subtitle">
                {{
                  tenderDetail?.is_sealed
                    ? 'Upload encrypted sealed envelopes and attach required compliance documents before closing. After committee opening, read-out offers hand off to Supplier Quotations.'
                    : 'Enter unit prices, attach required compliance documents, and submit your offer. Submitting records a linked Supplier Quotation directly against this RFQ.'
                }}
              </p>
            </div>
          </div>

          <div v-if="requiredDocs.length > 0" class="stage-secondary-tabs">
            <UnderlineTabs v-model="stage3SubTab" :tabs="stage3SubTabs" size="sm" color="brand" :show-bottom-border="false" />
          </div>

          <!-- Non-blocking Required Documents reminder on Offer tab -->
          <div v-if="stage3SubTab === 'offer' && isBiddingOpen && pendingPortalDocsCount > 0" class="inner-pad-top">
            <BaseAlert
              type="subtle"
              status="warning"
              :title="`${pendingPortalDocsCount} required ${pendingPortalDocsCount === 1 ? 'document is' : 'documents are'} not yet uploaded`"
              :description="`You can still submit your ${tenderDetail?.is_sealed ? 'bid envelope' : 'quotation'} now, and upload your required compliance documents before ${formatDisplayDate(rfq.closing_at)}.`"
            >
              <template #title-badge>
                <BaseBadge color="warning" size="sm">{{ uploadedPortalDocsCount }}/{{ requiredDocs.length }} Uploaded</BaseBadge>
              </template>
              <template #button>
                <AppButton variant="secondary-gray" size="md" @click="stage3SubTab = 'docs'">
                  <template #icon-left><Upload :size="14" /></template>
                  Attach Documents
                </AppButton>
              </template>
            </BaseAlert>
          </div>

          <!-- Stage 3B: Required Compliance Documents (STRICTLY THIS SUPPLIER ONLY) -->
          <div v-if="stage3SubTab === 'docs' && requiredDocs.length > 0" class="stage-table-wrap">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-seq">#</th>
                  <th>Required Document</th>
                  <th>Envelope</th>
                  <th>Knockout</th>
                  <th>Your Submission</th>
                  <th>Compliance Status</th>
                  <th class="th-actions">Action</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="doc in requiredDocs" :key="doc.id" class="erp-row">
                  <td class="td-seq">{{ doc.display_order }}</td>
                  <td>
                    <div class="cell-stack">
                      <span class="cell-primary">{{ getRequiredDocTypeLabel(doc.document_type_lookup_value_id) }}</span>
                      <span class="cell-sub">{{ doc.description || 'Certified copy required' }}</span>
                    </div>
                  </td>
                  <td>
                    <BaseBadge v-if="doc.envelope_type_lookup_value_id" :color="getBidEnvelopeColor(doc.envelope_type_lookup_value_id)" size="sm">
                      {{ getBidEnvelopeLabel(doc.envelope_type_lookup_value_id) }}
                    </BaseBadge>
                    <span v-else class="cell-muted">Any</span>
                  </td>
                  <td>
                    <BaseBadge :color="doc.is_knockout ? 'error' : 'blue'" size="sm">
                      {{ doc.is_knockout ? 'Knockout' : 'Standard' }}
                    </BaseBadge>
                  </td>
                  <td>
                    <span v-if="getMyDocRecord(doc.id)?.document_attachment_id" class="attach-chip">
                      <Paperclip :size="12" />
                      {{ getMyDocRecord(doc.id)!.document_attachment_id }}
                    </span>
                    <span v-else class="cell-muted">Not uploaded</span>
                  </td>
                  <td>
                    <div class="cell-stack">
                      <BaseBadge
                        :color="getDocReviewColor(getMyDocRecord(doc.id)?.review_result_lookup_value_id ?? 'pending')"
                        size="sm"
                      >
                        {{
                          getMyDocRecord(doc.id)?.submitted_at
                            ? getDocReviewLabel(getMyDocRecord(doc.id)!.review_result_lookup_value_id)
                            : 'Not Submitted'
                        }}
                      </BaseBadge>
                      <span v-if="getMyDocRecord(doc.id)?.remark" class="cell-sub">{{ getMyDocRecord(doc.id)!.remark }}</span>
                    </div>
                  </td>
                  <td class="td-actions">
                    <AppButton
                      v-if="isBiddingOpen"
                      variant="secondary-gray"
                      size="md"
                      @click="openUploadDocModal(doc.id)"
                    >
                      <template #icon-left><Upload :size="13" /></template>
                      {{ getMyDocRecord(doc.id)?.document_attachment_id ? 'Replace' : 'Upload' }}
                    </AppButton>
                    <span v-else class="cell-muted">Locked</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- SEALED TENDER SUBMISSION -->
          <template v-else-if="tenderDetail?.is_sealed">
            <div class="inner-pad">
              <BaseAlert
                type="subtle"
                status="info"
                :title="tenderDetail.is_two_envelope ? 'Two-Envelope Sealed Submission' : 'Single Sealed Envelope Submission'"
                :description="
                  tenderDetail.is_two_envelope
                    ? 'Submit your Technical Envelope and Financial Envelope separately. Financial totals remain cryptographically sealed until technical evaluation clears.'
                    : 'Your sealed envelope is hashed and locked upon submission. You may withdraw and resubmit before closing.'
                "
              />
            </div>

            <div class="stage-table-wrap">
              <table class="erp-table">
                <thead>
                  <tr>
                    <th>Receipt Number</th>
                    <th>Envelope</th>
                    <th>Submitted At</th>
                    <th>Portal Seal Hash</th>
                    <th>File Ref</th>
                    <th>Status</th>
                    <th class="th-actions">Action</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="myEnvelopes.length === 0">
                    <td colspan="7" class="empty-cell">No envelopes submitted yet. Click <strong>Submit Sealed Envelope</strong> above to lodge your bid.</td>
                  </tr>
                  <tr v-for="env in myEnvelopes" :key="env.id" class="erp-row">
                    <td><span class="cell-primary">{{ env.submission_number }}</span></td>
                    <td>
                      <BaseBadge :color="getBidEnvelopeColor(env.envelope_type_lookup_value_id)" size="sm">
                        {{ getBidEnvelopeLabel(env.envelope_type_lookup_value_id) }}
                      </BaseBadge>
                    </td>
                    <td><span class="cell-muted">{{ formatDisplayDate(env.received_at.slice(0, 10)) }} {{ env.received_at.slice(11, 16) }}</span></td>
                    <td><span class="hash-code">{{ env.envelope_seal_reference }}</span></td>
                    <td><span class="cell-muted">{{ env.document_id }}</span></td>
                    <td>
                      <BaseBadge :color="getBidSubmissionStatusColor(env.bid_submission_status_lookup_value_id)" size="sm">
                        {{ getBidSubmissionStatusLabel(env.bid_submission_status_lookup_value_id) }}
                      </BaseBadge>
                    </td>
                    <td class="td-actions">
                      <AppButton
                        v-if="isBiddingOpen && env.bid_submission_status_lookup_value_id === 'received'"
                        variant="secondary-gray"
                        size="md"
                        @click="openWithdrawModal(env)"
                      >
                        Withdraw
                      </AppButton>
                      <span v-else class="cell-muted">—</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>

          <!-- UNSEALED RFQ DIRECT QUOTATION -->
          <template v-else>
            <div v-if="myQuotation" class="submitted-quote-wrap">
              <div class="inner-pad-top">
                <BaseAlert
                  type="subtle"
                  status="success"
                  :title="`Supplier Quotation ${myQuotation.quotation_number} Submitted`"
                  :description="`Linked to ${rfq.rfq_number} · Offered Total: ${formatMoney(myQuotation.grand_total, myQuotation.currency_id)} · Lead Time: ${myQuotation.lead_time_days ?? '—'} days · Valid until ${formatDisplayDate(myQuotation.valid_until)}.`"
                >
                  <template v-if="myQuotation.is_alternative_offer" #title-badge>
                    <BaseBadge color="purple" size="sm">Includes Alternative</BaseBadge>
                  </template>
                </BaseAlert>
              </div>
              <div class="stage-table-wrap">
                <table class="erp-table">
                  <thead>
                    <tr>
                      <th class="th-seq">#</th>
                      <th>Offered Item</th>
                      <th class="th-right">Quoted Qty</th>
                      <th class="th-right">Unit Price</th>
                      <th class="th-right">Discount</th>
                      <th class="th-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="ql in myQuotationLines" :key="ql.id">
                      <td class="td-seq">{{ ql.line_number }}</td>
                      <td>
                        <div class="cell-stack">
                          <div class="item-title-badge-row">
                            <span class="cell-primary">{{ ql.description }}</span>
                            <BaseBadge v-if="ql.is_alternative" color="purple" size="sm">Alternative</BaseBadge>
                          </div>
                          <span v-if="ql.deviation_note" class="cell-sub">{{ ql.deviation_note }}</span>
                        </div>
                      </td>
                      <td class="td-right">{{ ql.quoted_quantity }} {{ ql.measurement_id || 'pcs' }}</td>
                      <td class="td-right"><MoneyValue :value="formatMoney(ql.unit_price, myQuotation.currency_id)" /></td>
                      <td class="td-right">{{ ql.discount_percent ? `${ql.discount_percent}%` : '—' }}</td>
                      <td class="td-right"><span class="numeric-cell"><MoneyValue :value="formatMoney(ql.line_total, myQuotation.currency_id)" /></span></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div v-else-if="isBiddingOpen" class="quote-entry-wrap">
              <BaseAlert
                type="subtle"
                status="info"
                :title="`Active Bidding Rules · ${rfq.rfq_number}`"
                :description="rfqRulesSummary"
              />

              <BaseAlert
                v-if="quoteValidationError"
                type="subtle"
                status="error"
                title="Check your quotation lines"
                :description="quoteValidationError"
              />

              <!-- Commercial Terms Header (Strict 3-column grid, zero plain-text placeholders) -->
              <div class="quote-meta-grid-3">
                <FormInput v-model="quoteForm.supplier_reference" label="Quotation Reference" />
                <FormSelect v-model="quoteForm.currency_id" label="Currency" placeholder="Select Currency" :options="currencyOptions" />
                <FormSelect v-model="quoteForm.incoterm_lookup_value_id" label="Incoterm" placeholder="Select Incoterm" :options="incotermOptions" />
                <FormInput v-model.number="quoteForm.lead_time_days" type="number" label="Delivery Lead Time (Days)" :min="1" />
                <FormInput v-model.number="quoteForm.freight_amount" type="number" label="Freight Charges" :min="0" />
                <FormInput v-model.number="quoteForm.other_charges" type="number" label="Other Charges" :min="0" />
              </div>

              <div v-if="allowsAlternativeOffer" class="quote-policy-row">
                <FormCheckbox
                  v-model="quoteForm.is_alternative_offer"
                  label="Alternative Offer"
                  description="Mark this quotation as an alternative proposal departing from the base RFQ specification."
                />
              </div>

              <!-- Quoted Lines Dynamic Sub-Table (gated by Rfq.allows_partial_bid, RfqLine.allows_partial_quantity, Rfq.allows_alternative_offer) -->
              <div class="quote-subtable-block">
                <DynamicSubTable
                  v-model="quoteLines"
                  :columns="quoteLineColumns"
                  entity-name="Quoted Line"
                  entity-name-plural="Quoted Lines"
                  :can-add-row="canAddQuoteRow"
                  :can-delete="canDeleteQuoteRow"
                  :can-duplicate="canDuplicateQuoteRow"
                  :new-row-factory="createQuoteLineRow"
                >
                  <template #expand-modal="{ row }">
                    <div class="quote-expand-stack">
                      <div class="modal-grid-2">
                        <FormSelect
                          v-model="row.rfq_line_id"
                          label="RFQ Line"
                          placeholder="Select Line"
                          :options="getRowQuoteLineOptions(row)"
                          :disabled="isQuoteLineSelectorLocked(row)"
                          :searchable="quoteRfqLineOptions.length > 5"
                          required
                        />
                        <FormInput v-model="row.supplier_item_code" label="Supplier Item Code" />
                        <FormInput
                          v-model.number="row.quoted_quantity"
                          type="number"
                          label="Quoted Quantity"
                          :min="isQuoteQtyLocked(row) ? getRfqLineById(row.rfq_line_id)?.quantity ?? 1 : 1"
                          :max="getRfqLineById(row.rfq_line_id)?.quantity"
                          :disabled="isQuoteQtyLocked(row)"
                          :hint="
                            isQuoteQtyLocked(row)
                              ? `Locked to full RFQ quantity (${getRfqLineById(row.rfq_line_id)?.quantity} ${getRfqLineById(row.rfq_line_id)?.measurement_id || 'pcs'}).`
                              : getRfqLineById(row.rfq_line_id)
                                ? `Partial quantity allowed (max ${getRfqLineById(row.rfq_line_id)?.quantity} ${getRfqLineById(row.rfq_line_id)?.measurement_id || 'pcs'}).`
                                : undefined
                          "
                          required
                        />
                        <FormInput v-model.number="row.unit_price" type="number" :label="`Unit Price (${quoteForm.currency_id})`" :min="0" required />
                        <FormInput v-model.number="row.discount_percent" type="number" label="Line Discount (%)" :min="0" :max="100" />
                        <FormSelect v-model="row.tax_rate_id" label="Tax Rate" placeholder="Select Tax Rate" :options="taxRateOptions" />
                        <FormSelect
                          v-model="row.product_id"
                          label="Offered Product"
                          placeholder="Select Product"
                          :options="productOptions"
                          :disabled="!allowsAlternativeOffer || !row.is_alternative"
                          :hint="
                            !allowsAlternativeOffer
                              ? 'Alternative offers are disabled on this RFQ.'
                              : !row.is_alternative
                                ? 'Check Alternative below to substitute a different catalogue item.'
                                : 'Select an alternative catalogue product or update Offered Description below.'
                          "
                          searchable
                        />
                        <FormSelect v-model="row.brand_offered_id" label="Brand Offered" placeholder="Select Brand" :options="brandOptions" />
                        <FormSelect v-model="row.country_of_origin_id" label="Country of Origin" placeholder="Select Country" :options="countryOptions" />
                        <FormInput v-model="row.lead_time_days" type="number" label="Line Lead Time (Days)" :min="0" />
                      </div>

                      <div v-if="allowsAlternativeOffer" class="quote-expand-checkbox">
                        <FormCheckbox
                          v-model="row.is_alternative"
                          label="Alternative"
                          description="Mark this line as an alternative model or variant offered instead of the requested RFQ item."
                        />
                      </div>

                      <FormTextarea
                        v-model="row.description"
                        label="Offered Description"
                        :disabled="!allowsAlternativeOffer || !row.is_alternative"
                        :rows="2"
                      />
                      <FormTextarea
                        v-if="allowsAlternativeOffer"
                        v-model="row.deviation_note"
                        label="Specification Deviation Note"
                        :rows="2"
                      />
                    </div>
                  </template>
                </DynamicSubTable>
              </div>

              <div class="quote-submit-bar">
                <div class="quote-totals-breakdown">
                  <span class="quote-breakdown-item">
                    Subtotal: <strong><MoneyValue :value="formatMoney(directQuoteSubtotal, quoteForm.currency_id)" /></strong>
                  </span>
                  <span v-if="directQuoteDiscount > 0" class="quote-breakdown-item">
                    Discount: <strong>-<MoneyValue :value="formatMoney(directQuoteDiscount, quoteForm.currency_id)" /></strong>
                  </span>
                  <span v-if="directQuoteTax > 0" class="quote-breakdown-item">
                    Tax: <strong><MoneyValue :value="formatMoney(directQuoteTax, quoteForm.currency_id)" /></strong>
                  </span>
                  <span class="quote-total-summary">
                    <span class="quote-total-label">Total Offer:</span>
                    <span class="quote-total-val"><MoneyValue :value="formatMoney(directQuoteTotal, quoteForm.currency_id)" /></span>
                  </span>
                </div>
                <AppButton variant="primary" size="md" @click="submitDirectQuotation">
                  <template #icon-left><Send :size="15" /></template>
                  Submit
                </AppButton>
              </div>
            </div>

            <div v-else class="empty-block">Bidding has closed for this RFQ.</div>
          </template>
        </div>

        <!-- STEP 4: EVALUATION & OUTCOME (Strictly Supplier's Own Outcome — ZERO internal scores or competitor data) -->
        <div v-else class="stage-body">
          <div class="stage-action-bar">
            <div class="stage-heading">
              <h3 class="card-title">Outcome Stage</h3>
              <p class="card-subtitle">
                Track the status of your submission and view your official award or regret notification once finalized.
              </p>
            </div>
          </div>

          <div class="outcome-body">
            <BaseAlert
              v-if="myQuotation && ['awarded', 'partially_awarded'].includes(myQuotation.quotation_status_lookup_value_id)"
              type="subtle"
              status="success"
              title="Congratulations — Award Notification Issued"
              :description="`Your offer (${myQuotation.quotation_number} · ${formatMoney(myQuotation.grand_total, myQuotation.currency_id)}) has been selected for award under ${rfq.rfq_number}. Our procurement team will issue the Purchase Order / Contract shortly.`"
            >
              <template #title-badge>
                <BaseBadge color="success" size="sm">Awarded</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-else-if="rfq.rfq_status_lookup_value_id === 'awarded'"
              type="subtle"
              status="info"
              title="Tender Awarded — Regret Notice"
              :description="`Evaluation for ${rfq.rfq_number} has concluded and an award has been issued to another bidder. Thank you for participating in Sheraton Addis procurement.`"
            >
              <template #title-badge>
                <BaseBadge color="blue" size="sm">Closed</BaseBadge>
              </template>
            </BaseAlert>

            <BaseAlert
              v-else-if="['cancelled', 'failed'].includes(rfq.rfq_status_lookup_value_id)"
              type="subtle"
              status="warning"
              :title="`Tender ${getRfqStatusLabel(rfq.rfq_status_lookup_value_id)}`"
              :description="`${rfq.rfq_number} was marked ${getRfqStatusLabel(rfq.rfq_status_lookup_value_id).toLowerCase()} by the buying organization. No award will be issued for this round.`"
            />

            <div v-else class="outcome-waiting-card">
              <div class="outcome-icon-circle">
                <ShieldCheck :size="22" />
              </div>
              <div class="outcome-waiting-copy">
                <h4 class="outcome-waiting-title">Your Submission Is Under Committee Review</h4>
                <p class="outcome-waiting-desc">
                  Internal evaluation scores, committee deliberations, and competing bids are confidential. You will receive an official notice here once the award decision is approved.
                </p>
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>

      <!-- TAB 2: TENDER SPECIFICATIONS SUMMARY -->
      <div v-else class="detail-card specs-card">
        <div class="specs-section">
          <h3 class="card-title">Scope of Supply &amp; Instructions</h3>
          <p class="specs-paragraph">{{ rfq.scope_description || 'No detailed scope summary provided.' }}</p>
        </div>
        <div class="terms-grid terms-grid--bordered">
          <div class="term-item">
            <span class="term-label">Buying Organization</span>
            <span class="term-val">{{ getEntityLabel(rfq.entity_id) }}</span>
          </div>
          <div class="term-item">
            <span class="term-label">Category</span>
            <span class="term-val">{{ getCategoryLabel(rfq.procurement_category_id) }}</span>
          </div>
          <div class="term-item">
            <span class="term-label">Purchase Method</span>
            <span class="term-val">{{ getMethodLabel(rfq.purchase_method_id) }}</span>
          </div>
          <div class="term-item">
            <span class="term-label">Delivery Terms</span>
            <span class="term-val">{{ rfq.delivery_terms || '—' }}</span>
          </div>
          <div class="term-item">
            <span class="term-label">Payment Terms</span>
            <span class="term-val">{{ rfq.payment_terms_text || '—' }}</span>
          </div>
          <div class="term-item">
            <span class="term-label">Buyer Contact</span>
            <span class="term-val">{{ rfq.contact_information || '—' }}</span>
          </div>
        </div>
      </div>
    </template>

        <!-- MODAL 2: UPLOAD REQUIRED COMPLIANCE DOCUMENT -->
    <QuickCreateModal
      v-model:show="showUploadDocModal"
      title="Upload Compliance Document"
      save-label="Submit"
      :show-expand-button="false"
      width="sm"
      @save="submitSupplierDocument"
    >
      <div class="modal-form-stack">
        <FormInput :model-value="uploadDocLabel" label="Required Document" disabled />
        <FormFileUpload
          v-model:file-ref="uploadDocForm.document_attachment_id"
          label="Compliance Document"
          required
          size="md"
          single
          formats="PDF, DOC, DOCX, PNG, JPG up to 10 MB"
        />
      </div>
    </QuickCreateModal>

    <!-- MODAL 3: SUBMIT SEALED ENVELOPE -->
    <QuickCreateModal
      v-model:show="showEnvelopeModal"
      title="Submit Sealed Bid Envelope"
      save-label="Submit"
      :show-expand-button="false"
      @save="submitSealedEnvelope"
    >
      <div class="modal-form-stack">
        <div class="modal-grid-2">
          <FormSelect
            v-model="envelopeForm.envelope_type_lookup_value_id"
            label="Envelope Type"
            placeholder="Select Envelope"
            :options="bidEnvelopeTypeOptions"
            required
          />
          <FormSelect
            v-if="envelopeForm.envelope_type_lookup_value_id !== 'technical'"
            v-model="envelopeForm.currency_id"
            label="Bid Currency"
            placeholder="Select Currency"
            :options="currencyOptions"
          />
        </div>
        <FormFileUpload
          v-model:file-ref="envelopeForm.document_id"
          label="Encrypted Bid Document"
          required
          size="sm"
          single
          formats="PDF, DOC, DOCX, XLSX up to 25 MB"
          :max-size-mb="25"
        />
        <FormInput
          v-model="envelopeForm.read_out_discount"
          label="Unconditional Discount Note (Optional)"
          placeholder="e.g. 2% discount for early settlement"
        />
      </div>
    </QuickCreateModal>

    <!-- MODAL 4: DECLINE INVITATION -->
    <QuickCreateModal
      v-model:show="showDeclineModal"
      title="Decline Tender Invitation"
      save-label="Submit"
      :show-expand-button="false"
      width="sm"
      @save="confirmDecline"
    >
      <div class="modal-form-stack">
        <FormTextarea
          v-model="declineReason"
          label="Reason for Declining"
          placeholder="Share why your company will not submit a bid for this round..."
          :rows="3"
          required
        />
      </div>
    </QuickCreateModal>

    <!-- MODAL 5: WITHDRAW SEALED ENVELOPE -->
    <QuickCreateModal
      v-model:show="showWithdrawModal"
      title="Withdraw Sealed Envelope"
      save-label="Submit"
      :show-expand-button="false"
      width="sm"
      @save="confirmWithdraw"
    >
      <div class="modal-form-stack">
        <FormTextarea
          v-model="withdrawReason"
          label="Withdrawal Reason"
          placeholder="State why you are withdrawing this sealed envelope before closing..."
          :rows="3"
          required
        />
      </div>
    </QuickCreateModal>
  </div>
</template>

<style scoped>
.portal-detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.portal-detail-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
  padding: 0;
  flex-wrap: wrap;
}

.progress-tab-stack {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.portal-stepper-card {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  overflow: visible;
}

.portal-stepper-inline-wrap {
  width: 100%;
}

.portal-stepper-divider {
  width: 100%;
  height: 1px;
  background-color: var(--alias-color-border-subtle, #e5e5e5);
}

.portal-stepper-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
}

.detail-card {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 16px;
}

.workspace-card {
  overflow: visible;
}

.specs-card,
.top-summary-card,
.empty-state-card {
  overflow: hidden;
}

.empty-state-card {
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

.top-summary-card {
  padding: 24px 24px 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.top-summary-head {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: var(--qmt-font-size-sm, 13px);
}

.meta-inline {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.meta-inline-label {
  color: var(--alias-color-text-tertiary, #737373);
}

.meta-inline-val {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.meta-sep {
  color: var(--alias-color-border-subtle, #e5e5e5);
}

.top-tabs-row {
  display: flex;
  align-items: center;
}

.stepper-header-wrap {
  padding: 20px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.stage-body {
  display: flex;
  flex-direction: column;
}

.stage-action-bar {
  padding: 22px 24px 16px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.stage-heading {
  display: flex;
  flex-direction: column;
  gap: 6px;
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

.stage-cta-group {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.stage-secondary-tabs {
  padding: 0 24px;
}

.stage-secondary-tabs + .stage-table-wrap {
  margin-top: 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.stage-secondary-tabs + .inner-pad-top,
.stage-secondary-tabs + .inner-pad,
.stage-secondary-tabs + .quote-entry-wrap,
.stage-secondary-tabs + .submitted-quote-wrap,
.stage-secondary-tabs + .empty-block {
  padding-top: 20px;
}

.inner-pad + .stage-table-wrap,
.inner-pad-top + .stage-table-wrap {
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.stage-table-wrap {
  width: 100%;
  overflow-x: auto;
}

.stage-body > .stage-table-wrap:last-child,
.stage-body > .submitted-quote-wrap:last-child > .stage-table-wrap:last-child {
  border-bottom-left-radius: 15px;
  border-bottom-right-radius: 15px;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  height: 36px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: 0 16px;
  text-align: left;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.erp-table th:first-child,
.erp-table td:first-child {
  padding-left: 24px;
}

.erp-table th:last-child,
.erp-table td:last-child {
  padding-right: 24px;
}

.erp-table td {
  padding: 14px 16px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-sm, 13px);
  vertical-align: middle;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.th-seq,
.td-seq {
  width: 52px;
  text-align: center;
  color: var(--alias-color-text-secondary, #404040);
}

.th-right,
.td-right {
  text-align: left;
}

.th-actions,
.td-actions {
  width: 110px;
  text-align: right;
}

.cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cell-primary {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-sub {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-muted {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.numeric-cell {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  font-variant-numeric: tabular-nums;
}

.hash-code {
  font-family: var(--qmt-font-family-sans); font-variant-numeric: tabular-nums;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-brand-primary, #0b529c);
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  padding: 3px 8px;
  border-radius: 6px;
}

.empty-block,
.empty-cell {
  padding: 36px 24px !important;
  text-align: center;
  color: var(--alias-color-text-tertiary, #737373);
  font-size: var(--qmt-font-size-sm, 13px);
}

.terms-grid {
  padding: 24px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px 24px;
}

.terms-grid--bordered {
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.term-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.term-item--full {
  grid-column: 1 / -1;
}

.term-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.term-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  line-height: 1.45;
}

.clarification-list {
  display: flex;
  flex-direction: column;
}

.clarification-item {
  padding: 18px 24px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.clarification-item:last-child {
  border-bottom: none;
}

.clar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.clar-head-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.clar-seq {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.clar-meta {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.clar-question-box {
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.clar-answer-box {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  border-radius: 10px;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.clar-answer-box.is-addendum {
  background-color: var(--alias-color-background-accent-primary-surface-default, #faf5ff);
  border-color: var(--alias-color-border-subtle, #e5e5e5);
}

.clar-answer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.clar-box-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0;
  color: var(--alias-color-text-tertiary, #737373);
}

.clar-box-label--brand {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.clar-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.5;
  color: var(--alias-color-text-secondary, #404040);
}

.attach-chip {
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
  width: fit-content;
}

.inner-pad {
  padding: 4px 24px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.submitted-quote-wrap {
  display: flex;
  flex-direction: column;
}

.inner-pad-top {
  padding: 4px 24px 16px;
}

.item-title-badge-row {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.quote-entry-wrap {
  padding: 4px 24px 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.quote-meta-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px 20px;
}

.quote-policy-row {
  display: flex;
  align-items: flex-start;
}

.quote-subtable-block {
  width: 100%;
  min-width: 0;
}

.quote-expand-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.quote-expand-checkbox {
  padding-top: 2px;
}

.quote-submit-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px 24px;
  flex-wrap: wrap;
  padding-top: 18px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.quote-totals-breakdown {
  display: flex;
  align-items: baseline;
  gap: 18px;
  flex-wrap: wrap;
}

.quote-breakdown-item {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  font-variant-numeric: tabular-nums;
}

.quote-breakdown-item strong {
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.quote-total-summary {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.quote-total-label {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.quote-total-val {
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.outcome-body {
  padding: 4px 24px 24px;
}

.outcome-waiting-card {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 22px 24px;
  border-radius: 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.outcome-icon-circle {
  width: 44px;
  height: 44px;
  border-radius: 9999px;
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
  color: var(--alias-color-icon-brand, #0b529c);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.outcome-waiting-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.outcome-waiting-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.outcome-waiting-desc {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.5;
  color: var(--alias-color-text-tertiary, #737373);
}

.specs-section {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.specs-paragraph {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.6;
  color: var(--alias-color-text-secondary, #404040);
}

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

@media (max-width: 1024px) {
  .terms-grid,
  .quote-meta-grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .quote-meta-grid-3 {
    grid-template-columns: 1fr;
  }
}

/* ═══ Clarification chat (matches the buyer RFQ chat workspace) ═══ */
.clar-chat-shell {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  min-height: 460px;
  margin-top: 4px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-bottom-left-radius: 15px;
  border-bottom-right-radius: 15px;
  overflow: hidden;
}

.clar-chat-sidebar {
  border-right: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.clar-thread-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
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

.clar-avatar {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.clar-avatar--mine {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.clar-avatar--broadcast {
  background-color: var(--alias-color-background-accent-primary-surface-default, #faf5ff);
  color: var(--alias-color-text-accent-primary-default, #8200db);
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
}

.clar-chat-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 24px;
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
  padding: 20px 24px;
  background-color: var(--alias-color-background-primary, #fafafa);
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-height: 400px;
  min-height: 260px;
  overflow-y: auto;
}

.clar-chat-empty {
  margin: auto;
  text-align: center;
  padding: 32px 20px;
  max-width: 380px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.clar-empty-icon {
  color: var(--alias-color-text-tertiary, #737373);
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
}

.clar-msg-row--mine {
  justify-content: flex-end;
}

.clar-msg-row--buyer {
  justify-content: flex-start;
}

.clar-bubble {
  max-width: 78%;
  padding: 12px 16px;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.clar-bubble--mine {
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
}

.clar-bubble--buyer,
.clar-bubble--other {
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.clar-bubble--buyer.is-addendum {
  background-color: var(--alias-color-background-accent-primary-surface-default, #faf5ff);
  border-color: var(--alias-color-background-accent-primary-subtle-default, #e9d4ff);
}

.clar-bubble-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.clar-bubble-head-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.clar-bubble-sender {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.clar-bubble-time {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.clar-bubble-body {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 1.5;
  color: var(--alias-color-text-secondary, #404040);
}

.clar-wait {
  align-self: flex-start;
  font-size: var(--qmt-font-size-xs, 11px);
  font-style: italic;
  color: var(--alias-color-text-tertiary, #737373);
  padding-left: 4px;
}

.clar-composer {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px 24px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.clar-composer-line {
  width: 100%;
  max-width: 360px;
}

.clar-composer-row {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  width: 100%;
}

.clar-composer-input {
  flex: 1;
  min-width: 0;
}

@media (max-width: 960px) {
  .clar-chat-shell {
    grid-template-columns: 1fr;
  }

  .clar-chat-sidebar {
    border-right: none;
    border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  }

  .clar-composer-line {
    max-width: 100%;
  }

  .clar-composer-row {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
