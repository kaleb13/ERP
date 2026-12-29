<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  MoreVertical,
  Send,
  CopyPlus,
  Printer,
  Filter,
  Copy,
  Check,
  FileText,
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
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { formatDisplayDate } from '../../utils/dateFormat';
import { getEntityById } from './performancePeriodData';
import {
  getEmployeeRefById,
  getPeriodRefById,
  getScorecardObjectives,
  getScorecardMeasures,
  getScorecardStateLabel,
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
  resolveAgreementDisplayTitle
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

function stripHtml(raw: string | null): string {
  if (!raw) return '—';
  return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || '—';
}

// ─── Top Bar Lifecycle & Secondary Menu (Zero Floating CRUD Buttons) ─────────

const isActiveRecord = computed(
  () => Boolean(agreement.value && agreement.value.state === 'active')
);

const moreMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!agreement.value) return [];
  const items: DropdownMenuItem[] = [];
  if (
    isActiveRecord.value &&
    ['signed', 'declined'].includes(agreement.value.agreement_state)
  ) {
    items.push({
      key: 'amend',
      label: agreement.value.agreement_state === 'declined' ? 'Create Offer' : 'Amend',
      icon: CopyPlus,
      onClick: () => router.push(`/pms/agreements/create?amendId=${agreement.value?.id}`)
    });
  }
  items.push({
    key: 'print',
    label: 'Print Agreement',
    icon: Printer,
    onClick: () => window.print()
  });
  return items;
});

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function issueForSignature() {
  if (!agreement.value) return;
  const stamp = todayIso();
  agreement.value.agreement_state = 'awaiting_subject';
  agreement.value.logs.unshift({
    id: Date.now(),
    category: 'lifecycle',
    actor: supervisorEmployee.value?.name || 'Plan Coordinator',
    action: `issued ${agreement.value.code} for committing subject signature.`,
    changed_at: stamp
  });
  toast.success(`${agreement.value.code} issued for subject signature.`);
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

const canDecide = computed(() => {
  if (!agreement.value || !isActiveRecord.value) return false;
  return (
    agreement.value.agreement_state === 'awaiting_subject' ||
    agreement.value.agreement_state === 'awaiting_supervisor'
  );
});

const decisionTitle = computed(() =>
  agreement.value?.agreement_state === 'awaiting_subject'
    ? 'Subject Signature'
    : 'Counter-Signature'
);

const decisionDescription = computed(() =>
  agreement.value?.agreement_state === 'awaiting_subject'
    ? 'Review the agreed scorecard targets, execution approach, and support commitments before signing or declining.'
    : 'Counter-sign the committed performance contract to finalize bilateral execution.'
);

const resolutionOptions = computed<ApprovalResolutionOption[]>(() => {
  if (!agreement.value) return [];
  if (agreement.value.agreement_state === 'awaiting_subject') {
    return [
      { value: 'sign_subject', label: 'Sign' },
      { value: 'decline', label: 'Decline' }
    ];
  }
  if (agreement.value.agreement_state === 'awaiting_supervisor') {
    return [
      { value: 'sign_supervisor', label: 'Counter-Sign' },
      { value: 'void', label: 'Void' }
    ];
  }
  return [];
});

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

  const counterpartyRole = committee.value
    ? `${committee.value.name} Chair`
    : supervisorEmployee.value?.title || 'Supervisor';

  return [
    {
      id: 'step-issue',
      title: 'Offer Issued',
      subtitle: `${supervisorEmployee.value?.name || 'Plan Coordinator'} · Due ${formatDisplayDate(a.due_date)}`,
      state: issuedDone ? 'done' : 'queued'
    },
    {
      id: 'step-subject',
      title: 'Subject Signature',
      subtitle: subjectEmployee.value
        ? `${subjectEmployee.value.name} · ${subjectEmployee.value.title}`
        : 'Subject',
      timestamp: a.subject_signed_at
        ? formatDisplayDate(a.subject_signed_at)
        : a.declined_at
        ? formatDisplayDate(a.declined_at)
        : undefined,
      remarks: a.decline_reason || undefined,
      state: subjectState
    },
    {
      id: 'step-supervisor',
      title: 'Counter-Signature',
      subtitle: `${supervisorEmployee.value?.name || 'Supervisor'} · ${counterpartyRole}`,
      timestamp: a.supervisor_signed_at
        ? formatDisplayDate(a.supervisor_signed_at)
        : undefined,
      state: supervisorState
    }
  ];
});

const railStatusSummary = computed<ApprovalStatusSummary | null>(() => {
  if (!agreement.value || canDecide.value) return null;
  const a = agreement.value;
  const s = a.agreement_state;

  if (s === 'signed' || s === 'amended') {
    return {
      variant: 'approved',
      sectionTitle: s === 'amended' ? 'Superseded by Amendment' : 'Contract Executed',
      sectionDescription:
        s === 'amended'
          ? 'This signed agreement was superseded by a newer mid-period version.'
          : 'Both committing subject and counter-signing authority have executed this contract.',
      sealHeading: s === 'amended' ? 'Amended Contract' : 'Bilaterally Signed',
      sealMeta: a.supervisor_signed_at
        ? `Counter-signed ${formatDisplayDate(a.supervisor_signed_at)}`
        : undefined,
      signatoryName: supervisorEmployee.value?.name,
      signatoryRole: committee.value
        ? `${committee.value.name} (${supervisorEmployee.value?.title || 'Chair'})`
        : supervisorEmployee.value?.title
    };
  }

  if (s === 'declined') {
    return {
      variant: 'rejected',
      sectionTitle: 'Offer Declined by Subject',
      sectionDescription:
        'A new agreement version must be issued after addressing the decline reason.',
      sealHeading: 'Declined',
      sealMeta: a.declined_at ? `Declined ${formatDisplayDate(a.declined_at)}` : undefined,
      signatoryName: subjectEmployee.value?.name,
      signatoryRole: subjectEmployee.value?.title,
      quote: a.decline_reason || undefined
    };
  }

  if (s === 'void') {
    return {
      variant: 'rejected',
      sectionTitle: 'Agreement Voided',
      sectionDescription: 'This agreement record has been voided and cannot be executed.',
      sealHeading: 'Void'
    };
  }

  return {
    variant: 'waiting',
    sectionTitle: 'Draft Agreement',
    sectionDescription:
      'Click Issue for Signature in the top bar to route this contract to the committing subject.'
  };
});

function submitSignatureDecision() {
  if (!agreement.value) return;
  decisionErrors.resolution = '';
  decisionErrors.remark = '';

  if (!resolution.value) {
    decisionErrors.resolution = 'Select a signature decision.';
    return;
  }
  if (['decline', 'void'].includes(resolution.value) && !remark.value.trim()) {
    decisionErrors.remark =
      resolution.value === 'decline'
        ? 'Provide a decline reason stating what is not accepted and why.'
        : 'Provide a reason for voiding this agreement.';
    return;
  }

  const stamp = todayIso();
  const a = agreement.value;

  if (resolution.value === 'sign_subject') {
    a.subject_signed_at = stamp;
    a.declined_at = null;
    a.decline_reason = null;
    a.agreement_state = 'awaiting_supervisor';
    a.logs.unshift({
      id: Date.now(),
      category: 'signature',
      actor: subjectEmployee.value?.name || 'Committing Subject',
      action: `signed subject commitment on ${a.code}${
        remark.value.trim() ? ` (${remark.value.trim()})` : ''
      }.`,
      changed_at: stamp
    });
    toast.success(`${a.code} signed by subject; now awaiting supervisor counter-signature.`);
  } else if (resolution.value === 'decline') {
    a.declined_at = stamp;
    a.decline_reason = remark.value.trim();
    a.agreement_state = 'declined';
    a.logs.unshift({
      id: Date.now(),
      category: 'signature',
      actor: subjectEmployee.value?.name || 'Committing Subject',
      action: `declined ${a.code} (${remark.value.trim()}).`,
      changed_at: stamp
    });
    toast.warning(`${a.code} declined by subject.`);
  } else if (resolution.value === 'sign_supervisor') {
    a.supervisor_signed_at = stamp;
    a.agreement_state = 'signed';
    if (!a.signed_attachment_name) {
      a.signed_attachment_name = `${a.code}_Signed_Agreement.pdf`;
    }
    if (scorecard.value && scorecard.value.scorecard_state === 'approved') {
      scorecard.value.scorecard_state = 'agreed';
    }
    a.logs.unshift({
      id: Date.now(),
      category: 'signature',
      actor: supervisorEmployee.value?.name || 'Supervisor',
      action: `counter-signed ${a.code} and finalized bilateral performance contract.`,
      changed_at: stamp
    });
    toast.success(`${a.code} counter-signed and finalized.`);
  } else if (resolution.value === 'void') {
    a.agreement_state = 'void';
    a.logs.unshift({
      id: Date.now(),
      category: 'lifecycle',
      actor: supervisorEmployee.value?.name || 'Supervisor',
      action: `voided ${a.code} (${remark.value.trim()}).`,
      changed_at: stamp
    });
    toast.warning(`${a.code} voided.`);
  }

  resolution.value = '';
  remark.value = '';
}

// ─── Version Comparison Modal ────────────────────────────────────────────────
const showVersionCompareModal = ref(false);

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
                <BaseBadge
                  :color="committee ? 'purple' : 'primary'"
                  size="sm"
                >
                  {{ committee ? 'Committee' : 'Supervisor' }}
                </BaseBadge>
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

          <!-- Nested Alert 1: Declined Offer -->
          <BaseAlert
            v-if="agreement.agreement_state === 'declined' && agreement.decline_reason"
            type="subtle"
            status="error"
            title="Offer Declined"
            :description="agreement.decline_reason"
          >
            <template #title-badge>
              <BaseBadge color="error" size="sm">Declined</BaseBadge>
            </template>
            <template #button>
              <AppButton
                variant="secondary-gray"
                size="md"
                @click="router.push(`/pms/agreements/create?amendId=${agreement.id}`)"
              >
                Create Offer
              </AppButton>
            </template>
          </BaseAlert>

          <!-- Nested Alert 2: Amendment / Replacement Lineage -->
          <BaseAlert
            v-if="agreement.amended_from_id && amendedFrom"
            type="subtle"
            status="info"
            :title="`Replacement Agreement (v${agreement.version})`"
            :description="`Supersedes earlier agreement ${amendedFrom.code} (v${amendedFrom.version}).`"
          >
            <template #title-badge>
              <BaseBadge color="blue" size="sm">Amended</BaseBadge>
            </template>
            <template #button>
              <AppButton
                variant="secondary-gray"
                size="md"
                @click="showVersionCompareModal = true"
              >
                Compare Versions
                <template #icon-right><ExternalLink :size="14" /></template>
              </AppButton>
            </template>
          </BaseAlert>

          <div class="kv-grid-3">
            <div class="kv-item">
              <span class="kv-label">Subject</span>
              <span class="kv-value kv-strong">
                {{
                  subjectEmployee
                    ? `${subjectEmployee.name} (${subjectEmployee.title})`
                    : '—'
                }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Supervisor</span>
              <span class="kv-value">
                {{
                  supervisorEmployee
                    ? `${supervisorEmployee.name} (${supervisorEmployee.title})`
                    : '—'
                }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Committee</span>
              <span class="kv-value">
                {{ committee ? `${committee.name} (${committee.code})` : 'None' }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Due Date</span>
              <span class="kv-value kv-strong">{{ formatDisplayDate(agreement.due_date) }}</span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Subject Signed</span>
              <span class="kv-value">
                {{
                  agreement.subject_signed_at
                    ? formatDisplayDate(agreement.subject_signed_at)
                    : 'Pending'
                }}
              </span>
            </div>
            <div class="kv-item">
              <span class="kv-label">Supervisor Signed</span>
              <span class="kv-value">
                {{
                  agreement.supervisor_signed_at
                    ? formatDisplayDate(agreement.supervisor_signed_at)
                    : 'Pending'
                }}
              </span>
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

        <!-- CARD 3: Bilateral Commitments -->
        <section class="detail-card">
          <h2 class="section-title">Commitments</h2>

          <div class="commitments-stack">
            <div class="commitment-box">
              <span class="kv-label">Implementation</span>
              <p class="commitment-text">
                {{ stripHtml(agreement.implementation_approach) }}
              </p>
            </div>

            <div class="commitment-box">
              <span class="kv-label">Support</span>
              <p class="commitment-text">
                {{ stripHtml(agreement.support_commitments) }}
              </p>
            </div>

            <div v-if="agreement.signed_attachment_name" class="attachment-strip">
              <div class="attachment-left">
                <FileText :size="18" class="attachment-icon" />
                <div class="cell-stack">
                  <span class="cell-primary">{{ agreement.signed_attachment_name }}</span>
                  <span class="cell-sub">
                    DocumentAttachment · HR:PerformanceAgreement
                  </span>
                </div>
              </div>
              <BaseBadge color="success" size="sm">Verified Copy</BaseBadge>
            </div>
          </div>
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
        stepsSubtitle="Sequential subject commitment and supervisor counter-signature."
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
        <BaseAlert
          type="subtle"
          status="info"
          title="Amendment Lineage"
          :description="
            amendedFrom.decline_reason
              ? `Prior offer declined: ${amendedFrom.decline_reason}`
              : 'Amended agreement issued after mid-period scorecard update.'
          "
        >
          <template #title-badge>
            <BaseBadge color="blue" size="sm">
              v{{ amendedFrom.version }} → v{{ agreement.version }}
            </BaseBadge>
          </template>
        </BaseAlert>

        <div class="comparison-grid">
          <div class="compare-card compare-card--current">
            <div class="compare-card-head">
              <span class="compare-heading">Prior Offer</span>
              <BaseBadge :color="getAgreementStateColor(amendedFrom.agreement_state)" size="sm">
                {{ getAgreementStateLabel(amendedFrom.agreement_state) }}
              </BaseBadge>
            </div>
            <div class="compare-rows">
              <div class="compare-row">
                <span class="compare-label">Agreement Code</span>
                <span class="compare-val tabular-nums">{{ amendedFrom.code }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Version</span>
                <span class="compare-val tabular-nums">v{{ amendedFrom.version }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Due Date</span>
                <span class="compare-val">{{ formatDisplayDate(amendedFrom.due_date) }}</span>
              </div>
            </div>
          </div>

          <div class="compare-card compare-card--proposed">
            <div class="compare-card-head">
              <span class="compare-heading compare-heading--brand">Current Offer</span>
              <BaseBadge :color="getAgreementStateColor(agreement.agreement_state)" size="sm">
                {{ getAgreementStateLabel(agreement.agreement_state) }}
              </BaseBadge>
            </div>
            <div class="compare-rows">
              <div class="compare-row">
                <span class="compare-label">Agreement Code</span>
                <span class="compare-val compare-val--brand tabular-nums">{{ agreement.code }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Version</span>
                <span class="compare-val compare-val--brand tabular-nums">v{{ agreement.version }}</span>
              </div>
              <div class="compare-row">
                <span class="compare-label">Due Date</span>
                <span class="compare-val compare-val--brand">{{ formatDisplayDate(agreement.due_date) }}</span>
              </div>
            </div>
          </div>
        </div>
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

.kv-strong {
  font-weight: 600;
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

.attachment-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 12px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background: var(--alias-color-background-surface-elevated, #ffffff);
}

.attachment-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.attachment-icon {
  color: var(--alias-color-icon-secondary, #404040);
  flex-shrink: 0;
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

.comparison-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.compare-card {
  border-radius: 12px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.compare-card--current {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.compare-card--proposed {
  background: var(--alias-color-background-brand-blue-surface, #f1f7fe);
  border: 1px solid var(--alias-color-border-brand-subtle, #bddbfa);
}

.compare-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.compare-heading {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.compare-heading--brand {
  color: var(--alias-color-text-brand-primary, #0b529c);
}

.compare-rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.compare-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.compare-label {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.compare-val {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.compare-val--brand {
  color: var(--alias-color-text-brand-primary, #0b529c);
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
  .comparison-grid {
    grid-template-columns: 1fr;
  }
}
</style>
