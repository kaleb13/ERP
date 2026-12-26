import { describe, expect, it } from 'vitest';
import { shallowMount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { nextTick } from 'vue';
import ScorecardCreate from '../ScorecardCreate.vue';
import {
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
});
