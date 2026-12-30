<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  MoreVertical,
  Ban,
  Edit2,
  Send,
  CopyPlus,
  Printer,
  Filter,
  Copy,
  Check,
  ExternalLink
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import ApprovalWorkflowRail, {
  type ApprovalResolutionOption,
  type ApprovalStatusSummary,
  type ApprovalWorkflowStep
} from '../../components/common/workflow/ApprovalWorkflowRail.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import FormFileUpload from '../../components/common/forms/FormFileUpload.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { useStatusTransitionModal } from '../../composables/useStatusTransitionModal';
import { formatDisplayDate } from '../../utils/dateFormat';
import { safeRichHtml } from '../../utils/richText';
import { getEntityById } from './performancePeriodData';
import {
  getEmployeeRefById,
  getPeriodRefById,
  getScorecardObjectives,
  getScorecardMeasures,
  getScorecardStateLabel,
  SIGNED_IN_EMPLOYEE_ID,
  formatMeasureTargetSummary,
  type ScorecardMeasureRecord
} from './scorecardData';
import {
  performanceAgreementsStore,
  getAgreementStateLabel,
  getAgreementStateColor,
  getScorecardRefById,
  getCommitteeRefById,
  getFormTemplateRefById,
  resolveAgreementDisplayTitle,
  canVoid,
  declineAgreement,
  isAgreementLate,
  isMyTurn,
  nextSignerId,
  replaceBlocker,
  replacementOf,
  sendDraft,
  signAgreement,
  voidAgreement,
  type PerformanceAgreementRecord
} from './performanceAgreementData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();

const agreementId = computed(() => Number(route.params.id));
const agreement = computed(
  () => performanceAgreementsStore.value.find((a) => a.id === agreementId.value) || null
);

// ─── Derived Entities ────────────────────────────────────────────────────────

const scorecard = computed(() =>
  agreement.value ? getScorecardRefById(agreement.value.scorecard_id) : null
);

const period = computed(() =>
  agreement.value ? getPeriodRefById(agreement.value.performance_period_id) : null
);

const subjectEmployee = computed(() =>
  agreement.value ? getEmployeeRefById(agreement.value.subject_employee_id) : null
);

const supervisorEmployee = computed(() =>
  agreement.value ? getEmployeeRefById(agreement.value.supervisor_employee_id) : null
);

const committee = computed(() =>
  agreement.value ? getCommitteeRefById(agreement.value.committee_id) : null
);

const formTemplate = computed(() =>
  agreement.value ? getFormTemplateRefById(agreement.value.performance_form_template_id) : null
);

const amendedFrom = computed(() =>
  agreement.value?.amended_from_id
    ? performanceAgreementsStore.value.find((a) => a.id === agreement.value?.amended_from_id) ||
      null
    : null
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Performance Agreements', to: '/pms/agreements' },
  { label: agreement.value ? agreement.value.code : 'Performance Agreement' }
]);

// Agreed Scorecard Snapshot Rows
interface SnapshotRow {
  rowKey: string;
  objectiveCode: string;
  objectiveName: string;
  objectiveWeight: number;
  measure: ScorecardMeasureRecord | null;
}

const snapshotRows = computed<SnapshotRow[]>(() => {
  if (!scorecard.value) return [];
  const objs = getScorecardObjectives(scorecard.value.id);
  const measures = getScorecardMeasures(scorecard.value.id);
  const rows: SnapshotRow[] = [];

  for (const obj of objs) {
    const placed = measures
      .filter((m) => m.scorecard_objective_id === obj.id)
      .sort((a, b) => a.order - b.order);
    if (placed.length === 0) {
      rows.push({
        rowKey: `obj-${obj.id}`,
        objectiveCode: obj.code,
        objectiveName: obj.name,
        objectiveWeight: obj.weight_percent,
        measure: null
      });
    } else {
      for (const m of placed) {
        rows.push({
          rowKey: `obj-${obj.id}-m-${m.id}`,
          objectiveCode: obj.code,
          objectiveName: obj.name,
          objectiveWeight: obj.weight_percent,
          measure: m
        });
      }
    }
  }
  return rows;
});

/** What each side promises, with the formatting people typed. */
const commitments = computed(() => [
  { key: 'approach', label: 'Implementation Approach', html: safeRichHtml(agreement.value?.implementation_approach) },
  { key: 'support', label: 'Support Commitments', html: safeRichHtml(agreement.value?.support_commitments) }
]);

/** The two people, in signing order, with when each one signed. */
const parties = computed(() => {
  const a = agreement.value;
  if (!a) return [];
  return [
    { key: 'subject', role: 'Employee', person: subjectEmployee.value, signedAt: a.subject_signed_at, declinedAt: a.declined_at },
    {
      key: 'supervisor',
      role: committee.value ? `For the ${committee.value.name}` : 'Supervisor',
      person: supervisorEmployee.value,
      signedAt: a.supervisor_signed_at,
      declinedAt: null
    }
  ];
});

const signerName = computed(() =>
  agreement.value ? getEmployeeRefById(nextSignerId(agreement.value))?.name ?? '' : ''
);
const isLate = computed(() => Boolean(agreement.value && isAgreementLate(agreement.value)));
const replacement = computed(() => (agreement.value ? replacementOf(agreement.value) : null));
const newOfferBlocker = computed(() => (agreement.value ? replaceBlocker(agreement.value) : ''));

const canAttach = computed(() => {
  const a = agreement.value;
  return Boolean(a && [a.subject_employee_id, a.supervisor_employee_id].includes(SIGNED_IN_EMPLOYEE_ID));
});

// ─── Top Bar Lifecycle & Secondary Menu (Zero Floating CRUD Buttons) ─────────

const isActiveRecord = computed(
  () => Boolean(agreement.value && agreement.value.state === 'active')
);

const moreMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!agreement.value) return [];
  const items: DropdownMenuItem[] = [];
  const a = agreement.value;
  if (isActiveRecord.value && a.agreement_state === 'draft') {
    items.push({ key: 'edit', label: 'Edit', icon: Edit2, onClick: () => router.push(`/pms/agreements/${a.id}/edit`) });
  }
  if (!newOfferBlocker.value) {
    items.push({
      key: 'amend',
      label: a.agreement_state === 'declined' ? 'Create Offer' : 'Amend',
      icon: CopyPlus,
      onClick: createNewVersion
    });
  }
  items.push({
    key: 'print',
    label: 'Print Agreement',
    icon: Printer,
    onClick: () => window.print()
  });
  if (canVoid(a)) {
    items.push({ key: 'div-void', divider: true }, { key: 'void', label: 'Void', icon: Ban, tone: 'danger', onClick: askToVoid });
  }
  return items;
});

function createNewVersion() {
  router.push(`/pms/agreements/create?amendId=${agreement.value?.id}`);
}

const { openStatusModal } = useStatusTransitionModal();

function askToVoid() {
  const a = agreement.value;
  if (!a) return;
  openStatusModal({
    entityType: 'Performance Agreement',
    entityName: a.code,
    current: a.agreement_state,
    options: [{ value: 'void', label: 'Void', color: 'error', requiresReason: true, reasonLabel: 'Reason' }],
    chosen: 'void',
    onApply: (_next, reason) => {
      if (voidAgreement(a, reason)) toast.success(`${a.code} voided.`);
    }
  });
}

function issueForSignature() {
  const a = agreement.value;
  if (!a) return;
  const problem = sendDraft(a);
  if (problem) {
    toast.warning(problem);
    router.push(`/pms/agreements/${a.id}/edit`);
    return;
  }
  toast.success(`${a.code} sent to ${subjectEmployee.value?.name ?? 'the employee'} to sign.`);
}

// ─── Right-Hand Bilateral Signature Rail (<ApprovalWorkflowRail />) ──────────

const isRailCollapsed = ref(false);
const resolution = ref('');
const remark = ref('');
const decisionErrors = reactive({
  resolution: '',
  remark: ''
});

watch(agreementId, () => {
  showVersionCompareModal.value = false;
  resolution.value = '';
  remark.value = '';
  decisionErrors.resolution = '';
  decisionErrors.remark = '';
});

/** Only the person whose turn it is can sign; everyone else sees who the agreement waits for. */
const canDecide = computed(() => Boolean(agreement.value && isMyTurn(agreement.value)));
const isEmployeeTurn = computed(() => agreement.value?.agreement_state === 'awaiting_subject');

const decisionTitle = 'Your Signature';
const decisionDescription = computed(() =>
  isEmployeeTurn.value
    ? 'Read the targets and commitments, then sign or decline. If you decline, say what you cannot accept.'
    : `${subjectEmployee.value?.name ?? 'The employee'} has signed. Your signature completes the agreement.`
);

const resolutionOptions = computed<ApprovalResolutionOption[]>(() => [
  { value: 'sign', label: 'Sign' },
  isEmployeeTurn.value ? { value: 'decline', label: 'Decline' } : { value: 'void', label: 'Void' }
]);

const signatureSteps = computed<ApprovalWorkflowStep[]>(() => {
  if (!agreement.value) return [];
  const a = agreement.value;
  const s = a.agreement_state;

  const issuedDone = s !== 'draft';

  let subjectState: ApprovalWorkflowStep['state'] = 'queued';
  if (a.subject_signed_at) {
    subjectState = 'done';
  } else if (s === 'declined') {
    subjectState = 'error';
  } else if (s === 'awaiting_subject') {
    subjectState = 'active';
  }

  let supervisorState: ApprovalWorkflowStep['state'] = 'queued';
  if (a.supervisor_signed_at) {
    supervisorState = 'done';
  } else if (s === 'void') {
    supervisorState = 'error';
  } else if (s === 'awaiting_supervisor') {
    supervisorState = 'active';
  }

  const person = (e: typeof subjectEmployee.value) => (e ? `${e.name} · ${e.title}` : 'Not chosen yet');

  return [
    {
      id: 'step-issue',
      title: 'Sent to Sign',
      subtitle: a.due_date ? `Due ${formatDisplayDate(a.due_date)}` : 'No due date yet',
      state: issuedDone ? 'done' : 'queued'
    },
    {
      id: 'step-subject',
      title: 'Employee Signs',
      subtitle: person(subjectEmployee.value),
      timestamp: a.subject_signed_at || a.declined_at ? formatDisplayDate(a.subject_signed_at || a.declined_at) : undefined,
      remarks: a.decline_reason || undefined,
      state: subjectState
    },
    {
      id: 'step-supervisor',
      title: 'Supervisor Signs',
      subtitle: person(supervisorEmployee.value),
      timestamp: a.supervisor_signed_at ? formatDisplayDate(a.supervisor_signed_at) : undefined,
      state: supervisorState
    }
  ];
});

const railStatusSummary = computed<ApprovalStatusSummary | null>(() => {
  const a = agreement.value;
  if (!a || canDecide.value) return null;
  switch (a.agreement_state) {
    case 'signed':
      return {
        variant: 'approved',
        sectionTitle: 'Signed',
        sectionDescription: 'Both people have signed. This agreement is in force.',
        sealHeading: 'Agreement in Force',
        sealMeta: `Since ${formatDisplayDate(a.supervisor_signed_at)}`
      };
    case 'amended':
      return {
        variant: 'returned',
        sectionTitle: 'Replaced',
        sectionDescription: 'A newer signed version has taken its place.',
        sealHeading: replacement.value ? `Replaced by ${replacement.value.code}` : 'Replaced'
      };
    case 'declined':
      return {
        variant: 'rejected',
        sectionTitle: 'Declined',
        sectionDescription: replacement.value ? `${replacement.value.code} is the new offer.` : 'It needs a new offer that answers the reason.',
        sealHeading: 'Declined',
        sealMeta: formatDisplayDate(a.declined_at),
        signatoryName: subjectEmployee.value?.name,
        signatoryRole: subjectEmployee.value?.title,
        quote: a.decline_reason || undefined
      };
    case 'void':
      return { variant: 'rejected', sectionTitle: 'Void', sectionDescription: 'This agreement was withdrawn and does not count.', sealHeading: 'Void' };
    case 'draft':
      return { variant: 'waiting', sectionTitle: 'Draft', sectionDescription: 'Submit it to send it to the employee to sign.' };
    default:
      return {
        variant: 'waiting',
        sectionTitle: 'Waiting for a Signature',
        sectionDescription: isEmployeeTurn.value ? 'Only this person can sign or decline.' : 'Only this person can sign now.',
        sealHeading: `Waiting for ${signerName.value}`,
        sealMeta: `Due ${formatDisplayDate(a.due_date)}`
      };
  }
});

function submitSignatureDecision() {
  const a = agreement.value;
  if (!a) return;
  decisionErrors.resolution = resolution.value ? '' : 'Select a decision.';
  const needsReason = ['decline', 'void'].includes(resolution.value) && !remark.value.trim();
  decisionErrors.remark = needsReason
    ? resolution.value === 'decline'
      ? 'Say what you cannot accept and why.'
      : 'Say why you withdraw it.'
    : '';
  if (decisionErrors.resolution || decisionErrors.remark) return;

  if (resolution.value === 'sign' && signAgreement(a)) {
    toast.success(a.agreement_state === 'signed' ? `${a.code} is signed by both people.` : `You signed ${a.code}. It now waits for ${signerName.value}.`);
  } else if (resolution.value === 'decline' && declineAgreement(a, remark.value)) {
    toast.success(`${a.code} declined. ${supervisorEmployee.value?.name ?? 'The supervisor'} will see your reason.`);
  } else if (resolution.value === 'void' && voidAgreement(a, remark.value)) {
    toast.success(`${a.code} voided.`);
  }
  resolution.value = '';
  remark.value = '';
}

// ─── Version Comparison Modal ────────────────────────────────────────────────
const showVersionCompareModal = ref(false);

/** Each term before and now. Only what changed is listed; the rest is named in one line. */
const comparedTerms = computed(() => {
  const now = agreement.value;
  const before = amendedFrom.value;
  if (!now || !before) return [];
  const term = (label: string, read: (a: PerformanceAgreementRecord) => string, rich = false) => ({ label, rich, before: read(before) || '—', now: read(now) || '—' });
  return [
    term('Scorecard', (a) => getScorecardRefById(a.scorecard_id)?.name ?? ''),
    term('Supervisor', (a) => getEmployeeRefById(a.supervisor_employee_id)?.name ?? ''),
    term('Committee', (a) => getCommitteeRefById(a.committee_id)?.name ?? ''),
    term('Due Date', (a) => formatDisplayDate(a.due_date)),
    term('Template', (a) => getFormTemplateRefById(a.performance_form_template_id)?.name ?? ''),
    term('Implementation Approach', (a) => safeRichHtml(a.implementation_approach), true),
    term('Support Commitments', (a) => safeRichHtml(a.support_commitments), true)
  ].map((t) => ({ ...t, changed: t.before !== t.now }));
});
const changedTerms = computed(() => comparedTerms.value.filter((t) => t.changed));
const sameTerms = computed(() => comparedTerms.value.filter((t) => !t.changed).map((t) => t.label).join(', '));

// ─── Canonical Transparent-Canvas Activity Log (Figma 10679:31692) ───────────
const activityFilter = ref<'all' | 'signature' | 'amendment' | 'lifecycle'>('all');

const activityFilterItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'all',
    label: 'All Activity',
    icon: activityFilter.value === 'all' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'all';
    }
  },
  {
    key: 'signature',
    label: 'Signatures & Declines',
    icon: activityFilter.value === 'signature' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'signature';
    }
  },
  {
    key: 'amendment',
    label: 'Amendments & New Offers',
    icon: activityFilter.value === 'amendment' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'amendment';
    }
  },
  {
    key: 'lifecycle',
    label: 'Issuance & Lifecycle',
    icon: activityFilter.value === 'lifecycle' ? Check : undefined,
    onClick: () => {
      activityFilter.value = 'lifecycle';
    }
  }
]);

const activityMoreItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'copy-log',
    label: 'Copy Activity Log',
    icon: Copy,
    onClick: () => {
      const summary = filteredActivityLogs.value
        .map((e) => `${e.actor} ${e.action} — ${formatDisplayDate(e.changed_at)}`)
        .join('\n');
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(summary).catch(() => {});
      }
      toast.info('Activity log copied to clipboard.');
    }
  }
]);

const filteredActivityLogs = computed(() => {
  if (!agreement.value) return [];
  if (activityFilter.value === 'all') return agreement.value.logs;
  return agreement.value.logs.filter((e) => e.category === activityFilter.value);
});
</script>

<template>
  <div v-if="agreement" class="detail-page">
    <!-- Transparent Top Breadcrumb Bar with Sealed Single Status Badge -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="getAgreementStateColor(agreement.agreement_state)" size="sm">
            {{ getAgreementStateLabel(agreement.agreement_state) }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div class="top-actions">
        <BaseDropdownMenu :items="moreMenuItems" align="right" minWidth="208px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="More actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>

        <AppButton
          v-if="isActiveRecord && agreement.agreement_state === 'draft'"
          variant="primary"
          size="md"
          @click="issueForSignature"
        >
          <template #icon-left><Send :size="14" /></template>
          Submit
        </AppButton>
      </div>
    </div>

    <!-- ARCHETYPE 1 TWO-COLUMN SPLIT WORKFLOW GRID -->
    <div class="detail-layout" :class="{ 'rail-collapsed': isRailCollapsed }">
      <!-- LEFT DOSSIER COLUMN -->
      <div class="dossier-column">
        <!-- CARD 1: Compact Hero Contract Card -->
        <section class="detail-card">
          <div class="hero-top">
            <BaseAvatar
              :src="subjectEmployee?.avatar"
              :name="subjectEmployee?.name || agreement.code"
              size="lg"
              bordered
            />
            <div class="hero-block">
              <div class="hero-title-row">
                <h1 class="hero-title">{{ resolveAgreementDisplayTitle(agreement) }}</h1>
              </div>
              <div class="hero-meta-row">
                <span class="tabular-nums">{{ agreement.code }}</span>
                <span class="tabular-nums">v{{ agreement.version }}</span>
                <span v-if="scorecard">
                  Scorecard:
                  <router-link :to="`/pms/scorecards/${scorecard.id}`" class="inline-entity-link">
                    {{ scorecard.code }}
                  </router-link>
                </span>
                <span v-if="period">
                  Period:
                  <router-link :to="`/pms/periods/${period.id}`" class="inline-entity-link">
                    {{ period.code }}
                  </router-link>
                </span>
              </div>
            </div>
          </div>

          <BaseAlert
            v-if="isLate"
            type="subtle"
            status="warning"
            title="Signature Late"
            :description="`It was due on ${formatDisplayDate(agreement.due_date)}${signerName ? ` and still waits for ${signerName}` : ' and is still a draft'}.`"
          />

          <BaseAlert
            v-if="agreement.agreement_state === 'declined'"
            type="subtle"
            :status="replacement ? 'info' : 'error'"
            :title="replacement ? 'New Offer Made' : 'Offer Declined'"
            :description="agreement.decline_reason || ''"
          >
            <template #button>
              <AppButton
                v-if="replacement"
                variant="secondary-gray"
                size="md"
                @click="router.push(`/pms/agreements/${replacement.id}`)"
              >
                Open New Offer
                <template #icon-right><ExternalLink :size="14" /></template>
              </AppButton>
              <BaseTooltip v-else :text="newOfferBlocker" :disabled="!newOfferBlocker">
                <AppButton variant="secondary-gray" size="md" :disabled="Boolean(newOfferBlocker)" @click="createNewVersion">
                  <template #icon-left><CopyPlus :size="14" /></template>
                  Create Offer
                </AppButton>
              </BaseTooltip>
            </template>
          </BaseAlert>

          <BaseAlert
            v-if="amendedFrom"
            type="subtle"
            status="info"
            :title="`Version ${agreement.version}, After ${amendedFrom.code}`"
            :description="amendedFrom.decline_reason ? `The last offer was declined: ${amendedFrom.decline_reason}` : 'It replaces the signed agreement once both people sign.'"
          >
            <template #button>
              <AppButton variant="secondary-gray" size="md" @click="showVersionCompareModal = true">
                Compare Versions
                <template #icon-right><ExternalLink :size="14" /></template>
              </AppButton>
            </template>
          </BaseAlert>

          <div class="party-grid">
            <div v-for="party in parties" :key="party.key" class="party-box">
              <BaseAvatar :src="party.person?.avatar" :name="party.person?.name || '?'" size="md" />
              <div class="cell-stack">
                <span class="kv-label">{{ party.role }}</span>
                <span class="cell-primary">{{ party.person?.name || 'Not chosen yet' }}</span>
                <span class="kv-label">{{ party.person?.title }}</span>
                <span class="party-sign" :class="{ 'is-signed': party.signedAt, 'is-declined': !party.signedAt && party.declinedAt }">
                  {{
                    party.signedAt
                      ? `Signed ${formatDisplayDate(party.signedAt)}`
                      : party.declinedAt
                        ? `Declined ${formatDisplayDate(party.declinedAt)}`
                        : 'Not signed yet'
                  }}
                </span>
              </div>
            </div>
          </div>
        </section>

        <!-- CARD 2: Flush Agreed Targets Snapshot Table -->
        <section class="detail-card flush-table-card">
          <div class="table-card-header">
            <h2 class="section-title">Agreed Targets</h2>
            <span class="table-count-note tabular-nums">
              {{ scorecard ? `${scorecard.code} · ${snapshotRows.length} measures` : '0 measures' }}
            </span>
          </div>

          <div class="table-scroll-x">
            <table class="erp-table">
              <thead>
                <tr>
                  <th class="th-lead">Objective</th>
                  <th>Measure</th>
                  <th>Target</th>
                  <th>Weight</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="snapshotRows.length === 0">
                  <td colspan="4" class="empty-table-cell">
                    No objectives or placed measures found on the linked scorecard.
                  </td>
                </tr>
                <tr
                  v-for="row in snapshotRows"
                  :key="row.rowKey"
                  class="clickable-row"
                  @click="scorecard && router.push(`/pms/scorecards/${scorecard.id}`)"
                >
                  <td class="td-lead">
                    <div class="cell-stack">
                      <span class="cell-primary">{{ row.objectiveName }}</span>
                      <span class="cell-sub tabular-nums">
                        {{ row.objectiveCode }} · {{ row.objectiveWeight }}%
                      </span>
                    </div>
                  </td>
                  <td>
                    <span v-if="row.measure" class="cell-primary">{{ row.measure.name }}</span>
                    <span v-else class="cell-muted">No placed measure</span>
                  </td>
                  <td class="cell-nowrap tabular-nums">
                    {{ row.measure ? formatMeasureTargetSummary(row.measure) : '—' }}
                  </td>
                  <td class="cell-nowrap tabular-nums">
                    {{ row.measure ? `${row.measure.weight_percent}%` : '—' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section class="detail-card">
          <h2 class="section-title">Commitments</h2>
          <div class="commitments-stack">
            <div v-for="item in commitments" :key="item.key" class="commitment-box">
              <span class="kv-label">{{ item.label }}</span>
              <!-- eslint-disable-next-line vue/no-v-html -- cleaned by safeRichHtml -->
              <div v-if="item.html" class="commitment-text" v-html="item.html" />
              <p v-else class="commitment-text is-empty">Nothing written</p>
            </div>
          </div>
          <!-- A paper copy is optional: the signatures above are what counts -->
          <BaseTooltip
            v-if="['signed', 'amended'].includes(agreement.agreement_state)"
            block
            text="Only the employee or the supervisor can attach a copy."
            :disabled="canAttach"
          >
            <FormFileUpload
              v-model="agreement.documents"
              label="Signed Copy"
              :disabled="!canAttach"
              :uploaded-by="getEmployeeRefById(SIGNED_IN_EMPLOYEE_ID)?.name"
            />
          </BaseTooltip>
        </section>

        <!-- CARD 4: Collapsed Details -->
        <BaseCollapsible
          title="Details"
          :default-open="false"
          radius="md"
        >
          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Entity</span>
              <span class="kv-value">{{ getEntityById(agreement.entity_id)?.name || '—' }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Template</span>
              <span class="kv-value">
                {{ formTemplate ? `${formTemplate.name} (${formTemplate.code})` : 'Standard' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Version</span>
              <span class="kv-value tabular-nums">v{{ agreement.version }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Replaces</span>
              <span class="kv-value tabular-nums">
                <router-link
                  v-if="amendedFrom"
                  :to="`/pms/agreements/${amendedFrom.id}`"
                  class="inline-entity-link"
                >
                  {{ amendedFrom.code }}
                </router-link>
                <template v-else>Original</template>
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Due Date</span>
              <span class="kv-value">{{ formatDisplayDate(agreement.due_date) }}</span>
            </div>
            <div v-if="committee" class="kv-item">
              <span class="kv-label">Committee</span>
              <span class="kv-value">{{ committee.name }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Scorecard Status</span>
              <span class="kv-value">
                {{ scorecard ? getScorecardStateLabel(scorecard.scorecard_state) : '—' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">State</span>
              <span class="kv-value">{{ agreement.state === 'active' ? 'Active' : 'Inactive' }}</span>
            </div>
          </div>
        </BaseCollapsible>

        <!-- CANONICAL TRANSPARENT-CANVAS ACTIVITY LOG (Figma 10679:31692) -->
        <section class="activity-section">
          <div class="activity-header">
            <h2 class="activity-title">Activity Log</h2>
            <div class="activity-actions">
              <BaseDropdownMenu :items="activityFilterItems" align="right" minWidth="196px">
                <template #trigger="{ toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="md"
                    :iconOnly="true"
                    aria-label="Filter activity log"
                    @click="toggle"
                  >
                    <Filter :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
              <BaseDropdownMenu :items="activityMoreItems" align="right" minWidth="196px">
                <template #trigger="{ toggle }">
                  <AppButton
                    variant="secondary-gray"
                    size="md"
                    :iconOnly="true"
                    aria-label="Activity log options"
                    @click="toggle"
                  >
                    <MoreVertical :size="16" />
                  </AppButton>
                </template>
              </BaseDropdownMenu>
            </div>
          </div>

          <div v-if="filteredActivityLogs.length === 0" class="activity-empty">
            No activity entries match the selected filter.
          </div>
          <div v-else class="activity-timeline">
            <div
              v-for="(entry, idx) in filteredActivityLogs"
              :key="entry.id"
              class="activity-row"
            >
              <div class="activity-track">
                <span
                  class="activity-dot"
                  :class="{ 'activity-dot--current': idx === 0 }"
                ></span>
                <span
                  v-if="idx < filteredActivityLogs.length - 1"
                  class="activity-connector"
                ></span>
              </div>
              <p class="activity-text">
                {{ entry.actor }} {{ entry.action }} — {{ formatDisplayDate(entry.changed_at) }}
              </p>
            </div>
          </div>
        </section>
      </div>

      <!-- RIGHT BILATERAL SIGNATURE WORKFLOW RAIL -->
      <ApprovalWorkflowRail
        v-model:collapsed="isRailCollapsed"
        v-model:resolution="resolution"
        v-model:remark="remark"
        :canDecide="canDecide"
        :decisionTitle="decisionTitle"
        :decisionDescription="decisionDescription"
        :resolutionOptions="resolutionOptions"
        resolutionPlaceholder="Select Decision"
        :destructiveResolutions="['decline', 'void']"
        :resolutionError="decisionErrors.resolution"
        :remarkError="decisionErrors.remark"
        :statusSummary="railStatusSummary"
        stepsTitle="Signature Steps"
        stepsSubtitle="The employee signs first, then the supervisor."
        :steps="signatureSteps"
        @submit="submitSignatureDecision"
      />
    </div>

    <!-- CANONICAL SIDE-BY-SIDE VERSION COMPARISON MODAL (Figma 10716:32900) -->
    <QuickCreateModal
      v-if="amendedFrom"
      v-model:show="showVersionCompareModal"
      title="Version Comparison"
      save-label="Close"
      :show-expand-button="false"
      width="lg"
      @save="showVersionCompareModal = false"
      @cancel="showVersionCompareModal = false"
    >
      <div class="comparison-stack">
        <p v-if="changedTerms.length === 0" class="compare-same">Nothing changed between the two versions.</p>
        <div v-else class="table-scroll-x">
          <table class="erp-table compare-table">
            <thead>
              <tr>
                <th>What Changed</th>
                <th>{{ amendedFrom.code }} (v{{ amendedFrom.version }})</th>
                <th>{{ agreement.code }} (v{{ agreement.version }})</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="term in changedTerms" :key="term.label">
                <td class="cell-primary">{{ term.label }}</td>
                <template v-if="term.rich">
                  <!-- eslint-disable-next-line vue/no-v-html -- cleaned by safeRichHtml -->
                  <td><div class="commitment-text" v-html="term.before" /></td>
                  <!-- eslint-disable-next-line vue/no-v-html -- cleaned by safeRichHtml -->
                  <td><div class="commitment-text" v-html="term.now" /></td>
                </template>
                <template v-else>
                  <td>{{ term.before }}</td>
                  <td>{{ term.now }}</td>
                </template>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="changedTerms.length > 0 && sameTerms" class="compare-same">Not changed: {{ sameTerms }}.</p>
      </div>
    </QuickCreateModal>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb
      :items="[{ label: 'Performance Agreements', to: '/pms/agreements' }, { label: 'Not Found' }]"
      :noMargin="true"
    />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="error"
        title="Agreement Not Found"
        description="The requested performance agreement does not exist or was removed."
      />
    </section>
  </div>
</template>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

.detail-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: transparent;
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 324px;
  gap: 24px;
  align-items: start;
}

.detail-layout.rail-collapsed {
  grid-template-columns: minmax(0, 1fr) 68px;
}

.dossier-column {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.detail-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.flush-table-card {
  padding: 0;
  gap: 0;
  overflow: hidden;
}

.table-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 24px 12px;
  flex-wrap: wrap;
}

.table-count-note {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.hero-top {
  display: flex;
  align-items: center;
  gap: 14px;
}

.hero-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.hero-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.hero-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  line-height: 28px;
  color: var(--alias-color-text-secondary, #404040);
}

.hero-meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.inline-entity-link {
  color: var(--alias-color-text-brand-primary, #0b529c);
  font-weight: 600;
  text-decoration: none;
}

.inline-entity-link:hover {
  text-decoration: underline;
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.kv-grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kv-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.kv-value {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
}


.commitments-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.commitment-box {
  padding: 16px;
  border-radius: 12px;
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.commitment-text {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
}

/* The lists and paragraphs people typed keep their shape */
.commitment-text :deep(p) {
  margin: 0 0 6px;
}

.commitment-text :deep(:is(ul, ol)) {
  margin: 4px 0;
  padding-left: 20px;
}

.commitment-text.is-empty {
  color: var(--alias-color-text-tertiary, #737373);
}

.party-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.party-box {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
}

.party-sign {
  margin-top: 6px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.party-sign.is-signed {
  color: var(--alias-color-text-success, #007a55);
}

.party-sign.is-declined {
  color: var(--alias-color-text-error, #c10007);
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table th {
  height: 36px;
  background: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  text-align: left;
  padding: 8px 16px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  white-space: nowrap;
}

.erp-table th.th-lead {
  padding-left: 24px;
}

.erp-table td {
  padding: 12px 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  vertical-align: middle;
  text-align: left;
}

.erp-table td.td-lead {
  padding-left: 24px;
}

.erp-table tbody tr:last-child td {
  border-bottom: none;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.clickable-row:hover {
  background: var(--alias-color-background-primary, #fafafa);
}

.cell-nowrap {
  white-space: nowrap;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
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
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.cell-muted {
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-secondary, #404040);
}

.empty-table-cell {
  padding: 32px 24px !important;
  text-align: center !important;
  color: var(--alias-color-text-tertiary, #737373);
}

/* Canonical Side-by-Side Comparison Cards (Figma 10716:32900) */
.comparison-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.compare-table td {
  vertical-align: top;
}

.compare-same {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

/* Canonical Transparent-Canvas Activity Log (Figma 10679:31692) */
.activity-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 4px;
  background: transparent;
}

.activity-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.activity-title {
  margin: 0;
  font-size: var(--qmt-font-size-lg, 16px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
}

.activity-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.activity-empty {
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

.activity-track {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 12px;
  flex-shrink: 0;
  padding-top: 10px;
}

.activity-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.activity-dot--current {
  background: var(--alias-color-icon-secondary, #404040);
}

.activity-connector {
  width: 1px;
  flex: 1;
  min-height: 20px;
  margin-top: 8px;
  margin-bottom: 8px;
  background: var(--alias-color-border-subtle, #e5e5e5);
}

.activity-text {
  margin: 0;
  padding: 2px 0 18px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}

.activity-row:last-child .activity-text {
  padding-bottom: 0;
}

@media (max-width: 1120px) {
  .detail-layout,
  .detail-layout.rail-collapsed {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 900px) {
  .kv-grid-3,
  .party-grid {
    grid-template-columns: 1fr;
  }
}
</style>
