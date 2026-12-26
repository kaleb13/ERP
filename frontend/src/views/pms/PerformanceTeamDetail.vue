<script setup lang="ts">
import { computed, reactive, ref, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Users, UserCheck, Target, ClipboardCheck, MoreVertical, ArrowLeftRight, Power, Printer, Filter, Copy, Plus, XCircle, Edit2
} from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAlert from '../../components/common/ui/BaseAlert.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseCollapsible from '../../components/common/ui/BaseCollapsible.vue';
import BaseDropdownMenu, { type DropdownMenuItem } from '../../components/common/overlays/BaseDropdownMenu.vue';
import BaseTabs, { type BaseTabItem } from '../../components/common/navigation/BaseTabs.vue';
import UnderlineTabs from '../../components/common/navigation/UnderlineTabs.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import MetricCard from '../../components/common/ui/MetricCard.vue';
import QuickCreateModal from '../../components/common/overlays/QuickCreateModal.vue';
import { useToast } from '../../composables/useToast';
import { useConfirmDelete } from '../../composables/useConfirmDelete';
import { formatDisplayDate, formatDisplayDateRange, todayIso } from '../../utils/dateFormat';
import {
  scorecardsStore,
  scorecardObjectivesStore,
  getScorecardStateLabel,
  getScorecardStateColor,
  getPeriodRefById
} from './scorecardData';
import { scorecardWeightLabel } from './scorecardWeights';
import {
  performanceReviewsStore,
  getReviewCadenceLabel,
  getReviewLevelLabel,
  getReviewStateLabel,
  getReviewStateColor
} from './performanceReviewData';
import {
  performanceTeamsStore,
  performanceTeamMembersStore,
  pmsOrgUnitsCatalog,
  pmsEmployeesCatalog,
  performanceTeamRoleOptions,
  getTeamTypeLabel,
  getTeamTypeBadgeColor,
  getTeamRoleLabel,
  getTeamRoleBadgeColor,
  getTeamMembers,
  getActiveTeamMembers,
  getTeamLeader,
  getEntityById,
  getOrgUnitRefById,
  getEmployeeRefById,
  findMembershipsToMove,
  endMembershipForMove,
  nextPerformanceTeamMemberId,
  syncPmsTeamsCatalog,
  isCurrentTenure,
  getTeamSizeLimits,
  formatTeamSizeRange,
  describeTeamSizeIssue,
  type PerformanceTeamMemberRecord,
  type PerformanceTeamRole
} from './performanceTeamData';

const route = useRoute();
const router = useRouter();
const { toast } = useToast();
const { confirmDeactivate } = useConfirmDelete();

const teamId = computed(() => Number(route.params.id));
const team = computed(
  () => performanceTeamsStore.value.find((t) => t.id === teamId.value) ?? null
);

type DetailTabId = 'members' | 'scorecards' | 'reviews';
const activeTab = ref<DetailTabId>('members');

const teamMembers = computed(() => (team.value ? getTeamMembers(team.value.id) : []));
const activeMembers = computed(() => (team.value ? getActiveTeamMembers(team.value.id) : []));
type MemberView = 'current' | 'past';
const memberView = ref<MemberView>('current');
const pastMembers = computed(() => teamMembers.value.filter((m) => !isCurrentTenure(m.end_date)));
const currentMembers = computed(() => teamMembers.value.filter((m) => isCurrentTenure(m.end_date)));
const shownMembers = computed(() => (memberView.value === 'current' ? currentMembers.value : pastMembers.value));
const memberViewTabs = computed(() => [
  { id: 'current' as const, label: 'Current', count: currentMembers.value.length },
  { id: 'past' as const, label: 'Past', count: pastMembers.value.length }
]);
const teamLeader = computed(() => (team.value ? getTeamLeader(team.value.id) : undefined));

const linkedScorecards = computed(() =>
  team.value
    ? scorecardsStore.value.filter((s) => s.performance_team_id === team.value?.id)
    : []
);

const linkedReviews = computed(() =>
  team.value
    ? performanceReviewsStore.value.filter((r) => r.performance_team_id === team.value?.id)
    : []
);

const entityRef = computed(() => (team.value ? getEntityById(team.value.entity_id) : undefined));
const unitRef = computed(() =>
  team.value ? getOrgUnitRefById(team.value.organization_unit_id) : undefined
);

const leaderEmployee = computed(() =>
  teamLeader.value ? getEmployeeRefById(teamLeader.value.employee_id) : null
);

const leaderDisplay = computed(() => {
  if (!leaderEmployee.value) return 'Unassigned';
  return leaderEmployee.value.name;
});

const sizeLimits = computed(() =>
  team.value ? getTeamSizeLimits(team.value.entity_id, team.value.team_type) : null
);
const sizeIssue = computed(() =>
  team.value && team.value.state === 'active'
    ? describeTeamSizeIssue(team.value.entity_id, team.value.team_type, activeMembers.value.length)
    : ''
);

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: 'Performance Teams', to: '/pms/teams' },
  { label: team.value ? team.value.code : 'Performance Team' }
]);

const detailTabs = computed<BaseTabItem<DetailTabId>[]>(() => [
  { id: 'members', label: 'Members', icon: Users, count: activeMembers.value.length },
  { id: 'scorecards', label: 'Scorecards', icon: Target, count: linkedScorecards.value.length },
  { id: 'reviews', label: 'Reviews', icon: ClipboardCheck, count: linkedReviews.value.length }
]);

watch(teamId, () => {
  activeTab.value = 'members';
  memberView.value = 'current';
  addMemberModal.open = false;
  relocateModal.open = false;
  closeModal.open = false;
});

// ─── Top-Right Operational Menu ──────────────────────────────────────────────

const moreMenuItems = computed<DropdownMenuItem[]>(() => {
  if (!team.value) return [];
  const items: DropdownMenuItem[] = [
    {
      key: 'edit',
      label: 'Edit Team',
      icon: Edit2,
      onClick: () => router.push(`/pms/teams/${team.value?.id}/edit`)
    },
    {
      key: 'relocate',
      label: 'Relocate Unit',
      icon: ArrowLeftRight,
      onClick: openRelocateModal
    },
    {
      key: 'print',
      label: 'Print Team',
      icon: Printer,
      onClick: () => window.print()
    }
  ];
  if (team.value.state === 'active' && !team.value.end_date) {
    items.push(
      { key: 'div-close', divider: true },
      {
        key: 'close-team',
        label: 'Close Team',
        icon: Power,
        onClick: openCloseTeamModal
      }
    );
  }
  return items;
});

// ─── Relocate Unit Modal (SQL Restructure Rule) ──────────────────────────────

const relocateModal = reactive({
  open: false,
  organization_unit_id: '',
  error: ''
});

const entityUnitOptions = computed(() => {
  if (!team.value) return [];
  return pmsOrgUnitsCatalog
    .filter((u) => u.entity_id === team.value?.entity_id)
    .map((u) => ({ value: String(u.id), label: u.name }));
});

function openRelocateModal() {
  if (!team.value) return;
  relocateModal.organization_unit_id = String(team.value.organization_unit_id);
  relocateModal.error = '';
  relocateModal.open = true;
}

function submitRelocate() {
  if (!team.value) return;
  if (!relocateModal.organization_unit_id) {
    relocateModal.error = 'Unit is required.';
    return;
  }
  const nextUnitId = Number(relocateModal.organization_unit_id);
  if (nextUnitId === team.value.organization_unit_id) {
    relocateModal.open = false;
    return;
  }
  const nextUnit = getOrgUnitRefById(nextUnitId);
  team.value.organization_unit_id = nextUnitId;
  team.value.logs.unshift({
    id: Date.now(),
    category: 'lifecycle',
    actor: 'HR Coordinator',
    action: `relocated ${team.value.name} to ${nextUnit?.name ?? 'updated unit'}.`,
    changed_at: todayIso()
  });
  syncPmsTeamsCatalog();
  relocateModal.open = false;
  toast.success(`Team relocated to ${nextUnit?.name ?? 'new unit'}.`);
}

// ─── Close Team Modal ────────────────────────────────────────────────────────

const closeModal = reactive({
  open: false,
  end_date: '',
  error: ''
});

function openCloseTeamModal() {
  closeModal.end_date = todayIso();
  closeModal.error = '';
  closeModal.open = true;
}

function submitCloseTeam() {
  if (!team.value) return;
  if (!closeModal.end_date) {
    closeModal.error = 'End date is required.';
    return;
  }
  if (closeModal.end_date < team.value.start_date) {
    closeModal.error = 'End date must not precede team start date.';
    return;
  }
  team.value.end_date = closeModal.end_date;
  // A future closing date is scheduled: the team keeps working until then.
  const closesNow = !isCurrentTenure(closeModal.end_date);
  if (closesNow) team.value.state = 'inactive';
  performanceTeamMembersStore.value.forEach((m) => {
    if (
      m.performance_team_id === team.value?.id &&
      (m.end_date === null || m.end_date > closeModal.end_date)
    ) {
      m.end_date = closeModal.end_date;
      m.state = closesNow ? 'inactive' : 'active';
    }
  });
  team.value.logs.unshift({
    id: Date.now(),
    category: 'lifecycle',
    actor: 'HR Coordinator',
    action: `${closesNow ? 'closed' : 'scheduled closing of'} ${team.value.name} effective ${formatDisplayDate(closeModal.end_date)}.`,
    changed_at: todayIso()
  });
  syncPmsTeamsCatalog();
  closeModal.open = false;
  toast.info(
    closesNow
      ? `${team.value.name} closed.`
      : `${team.value.name} will close on ${formatDisplayDate(closeModal.end_date)}.`
  );
}

// ─── Add Member Modal ────────────────────────────────────────────────────────

const addMemberModal = reactive({
  open: false,
  employee_id: '',
  role: 'member' as PerformanceTeamRole | '',
  start_date: '',
  errorEmployee: '',
  errorRole: '',
  errorStart: ''
});

// The Performance Teams table's Add Member action opens the popup straight away
onMounted(() => {
  if (route.query.action !== 'add-member' || team.value?.state !== 'active') return;
  openAddMemberModal();
  router.replace({ path: route.path });
});

/** Latest ended membership of the selected employee, so a rejoin is explained up front. */
const previousMembership = computed(() => {
  const empId = Number(addMemberModal.employee_id);
  if (!empId) return null;
  return (
    teamMembers.value
      .filter((m) => m.employee_id === empId && m.end_date !== null)
      .sort((a, b) => (b.end_date as string).localeCompare(a.end_date as string))[0] ?? null
  );
});
const rejoinHint = computed(() =>
  previousMembership.value
    ? `Was a member until ${formatDisplayDate(previousMembership.value.end_date as string)}. Saving starts a new membership.`
    : ''
);

/** Teams the selected person has to leave before joining this one. */
const pendingMoves = computed(() =>
  team.value
    ? findMembershipsToMove(Number(addMemberModal.employee_id), team.value.team_type, team.value.id)
    : []
);
const moveNotice = computed(() =>
  pendingMoves.value
    .map(({ team: from, member }) => {
      const leaderNote = member.role === 'leader' ? ' That team will have no leader.' : '';
      return `Currently ${getTeamRoleLabel(member.role).toLowerCase()} in ${from.name}. That membership ends on the start date below.${leaderNote}`;
    })
    .join(' ')
);

const eligibleMemberOptions = computed(() => {
  if (!team.value) return [];
  const activeIds = new Set(activeMembers.value.map((m) => m.employee_id));
  return pmsEmployeesCatalog
    .filter((e) => e.entity_id === team.value?.entity_id && !activeIds.has(e.id))
    .map((e) => ({
      value: String(e.id),
      label: e.name,
      description: e.title,
      avatar: e.avatar,
      avatarName: e.name,
      tooltip: e.code
    }));
});

function openAddMemberModal() {
  addMemberModal.employee_id = '';
  addMemberModal.role = 'member';
  addMemberModal.start_date = todayIso();
  addMemberModal.errorEmployee = '';
  addMemberModal.errorRole = '';
  addMemberModal.errorStart = '';
  addMemberModal.open = true;
}

function submitAddMember() {
  if (!team.value) return;
  addMemberModal.errorEmployee = '';
  addMemberModal.errorRole = '';
  addMemberModal.errorStart = '';

  if (!addMemberModal.employee_id) {
    addMemberModal.errorEmployee = 'Employee is required.';
  }
  if (!addMemberModal.role) addMemberModal.errorRole = 'Role is required.';
  if (!addMemberModal.start_date) {
    addMemberModal.errorStart = 'Start date is required.';
  } else if (addMemberModal.start_date < team.value.start_date) {
    addMemberModal.errorStart = `The team started on ${formatDisplayDate(team.value.start_date)}.`;
  } else if (previousMembership.value && addMemberModal.start_date < (previousMembership.value.end_date as string)) {
    addMemberModal.errorStart = 'Start date is before the previous membership ended.';
  } else if (pendingMoves.value.some(({ member }) => addMemberModal.start_date < member.start_date)) {
    addMemberModal.errorStart = 'Start date is before the current membership began.';
  }

  if (addMemberModal.errorEmployee || addMemberModal.errorRole || addMemberModal.errorStart) {
    return;
  }

  const empId = Number(addMemberModal.employee_id);
  const emp = getEmployeeRefById(empId);
  const moves = [...pendingMoves.value];
  for (const { team: from, member } of moves) {
    endMembershipForMove(from, member, addMemberModal.start_date, team.value.name);
  }
  performanceTeamMembersStore.value.push({
    id: nextPerformanceTeamMemberId(),
    entity_id: team.value.entity_id,
    performance_team_id: team.value.id,
    employee_id: empId,
    role: addMemberModal.role as PerformanceTeamRole,
    start_date: addMemberModal.start_date,
    end_date: team.value.end_date,
    state: 'active'
  });

  team.value.logs.unshift({
    id: Date.now(),
    category: 'roster',
    actor: 'HR Coordinator',
    action: `added ${emp?.name ?? 'employee'} as ${getTeamRoleLabel(addMemberModal.role as PerformanceTeamRole)}.`,
    changed_at: todayIso()
  });

  syncPmsTeamsCatalog();
  addMemberModal.open = false;
  memberView.value = 'current';
  toast.success(
    `${moves.length ? 'Moved' : 'Added'} ${emp?.name ?? 'member'} to ${team.value.name}.`
  );
}

function makeLeader(member: PerformanceTeamMemberRecord) {
  if (!team.value || member.role === 'leader' || !isCurrentTenure(member.end_date)) return;
  performanceTeamMembersStore.value.forEach((m) => {
    if (
      m.performance_team_id === team.value?.id &&
      m.role === 'leader' &&
      isCurrentTenure(m.end_date)
    ) {
      m.role = 'member';
    }
  });
  member.role = 'leader';
  const emp = getEmployeeRefById(member.employee_id);
  team.value.logs.unshift({
    id: Date.now(),
    category: 'roster',
    actor: 'HR Coordinator',
    action: `assigned ${emp?.name ?? 'member'} as team leader.`,
    changed_at: todayIso()
  });
  toast.success(`${emp?.name ?? 'Member'} is now team leader.`);
}

async function endMemberTenure(member: PerformanceTeamMemberRecord) {
  if (!team.value || !isCurrentTenure(member.end_date)) return;
  const emp = getEmployeeRefById(member.employee_id);
  const ok = await confirmDeactivate({
    entityType: 'Team Membership',
    entityName: emp?.name ?? `Member #${member.employee_id}`
  });
  if (!ok) return;
  const today = todayIso();
  member.end_date = today;
  member.state = 'inactive';
  team.value.logs.unshift({
    id: Date.now(),
    category: 'roster',
    actor: 'HR Coordinator',
    action: `ended tenure for ${emp?.name ?? 'member'}.`,
    changed_at: today
  });
  toast.info(`Ended tenure for ${emp?.name ?? 'member'}.`);
}

function getMemberActionItems(member: PerformanceTeamMemberRecord): DropdownMenuItem[] {
  if (!isCurrentTenure(member.end_date)) return [];
  const items: DropdownMenuItem[] = [];
  if (member.role !== 'leader') {
    items.push({
      key: 'make-leader',
      label: 'Make Leader',
      icon: UserCheck,
      onClick: () => makeLeader(member)
    });
  }
  items.push(
    ...(items.length > 0 ? [{ key: 'div-end', divider: true }] : []),
    {
      key: 'end-tenure',
      label: 'End Tenure',
      icon: XCircle,
      destructive: true,
      onClick: () => endMemberTenure(member)
    }
  );
  return items;
}

// ─── Transparent-Canvas Activity Log (10679:31692) ────────────────────────────

const activityFilter = ref<'all' | 'roster' | 'lifecycle'>('all');

const activityFilterItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'all',
    label: 'All Activity',
    selected: activityFilter.value === 'all',
    onClick: () => {
      activityFilter.value = 'all';
    }
  },
  {
    key: 'roster',
    label: 'Roster Changes',
    selected: activityFilter.value === 'roster',
    onClick: () => {
      activityFilter.value = 'roster';
    }
  },
  {
    key: 'lifecycle',
    label: 'Lifecycle Events',
    selected: activityFilter.value === 'lifecycle',
    onClick: () => {
      activityFilter.value = 'lifecycle';
    }
  }
]);

const filteredActivityEntries = computed(() => {
  if (!team.value) return [];
  if (activityFilter.value === 'all') return team.value.logs;
  return team.value.logs.filter((l) => l.category === activityFilter.value);
});

const activityMoreItems = computed<DropdownMenuItem[]>(() => [
  {
    key: 'copy-code',
    label: 'Copy Code',
    icon: Copy,
    onClick: () => {
      if (!team.value) return;
      navigator.clipboard?.writeText(team.value.code);
      toast.info(`Copied ${team.value.code}.`);
    }
  },
  {
    key: 'print',
    label: 'Print Team',
    icon: Printer,
    onClick: () => window.print()
  }
]);

function countObjectives(scorecardId: number): number {
  return scorecardObjectivesStore.value.filter((o) => o.scorecard_id === scorecardId).length;
}
</script>

<template>
  <div v-if="team" class="detail-page">
    <!-- Transparent Top Bar -->
    <div class="detail-top-bar">
      <AppBreadcrumb :items="breadcrumbItems" :noMargin="true">
        <template #badge>
          <BaseBadge :color="team.state === 'active' ? 'success' : 'gray'" size="sm">
            {{ team.state === 'active' ? 'Active' : 'Inactive' }}
          </BaseBadge>
        </template>
      </AppBreadcrumb>

      <div class="top-actions">
        <BaseDropdownMenu :items="moreMenuItems" align="right" minWidth="196px">
          <template #trigger="{ toggle }">
            <AppButton
              variant="secondary-gray"
              size="md"
              :iconOnly="true"
              aria-label="Team operational actions"
              @click="toggle"
            >
              <MoreVertical :size="16" />
            </AppButton>
          </template>
        </BaseDropdownMenu>
      </div>
    </div>

    <!-- Card 1: Master Workspace Card -->
    <section class="detail-card master-card">
      <div class="hero-block">
        <div class="hero-title-row">
          <h1 class="hero-title">{{ team.name }}</h1>
          <BaseBadge :color="getTeamTypeBadgeColor(team.team_type)" size="sm" rounded="pill">
            {{ getTeamTypeLabel(team.team_type) }}
          </BaseBadge>
        </div>

        <div class="hero-meta-row">
          <span class="tabular-nums">{{ team.code }}</span>
          <span>{{ unitRef?.name ?? '—' }}</span>
          <span>{{ entityRef?.name ?? '—' }}</span>
          <span>
            {{
              team.end_date
                ? formatDisplayDateRange(team.start_date, team.end_date)
                : `Standing from ${formatDisplayDate(team.start_date)}`
            }}
          </span>
        </div>
      </div>

      <div class="metrics-grid">
        <MetricCard
          label="Active Members"
          :value="activeMembers.length"
          :subtext="sizeLimits ? `Framework allows ${formatTeamSizeRange(sizeLimits)}` : 'Current roster headcount'"
          :icon="Users"
          :show-menu="false"
        />
        <MetricCard
          label="Team Leader"
          :value="leaderDisplay"
          subtext="Designated peer coordinator"
          :icon="UserCheck"
          :show-menu="false"
        />
        <MetricCard
          label="Scorecards"
          :value="linkedScorecards.length"
          subtext="Team-owned plans"
          :icon="Target"
          :show-menu="false"
        />
        <MetricCard
          label="Review Sittings"
          :value="linkedReviews.length"
          subtext="Scheduled & held meetings"
          :icon="ClipboardCheck"
          :show-menu="false"
        />
      </div>

      <div class="master-tabs-wrap">
        <BaseTabs
          v-model="activeTab"
          :tabs="detailTabs"
          size="sm"
        />
      </div>
    </section>

    <!-- Card 2: Active Tab Flush Table Card -->
    <section class="detail-card flush-table-card">
      <template v-if="activeTab === 'members'">
        <div class="table-card-header">
          <h2 class="section-title">Members</h2>
          <AppButton
            v-if="team.state === 'active'"
            variant="primary"
            size="md"
            @click="openAddMemberModal"
          >
            <template #icon-left><Plus :size="15" /></template>
            Add Member
          </AppButton>
        </div>

        <div v-if="sizeIssue" class="card-alert">
          <BaseAlert type="subtle" status="warning" title="Team Size" :description="sizeIssue" />
        </div>

        <div class="member-views">
          <UnderlineTabs v-model="memberView" :tabs="memberViewTabs" size="sm" />
        </div>

        <div class="table-scroll">
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Employee</th>
                <th>Position</th>
                <th>Role</th>
                <th>Joined</th>
                <th>{{ memberView === 'current' ? 'Leaving' : 'Left' }}</th>
                <th v-if="memberView === 'current'" class="th-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="shownMembers.length === 0">
                <td :colspan="memberView === 'current' ? 6 : 5" class="empty-table-cell">
                  {{ memberView === 'current' ? 'No current members.' : 'Nobody has left this team.' }}
                </td>
              </tr>
              <tr v-for="m in shownMembers" :key="m.id">
                <td class="td-lead">
                  <div class="person-cell">
                    <BaseAvatar
                      :src="getEmployeeRefById(m.employee_id)?.avatar"
                      :name="getEmployeeRefById(m.employee_id)?.name ?? `Employee #${m.employee_id}`"
                      size="sm"
                      shape="circle"
                    />
                    <div class="cell-stack">
                      <span class="cell-primary">
                        {{ getEmployeeRefById(m.employee_id)?.name ?? `Employee #${m.employee_id}` }}
                      </span>
                      <span class="cell-sub tabular-nums">
                        {{ getEmployeeRefById(m.employee_id)?.code ?? '' }}
                      </span>
                    </div>
                  </div>
                </td>
                <td>{{ getEmployeeRefById(m.employee_id)?.title ?? '—' }}</td>
                <td>
                  <BaseBadge :color="getTeamRoleBadgeColor(m.role)" size="sm" rounded="pill">
                    {{ getTeamRoleLabel(m.role) }}
                  </BaseBadge>
                </td>
                <td class="cell-nowrap">{{ formatDisplayDate(m.start_date) }}</td>
                <td class="cell-nowrap">
                  {{ m.end_date ? formatDisplayDate(m.end_date) : '—' }}
                </td>
                <td v-if="memberView === 'current'" class="td-actions">
                  <BaseDropdownMenu
                    :items="getMemberActionItems(m)"
                    align="right"
                    minWidth="170px"
                  >
                    <template #trigger="{ toggle }">
                      <button
                        type="button"
                        class="btn-action-dots"
                        aria-label="Member actions"
                        @click.stop="toggle"
                      >
                        <MoreVertical :size="18" />
                      </button>
                    </template>
                  </BaseDropdownMenu>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>

      <template v-else-if="activeTab === 'scorecards'">
        <div class="table-card-header">
          <h2 class="section-title">Scorecards</h2>
        </div>

        <div class="table-scroll">
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Scorecard</th>
                <th>Period</th>
                <th>Objectives</th>
                <th>Total Weight</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="linkedScorecards.length === 0">
                <td colspan="5" class="empty-table-cell">No scorecards linked to this team.</td>
              </tr>
              <tr
                v-for="sc in linkedScorecards"
                :key="sc.id"
                class="clickable-row"
                @click="router.push(`/pms/scorecards/${sc.id}`)"
              >
                <td class="td-lead">
                  <div class="cell-stack">
                    <span class="cell-primary">{{ sc.name }}</span>
                    <span class="cell-sub tabular-nums">{{ sc.code }}</span>
                  </div>
                </td>
                <td>{{ getPeriodRefById(sc.performance_period_id)?.name ?? '—' }}</td>
                <td class="tabular-nums">{{ countObjectives(sc.id) }}</td>
                <td class="tabular-nums">{{ scorecardWeightLabel(sc.id) }}</td>
                <td>
                  <BaseBadge
                    :color="getScorecardStateColor(sc.scorecard_state)"
                    size="sm"
                    rounded="pill"
                  >
                    {{ getScorecardStateLabel(sc.scorecard_state) }}
                  </BaseBadge>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>

      <template v-else>
        <div class="table-card-header">
          <h2 class="section-title">Reviews</h2>
        </div>

        <div class="table-scroll">
          <table class="erp-table">
            <thead>
              <tr>
                <th class="th-lead">Review</th>
                <th>Cadence</th>
                <th>Window</th>
                <th>Scheduled</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="linkedReviews.length === 0">
                <td colspan="5" class="empty-table-cell">No performance reviews linked to this team.</td>
              </tr>
              <tr
                v-for="rv in linkedReviews"
                :key="rv.id"
                class="clickable-row"
                @click="router.push(`/pms/reviews/${rv.id}`)"
              >
                <td class="td-lead">
                  <div class="cell-stack">
                    <span class="cell-primary">{{ rv.code }}</span>
                    <span class="cell-sub">{{ getReviewLevelLabel(rv.review_level) }}</span>
                  </div>
                </td>
                <td>{{ getReviewCadenceLabel(rv.cadence) }}</td>
                <td class="cell-nowrap">{{ formatDisplayDateRange(rv.covers_from, rv.covers_to) }}</td>
                <td class="cell-nowrap">{{ formatDisplayDate(rv.scheduled_at) }}</td>
                <td>
                  <BaseBadge :color="getReviewStateColor(rv.review_state)" size="sm" rounded="pill">
                    {{ getReviewStateLabel(rv.review_state) }}
                  </BaseBadge>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </section>

    <!-- Card 3: Collapsed Details -->
    <BaseCollapsible title="Details" :default-open="false" radius="md">
      <div class="kv-grid-3">
        <div class="kv-item">
          <span class="kv-label">Code</span>
          <span class="kv-value kv-strong tabular-nums">{{ team.code }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Name</span>
          <span class="kv-value">{{ team.name }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Entity</span>
          <span class="kv-value">{{ entityRef?.name ?? '—' }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Organization Unit</span>
          <span class="kv-value">{{ unitRef?.name ?? '—' }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Team Type</span>
          <span class="kv-value">{{ getTeamTypeLabel(team.team_type) }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Leader</span>
          <div class="kv-person">
            <BaseAvatar
              v-if="leaderEmployee"
              :src="leaderEmployee.avatar"
              :name="leaderEmployee.name"
              size="xs"
              shape="circle"
            />
            <span class="kv-value">{{ leaderDisplay }}</span>
          </div>
        </div>
        <div class="kv-item">
          <span class="kv-label">Start Date</span>
          <span class="kv-value">{{ formatDisplayDate(team.start_date) }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">End Date</span>
          <span class="kv-value">{{ team.end_date ? formatDisplayDate(team.end_date) : 'Standing' }}</span>
        </div>
        <div class="kv-item">
          <span class="kv-label">Active Members</span>
          <span class="kv-value tabular-nums">{{ activeMembers.length }}</span>
        </div>
      </div>
    </BaseCollapsible>

    <!-- Transparent-Canvas Activity Log (10679:31692) -->
    <section class="activity-section">
      <div class="activity-header">
        <h2 class="activity-title">Activity Log</h2>
        <div class="activity-actions">
          <BaseDropdownMenu :items="activityFilterItems" align="right" minWidth="180px">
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
          <BaseDropdownMenu :items="activityMoreItems" align="right" minWidth="180px">
            <template #trigger="{ toggle }">
              <AppButton
                variant="secondary-gray"
                size="md"
                :iconOnly="true"
                aria-label="Activity log actions"
                @click="toggle"
              >
                <MoreVertical :size="16" />
              </AppButton>
            </template>
          </BaseDropdownMenu>
        </div>
      </div>

      <div v-if="filteredActivityEntries.length === 0" class="activity-empty">
        No activity entries match the selected filter.
      </div>
      <div v-else class="activity-timeline">
        <div
          v-for="(entry, idx) in filteredActivityEntries"
          :key="entry.id"
          class="activity-row"
        >
          <div class="activity-track">
            <span class="activity-dot" :class="{ 'activity-dot--current': idx === 0 }"></span>
            <span
              v-if="idx < filteredActivityEntries.length - 1"
              class="activity-connector"
            ></span>
          </div>
          <p class="activity-text">
            {{ entry.actor }} {{ entry.action }} — {{ formatDisplayDate(entry.changed_at) }}
          </p>
        </div>
      </div>
    </section>

    <!-- Add Member QuickCreateModal -->
    <QuickCreateModal
      v-model:show="addMemberModal.open"
      title="Add Member"
      save-label="Save"
      :show-expand-button="false"
      width="md"
      @save="submitAddMember"
      @cancel="addMemberModal.open = false"
    >
      <div class="modal-form-stack">
        <FormSelect
          v-model="addMemberModal.employee_id"
          label="Employee"
          placeholder="Select Employee"
          :options="eligibleMemberOptions"
          required
          :error="addMemberModal.errorEmployee"
          :hint="rejoinHint"
          :teleport="true"
          @update:model-value="addMemberModal.errorEmployee = ''"
        />
        <BaseAlert
          v-if="moveNotice"
          type="subtle"
          status="warning"
          title="Move From Another Team"
          :description="moveNotice"
        />
        <div class="modal-grid-2">
          <FormSelect
            v-model="addMemberModal.role"
            label="Role"
            placeholder="Select Role"
            :options="performanceTeamRoleOptions"
            required
            :error="addMemberModal.errorRole"
            :teleport="true"
            @update:model-value="addMemberModal.errorRole = ''"
          />
          <FormInput
            v-model="addMemberModal.start_date"
            type="date"
            label="Start Date"
            required
            :error="addMemberModal.errorStart"
            @update:model-value="addMemberModal.errorStart = ''"
          />
        </div>
      </div>
    </QuickCreateModal>

    <!-- Relocate Unit Modal -->
    <QuickCreateModal
      v-model:show="relocateModal.open"
      title="Relocate Unit"
      save-label="Save"
      :show-expand-button="false"
      width="sm"
      @save="submitRelocate"
      @cancel="relocateModal.open = false"
    >
      <div class="modal-form-stack">
        <FormSelect
          v-model="relocateModal.organization_unit_id"
          label="Unit"
          placeholder="Select Unit"
          :options="entityUnitOptions"
          required
          :error="relocateModal.error"
          :teleport="true"
          @update:model-value="relocateModal.error = ''"
        />
      </div>
    </QuickCreateModal>

    <!-- Close Team Modal -->
    <QuickCreateModal
      v-model:show="closeModal.open"
      title="Close Team"
      save-label="Submit"
      :show-expand-button="false"
      width="sm"
      @save="submitCloseTeam"
      @cancel="closeModal.open = false"
    >
      <div class="modal-form-stack">
        <FormInput
          v-model="closeModal.end_date"
          type="date"
          label="End Date"
          required
          :error="closeModal.error"
          @update:model-value="closeModal.error = ''"
        />
      </div>
    </QuickCreateModal>
  </div>

  <div v-else class="detail-page">
    <AppBreadcrumb
      :items="[{ label: 'Performance Teams', to: '/pms/teams' }, { label: 'Not Found' }]"
      :noMargin="true"
    />
    <section class="detail-card">
      <BaseAlert
        type="subtle"
        status="error"
        title="Team Not Found"
        description="The requested performance team does not exist or was removed."
      />
    </section>
  </div>
</template>

<style scoped>
.member-views {
  padding: 0 24px;
}

.card-alert {
  padding: 0 24px 16px;
}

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

.detail-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.master-card {
  padding-bottom: 16px;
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
}

.hero-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.master-tabs-wrap {
  width: fit-content;
  max-width: 100%;
}

.person-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.kv-person {
  display: flex;
  align-items: center;
  gap: 8px;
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
  letter-spacing: 0;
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

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 1100px) {
  .metrics-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .metrics-grid {
    grid-template-columns: 1fr;
  }
}

.section-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  line-height: 24px;
  color: var(--alias-color-text-secondary, #404040);
  letter-spacing: 0;
}

.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-family: var(--qmt-font-family-sans);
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

.th-actions,
.td-actions {
  width: 80px;
  text-align: center !important;
  padding-right: 24px !important;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.clickable-row:hover {
  background: var(--alias-color-background-primary, #fafafa);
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

.cell-nowrap {
  white-space: nowrap;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.empty-table-cell {
  padding: 32px 24px !important;
  text-align: left !important;
  color: var(--alias-color-text-tertiary, #737373) !important;
}

.btn-action-dots {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
}

.btn-action-dots:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.btn-action-dots:focus,
.btn-action-dots:focus-visible,
.btn-action-dots:active {
  outline: none;
  box-shadow: none;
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

.modal-form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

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

@media (max-width: 900px) {
  .kv-grid-3,
  .modal-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
