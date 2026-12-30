import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { surveyResponsesStore } from '../performanceSurveyData';
import {
  closeGroup,
  getActiveGroupMembers,
  getGroupChair,
  getGroupMembers,
  getSegmentById,
  reopenGroup,
  segmentsForEntity,
  stakeholderGroupMembersStore,
  stakeholderGroupsStore,
  stakeholderMemberRoleOptions
} from '../stakeholderGroupData';
import StakeholderGroupCreate from '../StakeholderGroupCreate.vue';

const group = (id: number) => stakeholderGroupsStore.value.find((g) => g.id === id)!;
const groups = JSON.stringify(stakeholderGroupsStore.value);
const members = JSON.stringify(stakeholderGroupMembersStore.value);

async function open(path: string) {
  const page = { template: '<div />' };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/new', component: page },
      { path: '/edit/:id', component: page },
      { path: '/:rest(.*)*', component: page }
    ]
  });
  await router.push(path);
  const wrapper = mount(StakeholderGroupCreate as any, { global: { plugins: [router], stubs: { FormEntitySelect: true } }, shallow: true });
  await flushPromises();
  await new Promise((r) => setTimeout(r));
  return wrapper.vm as any;
}

describe('stakeholder groups', () => {
  beforeEach(() => {
    vi.useRealTimers();
    stakeholderGroupsStore.value = JSON.parse(groups);
    stakeholderGroupMembersStore.value = JSON.parse(members);
  });

  it('offers only the roles and segments the schema knows', () => {
    expect(stakeholderMemberRoleOptions.map((o) => o.value)).toEqual(['chair', 'secretary', 'member', 'treasurer', 'observer']);
    stakeholderGroupsStore.value.forEach((g) => {
      if (!g.stakeholder_segment_id) return;
      expect(getSegmentById(g.stakeholder_segment_id)).toBeTruthy();
      expect(segmentsForEntity(g.entity_id).map((s) => s.id)).toContain(g.stakeholder_segment_id);
    });
  });

  it('keeps a group working until a later end date, and opens it again with its members', () => {
    closeGroup(group(1), '2099-01-01');
    expect([group(1).state, getActiveGroupMembers(1).length]).toEqual(['active', 3]);
    closeGroup(group(1), '2026-01-01');
    expect([group(1).state, getActiveGroupMembers(1).length, getGroupChair(1)]).toEqual(['inactive', 0, undefined]);
    reopenGroup(group(1));
    expect([group(1).state, group(1).end_date, getActiveGroupMembers(1).length]).toEqual(['active', null, 3]);
  });

  it('lists every empty required member field and dates outside the group', async () => {
    const vm = await open('/new');
    Object.assign(vm.form, { name: 'Forum', entity_id: '20', group_type: 'board', start_date: '2026-02-01', end_date: '2026-06-01' });
    vm.memberRows.push(
      { id: 0.1, party_id: '', represents: 'Traders', role: '', start_date: '2026-02-01', end_date: '' },
      { id: 0.2, party_id: '9101', represents: '', role: 'chair', start_date: '2026-01-01', end_date: '' },
      { id: 0.3, party_id: '9102', represents: '', role: 'member', start_date: '2026-03-01', end_date: '2026-07-01' }
    );
    await nextTick();
    expect(vm.collectProblems().map((p: any) => p.text)).toEqual([
      'Line 1: fill in Party and Role.',
      'Line 2: starts before the group.',
      'Line 3: ends after the group.'
    ]);
  });

  it('keeps member ids on save and ends, not removes, a member who answered a survey', async () => {
    const vm = await open('/edit/1');
    const answered = surveyResponsesStore.value.map((r) => r.stakeholder_group_member_id);
    const gone = getGroupMembers(1).find((m) => answered.includes(m.id))!;
    const rest = getGroupMembers(1).filter((m) => m.id !== gone.id).map((m) => m.id);
    vm.memberRows = vm.memberRows.filter((r: any) => r.id !== gone.id);
    await nextTick();
    vm.handleSave();
    expect(getActiveGroupMembers(1).map((m) => m.id)).toEqual(rest);
    expect(getGroupMembers(1).find((m) => m.id === gone.id)?.state).toBe('inactive');
  });
});
