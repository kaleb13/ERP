import { ref } from 'vue';
import type { BadgeColor } from '../../components/common/ui/BaseBadge.vue';
import { pmsEntitiesCatalog, getEntityById } from './performancePeriodData';
import { pmsStakeholderGroupsCatalog, pmsExternalPartiesCatalog } from './performanceReviewData';

// ═════════════════════════════════════════════════════════════════════════════
// HR SECTION 14.7 — STAKEHOLDER GROUPS (`StakeholderGroup` [DIST] & `StakeholderGroupMember` [LINE])
// Authoritative SQL: PMS/Designer 2 - hr_pms-v9.sql (lines 228, 306–307, 1275–1319)
// ═════════════════════════════════════════════════════════════════════════════

export type StakeholderGroupType =
  | 'citizen_wing'
  | 'customer_forum'
  | 'board'
  | 'donor_group'
  | 'supplier_forum'
  | 'community'
  | 'regulator'
  | 'other';

export type StakeholderMemberRole = 'chair' | 'vice_chair' | 'secretary' | 'member';

export interface PmsStakeholderSegmentRef {
  id: number;
  entity_id: number;
  code: string;
  name: string;
  segment_type: string;
}

export interface PmsPartyCatalogItem {
  id: number;
  code: string;
  name: string;
  party_kind: 'Individual' | 'Organization';
  default_represents: string;
}

export interface StakeholderGroupLogEntry {
  id: number;
  category: 'roster' | 'lifecycle';
  actor: string;
  action: string;
  changed_at: string;
}

export interface StakeholderGroupRecord {
  id: number;
  code: string;
  name: string;
  description: string | null;
  entity_id: number;
  group_type: StakeholderGroupType;
  stakeholder_segment_id: number | null;
  start_date: string;
  end_date: string | null;
  state: 'active' | 'inactive';
  logs: StakeholderGroupLogEntry[];
}

export interface StakeholderGroupMemberRecord {
  id: number;
  entity_id: number;
  stakeholder_group_id: number;
  party_id: number;
  represents: string | null;
  role: StakeholderMemberRole;
  start_date: string;
  end_date: string | null;
  state: 'active' | 'inactive';
}

export const stakeholderGroupTypeOptions: Array<{ value: StakeholderGroupType; label: string }> = [
  { value: 'citizen_wing', label: 'Citizen Wing' },
  { value: 'customer_forum', label: 'Customer Forum' },
  { value: 'board', label: 'Advisory Board' },
  { value: 'donor_group', label: 'Donor Consortium' },
  { value: 'supplier_forum', label: 'Supplier Forum' },
  { value: 'community', label: 'Community Group' },
  { value: 'regulator', label: 'Regulator Panel' },
  { value: 'other', label: 'External Body' }
];

export const stakeholderMemberRoleOptions: Array<{ value: StakeholderMemberRole; label: string }> = [
  { value: 'chair', label: 'Chair' },
  { value: 'vice_chair', label: 'Vice Chair' },
  { value: 'secretary', label: 'Secretary' },
  { value: 'member', label: 'Member' }
];

export function getGroupTypeLabel(type: StakeholderGroupType): string {
  switch (type) {
    case 'citizen_wing':
      return 'Citizen Wing';
    case 'customer_forum':
      return 'Customer Forum';
    case 'board':
      return 'Advisory Board';
    case 'donor_group':
      return 'Donor Consortium';
    case 'supplier_forum':
      return 'Supplier Forum';
    case 'community':
      return 'Community Group';
    case 'regulator':
      return 'Regulator Panel';
    case 'other':
      return 'External Body';
  }
}

export function getGroupTypeBadgeColor(type: StakeholderGroupType): BadgeColor {
  switch (type) {
    case 'citizen_wing':
      return 'primary';
    case 'customer_forum':
      return 'blue';
    case 'board':
      return 'indigo';
    case 'donor_group':
      return 'purple';
    case 'supplier_forum':
      return 'warning';
    case 'community':
      return 'success';
    case 'regulator':
      return 'indigo';
    case 'other':
      return 'blue';
  }
}

export function getMemberRoleLabel(role: StakeholderMemberRole): string {
  switch (role) {
    case 'chair':
      return 'Chair';
    case 'vice_chair':
      return 'Vice Chair';
    case 'secretary':
      return 'Secretary';
    case 'member':
      return 'Member';
  }
}

export function getMemberRoleBadgeColor(role: StakeholderMemberRole): BadgeColor {
  switch (role) {
    case 'chair':
      return 'primary';
    case 'vice_chair':
      return 'purple';
    case 'secretary':
      return 'indigo';
    case 'member':
      return 'blue';
  }
}

export const pmsStakeholderSegmentsCatalog: PmsStakeholderSegmentRef[] = [
  {
    id: 1,
    entity_id: 20,
    code: 'SEG-TRADERS',
    name: 'Licensed Traders',
    segment_type: 'beneficiary'
  },
  {
    id: 2,
    entity_id: 20,
    code: 'SEG-CHAMBER',
    name: 'Commercial Chambers',
    segment_type: 'partner'
  },
  {
    id: 3,
    entity_id: 7,
    code: 'SEG-KEY-ACCT',
    name: 'Retail Key Accounts',
    segment_type: 'customer'
  },
  {
    id: 4,
    entity_id: 30,
    code: 'SEG-DONORS',
    name: 'Institutional Donors',
    segment_type: 'donor'
  },
  {
    id: 5,
    entity_id: 30,
    code: 'SEG-WASH-COM',
    name: 'Rural WASH Beneficiaries',
    segment_type: 'community'
  }
];

export const stakeholderPartiesCatalog: PmsPartyCatalogItem[] = [
  {
    id: 9101,
    code: 'PTY-9101',
    name: 'Abebe Tulu',
    party_kind: 'Individual',
    default_represents: 'Merkato Traders Association'
  },
  {
    id: 9102,
    code: 'PTY-9102',
    name: 'Hanna Girma',
    party_kind: 'Individual',
    default_represents: 'Women Entrepreneurs League'
  },
  {
    id: 9103,
    code: 'PTY-9103',
    name: 'Dawit Solomon',
    party_kind: 'Individual',
    default_represents: 'Youth Federation'
  },
  {
    id: 8840,
    code: 'PTY-8840',
    name: 'Sheger Supermarkets PLC',
    party_kind: 'Organization',
    default_represents: 'Sheger Supermarkets PLC'
  },
  {
    id: 9300,
    code: 'PTY-9300',
    name: 'Marta Bekele',
    party_kind: 'Individual',
    default_represents: 'Lead Donor Representative'
  },
  {
    id: 9410,
    code: 'PTY-9410',
    name: 'Addis Chamber Secretariat',
    party_kind: 'Organization',
    default_represents: 'Addis Ababa Chamber'
  },
  {
    id: 9520,
    code: 'PTY-9520',
    name: 'WaterAid Ethiopia',
    party_kind: 'Organization',
    default_represents: 'WASH Implementing Partners'
  }
];

export const stakeholderGroupsStore = ref<StakeholderGroupRecord[]>([
  {
    id: 1,
    code: 'SHG-CW-TRADE',
    name: 'Trade Citizen Wing',
    description:
      '<p>Represents licensed traders, women entrepreneurs, and youth business associations during quarterly bureau service reviews and citizen charter scoring.</p>',
    entity_id: 20,
    group_type: 'citizen_wing',
    stakeholder_segment_id: 1,
    start_date: '2024-07-08',
    end_date: null,
    state: 'active',
    logs: [
      {
        id: 102,
        category: 'roster',
        actor: 'Girma Bekele',
        action: 'confirmed Dawit Solomon as Youth Federation representative on Trade Citizen Wing.',
        changed_at: '2025-07-08'
      },
      {
        id: 101,
        category: 'lifecycle',
        actor: 'Girma Bekele',
        action: 'chartered Trade Citizen Wing under Federal Trade Bureau.',
        changed_at: '2024-07-08'
      }
    ]
  },
  {
    id: 2,
    code: 'SHG-CHAMBER',
    name: 'Chamber Forum',
    description:
      '<p>Joint consultative forum for sectoral commercial chambers evaluating trade licensing turnaround and regulatory clarity.</p>',
    entity_id: 20,
    group_type: 'customer_forum',
    stakeholder_segment_id: 2,
    start_date: '2025-01-01',
    end_date: null,
    state: 'active',
    logs: [
      {
        id: 201,
        category: 'lifecycle',
        actor: 'Girma Bekele',
        action: 'opened Chamber Forum for annual trade service consultations.',
        changed_at: '2025-01-01'
      }
    ]
  },
  {
    id: 3,
    code: 'SHG-KEY-ACC',
    name: 'Key-Account Panel',
    description:
      '<p>Wholesale and supermarket buyers providing quarterly fulfillment reliability ratings for Haleta Retail Division.</p>',
    entity_id: 7,
    group_type: 'customer_forum',
    stakeholder_segment_id: 3,
    start_date: '2026-01-01',
    end_date: null,
    state: 'active',
    logs: [
      {
        id: 301,
        category: 'lifecycle',
        actor: 'Marta Tadesse',
        action: 'established Key-Account Panel under Retail Division.',
        changed_at: '2026-01-01'
      }
    ]
  },
  {
    id: 4,
    code: 'SHG-DONORS',
    name: 'WASH Donor Group',
    description:
      '<p>Institutional donors and partner NGOs reviewing rural water supply milestones and logframe outcome verification.</p>',
    entity_id: 30,
    group_type: 'donor_group',
    stakeholder_segment_id: 4,
    start_date: '2026-01-01',
    end_date: null,
    state: 'active',
    logs: [
      {
        id: 401,
        category: 'lifecycle',
        actor: 'Samuel Getachew',
        action: 'formed WASH Donor Group for semi-annual programme reviews.',
        changed_at: '2026-01-01'
      }
    ]
  },
  {
    id: 5,
    code: 'SHG-WASHCO',
    name: 'Kebele WASH Committees',
    description:
      '<p>Local water committee delegates tracking borehole maintenance uptime across target rural kebeles.</p>',
    entity_id: 30,
    group_type: 'community',
    stakeholder_segment_id: 5,
    start_date: '2026-02-01',
    end_date: null,
    state: 'active',
    logs: [
      {
        id: 501,
        category: 'lifecycle',
        actor: 'Samuel Getachew',
        action: 'registered Kebele WASH Committees for community scorecards.',
        changed_at: '2026-02-01'
      }
    ]
  },
  {
    id: 6,
    code: 'SHG-SUP-FORUM',
    name: 'Retail Supplier Forum',
    description:
      '<p>Seasonal vendor advisory roundtable convened during H1 supply chain stabilization.</p>',
    entity_id: 7,
    group_type: 'supplier_forum',
    stakeholder_segment_id: null,
    start_date: '2025-07-08',
    end_date: '2026-06-30',
    state: 'inactive',
    logs: [
      {
        id: 602,
        category: 'lifecycle',
        actor: 'Rahel Desta',
        action: 'closed Retail Supplier Forum following H1 supplier survey wrap-up.',
        changed_at: '2026-06-30'
      },
      {
        id: 601,
        category: 'lifecycle',
        actor: 'Rahel Desta',
        action: 'convened Retail Supplier Forum.',
        changed_at: '2025-07-08'
      }
    ]
  }
]);

export const stakeholderGroupMembersStore = ref<StakeholderGroupMemberRecord[]>([
  {
    id: 1,
    entity_id: 20,
    stakeholder_group_id: 1,
    party_id: 9101,
    represents: 'Merkato Traders Association',
    role: 'chair',
    start_date: '2024-07-08',
    end_date: null,
    state: 'active'
  },
  {
    id: 2,
    entity_id: 20,
    stakeholder_group_id: 1,
    party_id: 9102,
    represents: 'Women Entrepreneurs League',
    role: 'member',
    start_date: '2024-07-08',
    end_date: null,
    state: 'active'
  },
  {
    id: 3,
    entity_id: 20,
    stakeholder_group_id: 1,
    party_id: 9103,
    represents: 'Youth Federation',
    role: 'member',
    start_date: '2025-07-08',
    end_date: null,
    state: 'active'
  },
  {
    id: 4,
    entity_id: 20,
    stakeholder_group_id: 2,
    party_id: 9410,
    represents: 'Addis Ababa Chamber',
    role: 'chair',
    start_date: '2025-01-01',
    end_date: null,
    state: 'active'
  },
  {
    id: 5,
    entity_id: 7,
    stakeholder_group_id: 3,
    party_id: 8840,
    represents: 'Sheger Supermarkets PLC',
    role: 'chair',
    start_date: '2026-01-01',
    end_date: null,
    state: 'active'
  },
  {
    id: 6,
    entity_id: 30,
    stakeholder_group_id: 4,
    party_id: 9300,
    represents: 'Lead Donor Representative',
    role: 'chair',
    start_date: '2026-01-01',
    end_date: null,
    state: 'active'
  },
  {
    id: 7,
    entity_id: 30,
    stakeholder_group_id: 4,
    party_id: 9520,
    represents: 'WASH Implementing Partners',
    role: 'secretary',
    start_date: '2026-01-01',
    end_date: null,
    state: 'active'
  }
]);

export function syncStakeholderReviewCatalogs() {
  const activeGroups = stakeholderGroupsStore.value
    .filter((g) => g.state === 'active')
    .map((g) => ({
      id: g.id,
      entity_id: g.entity_id,
      code: g.code,
      name: g.name,
      group_type: g.group_type
    }));
  pmsStakeholderGroupsCatalog.splice(0, pmsStakeholderGroupsCatalog.length, ...activeGroups);

  const partyRefs = stakeholderPartiesCatalog.map((p) => {
    const activeMembership = stakeholderGroupMembersStore.value.find(
      (m) => m.party_id === p.id && m.state === 'active' && m.end_date === null
    );
    return {
      id: p.id,
      name: p.name,
      represents: activeMembership?.represents ?? p.default_represents
    };
  });
  pmsExternalPartiesCatalog.splice(0, pmsExternalPartiesCatalog.length, ...partyRefs);
}

syncStakeholderReviewCatalogs();

export function getGroupMembers(groupId: number): StakeholderGroupMemberRecord[] {
  return stakeholderGroupMembersStore.value.filter((m) => m.stakeholder_group_id === groupId);
}

export function getActiveGroupMembers(groupId: number): StakeholderGroupMemberRecord[] {
  return stakeholderGroupMembersStore.value.filter(
    (m) => m.stakeholder_group_id === groupId && m.state === 'active' && m.end_date === null
  );
}

export function getGroupChair(groupId: number): StakeholderGroupMemberRecord | undefined {
  const active = getActiveGroupMembers(groupId);
  return (
    active.find((m) => m.role === 'chair') ??
    getGroupMembers(groupId).find((m) => m.role === 'chair')
  );
}

export function getSegmentById(segmentId: number | null | undefined) {
  if (!segmentId) return undefined;
  return pmsStakeholderSegmentsCatalog.find((s) => s.id === segmentId);
}

export function getPartyById(partyId: number | null | undefined) {
  if (!partyId) return undefined;
  return stakeholderPartiesCatalog.find((p) => p.id === partyId);
}

export function generateStakeholderGroupCode(
  entityId: number,
  groupType: StakeholderGroupType
): string {
  const ent = getEntityById(entityId);
  const entPrefix = ent?.code ?? 'PMS';
  const typeTag =
    groupType === 'citizen_wing'
      ? 'CW'
      : groupType === 'customer_forum'
        ? 'CF'
        : groupType === 'board'
          ? 'BRD'
          : groupType === 'donor_group'
            ? 'DNR'
            : groupType === 'supplier_forum'
              ? 'SUP'
              : groupType === 'community'
                ? 'COM'
                : groupType === 'regulator'
                  ? 'REG'
                  : 'EXT';
  const base = `SHG-${entPrefix}-${typeTag}`;
  const count = stakeholderGroupsStore.value.filter((g) => g.code.startsWith(base)).length;
  return `${base}-${String(count + 1).padStart(2, '0')}`;
}

export function nextStakeholderGroupId(): number {
  return stakeholderGroupsStore.value.reduce((max, g) => Math.max(max, g.id), 0) + 1;
}

export function nextStakeholderGroupMemberId(): number {
  return stakeholderGroupMembersStore.value.reduce((max, m) => Math.max(max, m.id), 0) + 1;
}

export { pmsEntitiesCatalog, getEntityById };
