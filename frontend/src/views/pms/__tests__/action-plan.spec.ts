import { describe, expect, it } from 'vitest';
import { shallowMount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { nextTick } from 'vue';
import {
  activityBucketsFor, activityEvidenceStore, carryOverActivity, changeActivityState, computeActivityCumulativeActual,
  computeActivityProgressPercent, getActivityTargets, getPassedDownActivities, laterScorecards, passActivityDown,
  rollUpActuals, scorecardActivitiesStore, scorecardActivityTargetsStore, scorecardsBelow,
  plannableScorecards
} from '../actionPlanData';
import { scorecardsStore } from '../scorecardData';
import { performancePeriodsStore } from '../performancePeriodData';
import ActionPlanCreate from '../ActionPlanCreate.vue';
import ActionPlanDetail from '../ActionPlanDetail.vue';

const find = (id: number) => scorecardActivitiesStore.value.find((a) => a.id === id)!;

async function open(path: string, component: any) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/pms/action-plans/:id/edit', component },
      { path: '/pms/action-plans/:id', component },
      { path: '/:rest(.*)*', component: { template: '<div />' } }
    ]
  });
  await router.push(path);
  const wrapper = shallowMount(component, { global: { plugins: [router] } });
  await nextTick();
  await nextTick();
  return { wrapper, vm: (wrapper.vm.$ as any).setupState };
}

describe('action plan', () => {
  it('keeps reported results and the owner when an activity is edited', async () => {
    const before = JSON.stringify(getActivityTargets(1));
    const { wrapper, vm } = await open('/pms/action-plans/1/edit', ActionPlanCreate);
    vm.form.name = 'Examine Files';
    // Even a removed row cannot take its result with it
    vm.targetRows = vm.targetRows.slice(0, 1);
    vm.saveActivity();
    expect(find(1).name).toBe('Examine Files');
    expect(JSON.stringify(getActivityTargets(1))).toBe(before);
    expect([find(1).responsible_employee_id, find(1).job_position_id]).toEqual([204, 83]);
    wrapper.unmount();
  });

  it('opens from a scorecard with only that scorecard chosen, and is not saved yet', async () => {
    const card = plannableScorecards()[0];
    const { wrapper, vm } = await open(`/pms/action-plans/create?scorecardId=${card.id}`, ActionPlanCreate);
    expect([vm.form.scorecard_id, vm.form.entity_id]).toEqual([String(card.id), String(card.entity_id)]);
    expect([vm.form.name, vm.form.start_date, vm.form.due_date]).toEqual(['', '', '']);
    expect([vm.assignmentRows.length, vm.targetRows.length, vm.isSaved]).toEqual([0, 0, false]);
    wrapper.unmount();
  });

  it('keeps both the objective and the initiative of an activity', async () => {
    const { wrapper, vm } = await open('/pms/action-plans/6/edit', ActionPlanCreate);
    const objective = vm.objectiveOptions[0].value;
    const initiative = vm.initiativeOptions[0].value;
    Object.assign(vm.form, {
      activity_group: 'initiative',
      scorecard_objective_id: objective,
      strategic_initiative_id: initiative
    });
    vm.saveActivity();
    expect([find(6).scorecard_objective_id, find(6).strategic_initiative_id]).toEqual([Number(objective), Number(initiative)]);
    wrapper.unmount();
  });

  it('offers calculated dates that do not overlap and follows the tracking depth', async () => {
    const { wrapper, vm } = await open('/pms/action-plans/6/edit', ActionPlanCreate);
    vm.targetRows = [{ id: 1, bucket: 'quarter', window: '2026-07-08|2026-10-10', target_value: 1, is_reported: false }];
    const row = { id: 2, bucket: 'month', window: '', target_value: 1, is_reported: false };
    expect(vm.windowOptionsFor(row).every((o: any) => o.value > '2026-10-10')).toBe(true);
    expect(vm.getWindowError({ ...row, window: '2026-08-07|2026-09-05' })).toBe('Overlaps another target');
    expect(activityBucketsFor(3).map((b) => b.value)).not.toContain('year');
    expect(activityBucketsFor(5).map((b) => b.value)).not.toContain('week');
    wrapper.unmount();
  });

  it('counts work once when a quarter and its days are both listed', () => {
    const total = computeActivityCumulativeActual(1);
    const quarter = getActivityTargets(1)[0];
    scorecardActivityTargetsStore.value.push({ ...quarter, id: 900, bucket: 'day', bucket_start: '2026-08-10', bucket_end: '2026-08-10', actual_value: 2 });
    expect(computeActivityCumulativeActual(1)).toBe(total);
    scorecardActivityTargetsStore.value = scorecardActivityTargetsStore.value.filter((t) => t.id !== 900);
  });

  it('reads a lower-is-better target the right way round', () => {
    const act = find(4);
    act.polarity = 'lower_is_better';
    act.target_value = 2;
    expect(computeActivityProgressPercent(act)).toBe(150);
    getActivityTargets(4)[0].actual_value = 4;
    expect(computeActivityProgressPercent(act)).toBe(50);
  });

  it('refuses Done until evidence is attached', () => {
    expect(changeActivityState(find(6), 'done')).toContain('Attach the evidence');
    expect(find(6).activity_state).toBe('planned');
    activityEvidenceStore.value[6] = [{ id: 1, file_name: 'a.pdf', file_size: 1, mime_type: '', uploaded_by: '', uploaded_at: '' }];
    expect(changeActivityState(find(6), 'done')).toBe('');
  });

  it('passes an activity down and adds the results up', () => {
    const act = find(3);
    act.activity_state = 'in_progress';
    scorecardActivityTargetsStore.value.push({ ...getActivityTargets(3)[0], id: 901, bucket: 'quarter', bucket_start: '2026-10-11', bucket_end: '2027-01-07', target_value: 10, actual_value: null, locked_at: null });
    expect(scorecardsBelow(act).map((s) => s.id)).toEqual([3, 4]);
    const copies = [3, 4].map((id) => passActivityDown(act, { scorecard_id: id, scorecard_objective_id: 11, target_value: 22.5 }));
    expect(getPassedDownActivities(3)).toHaveLength(2);
    copies.forEach((c, i) => {
      const [row] = getActivityTargets(c.id);
      expect(row.target_value).toBe(5);
      row.actual_value = i + 3;
      rollUpActuals(c.id);
    });
    expect(scorecardActivityTargetsStore.value.find((t) => t.id === 901)!.actual_value).toBe(7);
  });

  it('carries an unfinished activity to a later scorecard', () => {
    const card = scorecardsStore.value.find((s) => s.id === 3)!;
    expect(laterScorecards(find(2))).toEqual([]);
    scorecardsStore.value.push({ ...card, id: 99, code: 'SC-NEXT', performance_period_id: 3, scorecard_state: 'draft' });
    expect(laterScorecards(find(2)).map((s) => s.id)).toEqual([99]);
    const next = carryOverActivity(find(2), { scorecard_id: 99, scorecard_objective_id: 9, target_value: 300 }, 'Short of staff');
    expect([next.carried_from_activity_id, next.carry_reason, next.activity_state]).toEqual([2, 'Short of staff', 'planned']);
    expect([find(2).activity_state, find(1).activity_state]).toEqual(['carried_over', 'in_progress']);
    scorecardsStore.value = scorecardsStore.value.filter((s) => s.id !== 99);
  });

  it('asks who approved a correction made after closing', async () => {
    const { wrapper, vm } = await open('/pms/action-plans/1', ActionPlanDetail);
    const period = performancePeriodsStore.value.find((p) => p.id === 2)!;
    const before = period.period_state;
    period.period_state = 'closed';
    const [locked] = getActivityTargets(1);
    vm.openBucketModal(locked);
    vm.bucketModal.actual_value = '150';
    vm.bucketModal.correction_reason = 'Counted twice';
    vm.saveBucketProgress();
    expect(vm.bucketModal.errors.approved_by).toBeTruthy();
    vm.bucketModal.approved_by = '202';
    vm.saveBucketProgress();
    expect([locked.actual_value, locked.correction_approved_by_employee_id]).toEqual([150, 202]);
    period.period_state = before;
    wrapper.unmount();
  });
});
