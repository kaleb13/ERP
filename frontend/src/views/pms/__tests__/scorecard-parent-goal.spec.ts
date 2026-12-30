import { describe, expect, it } from 'vitest';
import { shallowMount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { nextTick } from 'vue';
import ScorecardCreate from '../ScorecardCreate.vue';
import { goalsNotPassedDown, measuresNotFullyShared } from '../measureShares';
import {
  scorecardsStore,
  getScorecardMeasures,
  getScorecardObjectives,
  scorecardMeasureRowsStore,
  scorecardObjectiveLinksStore
} from '../scorecardData';

async function openForm() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/pms/scorecards/:id/edit', component: ScorecardCreate },
      { path: '/:rest(.*)*', component: { template: '<div />' } }
    ]
  });
  await router.push('/pms/scorecards/7/edit');
  const wrapper = shallowMount(ScorecardCreate, { global: { plugins: [router] } });
  await nextTick();
  return (wrapper.vm.$ as any).setupState;
}

const keys = (form: any) => form.objectiveColumns.map((c: { key: string }) => c.key);

describe('links to the parent scorecard', () => {
  it('asks for alignment only once a goal is picked, and clears both with the parent', async () => {
    const form = await openForm();
    form.objectiveTreeRows.forEach((o: any) => (o.parent_goal_id = ''));
    await nextTick();
    expect(keys(form)).toContain('parent_goal_id');
    expect(keys(form)).not.toContain('alignment');
    expect(form.parentGoalOptions.map((o: any) => Number(o.value))).toEqual(
      getScorecardObjectives(1).map((o) => o.id)
    );

    const ids = () => form.collectProblems(false).map((p: { id: string }) => p.id);
    expect(ids()).toContain('objectives-parent-goals');
    const row = form.objectiveTreeRows[0];
    row.parent_goal_id = form.parentGoalOptions[0].value;
    await nextTick();
    expect(keys(form)).toContain('alignment');
    expect(ids()).toContain(`objective-${row.id}-alignment`);

    form.form.parent_id = '';
    await nextTick();
    expect(row.parent_goal_id).toBe('');
    expect(keys(form)).not.toContain('parent_goal_id');
  });

  it('saves the goal, the share and the parent measure, and shows them again', async () => {
    const form = await openForm();
    const row = form.objectiveTreeRows[0];
    const goal = String(getScorecardMeasures(1)[0].scorecard_objective_id);
    Object.assign(row, { parent_goal_id: goal, alignment: 'contributory', contribution_percent: 40 });
    const measure = form.measureRows[0];
    measure.parent_measure_id = String(getScorecardMeasures(1)[0].id);
    await nextTick();
    form.persistScorecard(true);

    const links = scorecardObjectiveLinksStore.value.filter((l) => l.scorecard_objective_id === row.id);
    expect(links).toHaveLength(1);
    expect(links[0]).toMatchObject({
      parent_scorecard_objective_id: Number(goal),
      alignment: 'contributory',
      contribution_percent: 40
    });
    expect(
      scorecardMeasureRowsStore.value.find((m) => m.id === measure.id)!.parent_scorecard_measure_id
    ).toBe(getScorecardMeasures(1)[0].id);

    const again = await openForm();
    expect(again.objectiveTreeRows[0]).toMatchObject({ parent_goal_id: goal, contribution_percent: 40 });
    expect(again.measureRows[0].parent_measure_id).toBe(measure.parent_measure_id);
  });

  it('keeps several parent goals, and moves the next one up when the main one is cleared', async () => {
    const form = await openForm();
    const row = form.objectiveTreeRows[0];
    Object.assign(row, { parent_goal_id: '1', alignment: 'identical' });
    row.other_goals = [
      { id: 1, parent_goal_id: '2', alignment: 'contributory', contribution_percent: 30 },
      { id: 2, parent_goal_id: '3', alignment: '', contribution_percent: '' }
    ];
    await nextTick();
    const ids = () => form.collectProblems(false).map((p: { id: string }) => p.id);
    expect(ids()).toContain(`objective-${row.id}-other-alignment`);
    row.other_goals[1].alignment = 'influencing';
    form.persistScorecard(true);
    const links = () =>
      scorecardObjectiveLinksStore.value
        .filter((l) => l.scorecard_objective_id === row.id)
        .map((l) => [l.parent_scorecard_objective_id, l.alignment, l.contribution_percent]);
    expect(links()).toEqual([[1, 'identical', null], [2, 'contributory', 30], [3, 'influencing', null]]);
    expect(new Set(scorecardObjectiveLinksStore.value.map((l) => l.id)).size).toBe(scorecardObjectiveLinksStore.value.length);

    const again = await openForm();
    const same = again.objectiveTreeRows[0];
    expect(same.other_goals.map((g: any) => g.parent_goal_id)).toEqual(['2', '3']);
    same.parent_goal_id = '';
    await nextTick();
    expect([same.parent_goal_id, same.alignment, same.contribution_percent]).toEqual(['2', 'contributory', 30]);
    expect(same.other_goals.map((g: any) => g.parent_goal_id)).toEqual(['3']);
  });

  it('offers only parent measures with the same unit and direction', async () => {
    const form = await openForm();
    const parents = getScorecardMeasures(1);
    const row = { objective_code: '', parent_measure_id: '', unit: parents[0].unit, polarity: parents[0].polarity, currency_id: '' };
    const offered = form.parentMeasureOptions(row).map((o: any) => parents.find((m) => String(m.id) === o.value)!);
    expect(offered.length).toBeGreaterThan(0);
    expect(offered.length).toBeLessThan(parents.length);
    offered.forEach((m: any) => expect([m.unit, m.polarity]).toEqual([row.unit, row.polarity]));
  });

  it('names goals and targets that did not reach the scorecards below', () => {
    const card = (id: number) => scorecardsStore.value.find((s) => s.id === id)!;
    const goals = (id: number) => goalsNotPassedDown(card(id)).map((o) => o.id);
    // Unit 2: only the licence goal is supported by its employees
    expect(goals(2)).toEqual([5, 6, 8]);
    // Nobody is below an employee
    expect(goals(3)).toEqual([]);
    scorecardsStore.value.filter((s) => s.parent_id === 2).forEach((s) => (s.scorecard_state = 'cancelled'));
    expect(goals(2)).toEqual([5, 6, 7, 8]);
    expect(measuresNotFullyShared(card(2))).toEqual([{ name: 'Verified Licence Files', total: 50 }]);
    // A target that is not divided has nothing left over
    expect(measuresNotFullyShared(card(1))).toEqual([]);
  });
});
