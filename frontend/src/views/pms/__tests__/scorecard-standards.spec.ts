import { expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { nextTick } from 'vue';
import ScorecardCreate from '../ScorecardCreate.vue';
import { scorecardMeasureStandardsStore } from '../scorecardData';

it('gives each Banded measure its own section with every level listed', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/pms/scorecards/:id/edit', component: ScorecardCreate },
      { path: '/:rest(.*)*', component: { template: '<div />' } }
    ]
  });
  await router.push('/pms/scorecards/7/edit');
  const wrapper = mount(ScorecardCreate, { global: { plugins: [router] } });
  await nextTick();
  const form = (wrapper.vm.$ as any).setupState;
  const levels = form.levelPointOptions.length;
  expect(form.standardSections.map((s: any) => s.title)).toEqual(['Returned Plans']);
  expect(form.standardSections[0].rows).toHaveLength(levels);

  const other = form.measureRows.find((m: any) => m.name === 'Satisfaction Score');
  other.scoring_method = 'banded_level';
  await nextTick();
  form.activeTab = 'standards';
  await nextTick();
  const mine = () => form.standardSections.find((s: any) => s.id === String(other.id));
  expect(form.standardSections).toHaveLength(2);
  expect(mine().rows.map((s: any) => s.level_name)).toEqual(form.levelPointOptions.map((l: any) => l.label));
  expect(form.standardSections.filter((s: any) => s.open)).toHaveLength(1);
  expect(wrapper.findAll('[data-problem^="standards-"]')).toHaveLength(2);
  expect(wrapper.findAll('[data-problem="standards"] tbody tr')).toHaveLength(levels);
  expect(wrapper.find('[data-problem="standards"] tbody input[type="checkbox"]').exists()).toBe(false);
  expect(wrapper.find('[data-problem="standards"]').text()).not.toContain('Add Row');

  // An edit in one section leaves the other alone
  form.setStandards(mine().id, mine().rows.map((s: any, i: number) => (i ? s : { ...s, min_value: 90 })));
  await nextTick();
  expect(mine().status).toBe(`1 of ${levels} filled`);
  expect(form.standardSections).toHaveLength(2);
  const problem = form.collectProblems(false).find((p: any) => p.id === `standards-${other.id}-levels`);
  problem.go();
  await nextTick();
  expect(mine().open).toBe(true);

  // Blank levels and measures that are no longer Banded are not saved
  other.scoring_method = 'capped_linear';
  await nextTick();
  expect(form.standardSections).toHaveLength(1);
  form.persistScorecard(true);
  expect(scorecardMeasureStandardsStore.value.some((s) => s.scorecard_measure_id === other.id)).toBe(false);
  expect(scorecardMeasureStandardsStore.value.filter((s) => s.scorecard_measure_id === 102)).toHaveLength(4);
  wrapper.unmount();
});
