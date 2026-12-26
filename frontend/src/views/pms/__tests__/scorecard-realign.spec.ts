import { expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { nextTick } from 'vue';
import ScorecardRealignModal from '../ScorecardRealignModal.vue';
import { hasScorecardRealignmentFlag, scorecardMeasuresStore, scorecardsStore } from '../scorecardData';

it('updates the target beside the parent target and clears the flag', async () => {
  const card = scorecardsStore.value.find((s) => s.id === 4)!;
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:rest(.*)*', component: { template: '<div />' } }]
  });
  await router.push('/');
  const wrapper = mount(ScorecardRealignModal, {
    props: { show: true, scorecard: card },
    global: { plugins: [router], stubs: { teleport: true } }
  });
  await nextTick();
  const page = (wrapper.vm.$ as any).setupState;
  expect(page.rows.map((r: any) => [r.measure.id, r.parentTarget])).toEqual([[18, '≤ 5 days']]);

  page.targets[18] = '';
  page.save();
  expect(page.errors[18]).toBe('Your Target is required');
  expect(hasScorecardRealignmentFlag(4)).toBe(true);

  page.targets[18] = 4;
  page.save();
  expect(scorecardMeasuresStore.value.find((m) => m.id === 18)!.target_value).toBe(4);
  expect(hasScorecardRealignmentFlag(4)).toBe(false);
  expect(card.logs[0].action).toContain('from 4.5 to 4');
  expect(wrapper.emitted('update:show')).toEqual([[false]]);
});
