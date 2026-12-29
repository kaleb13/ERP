import { beforeAll, describe, expect, it } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import ProblemChecklist from '../../../components/common/feedback/ProblemChecklist.vue';
import AppraisalCreate from '../AppraisalCreate.vue';
import EvaluationCriteriaSetDetail from '../EvaluationCriteriaSetDetail.vue';
import PerformanceSurveyCreate from '../PerformanceSurveyCreate.vue';
import ScorecardEvaluationCreate from '../ScorecardEvaluationCreate.vue';
import SpecialCaseCreate from '../SpecialCaseCreate.vue';
import { evaluationCriteriaStore, getSetCriteriaOrdered } from '../evaluationCriteriaSetData';

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

async function open(component: any, path = '/record') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/record/:id?', component },
      { path: '/:rest(.*)*', component: { template: '<div />' } }
    ]
  });
  await router.push(path);
  const wrapper = mount(component, { global: { plugins: [router] } });
  await flushPromises();
  return wrapper;
}

describe('evaluation pages', () => {
  it.each([
    ['appraisal', AppraisalCreate],
    ['survey', PerformanceSurveyCreate],
    ['scorecard evaluation', ScorecardEvaluationCreate],
    ['special case', SpecialCaseCreate]
  ])('lists every problem when saving an empty %s', async (_name, component) => {
    const wrapper = await open(component);
    expect(wrapper.findComponent(ProblemChecklist).exists()).toBe(false);
    await wrapper.findAll('button').find((b) => b.text() === 'Save')!.trigger('click');
    await flushPromises();
    const items = wrapper.findComponent(ProblemChecklist).props('items') as { id: string }[];
    expect(items.length).toBeGreaterThan(1);
    for (const item of items) expect(wrapper.find(`[data-problem="${item.id}"]`).exists(), item.id).toBe(true);
    wrapper.unmount();
  });

  it('shows every sub-criterion on the criteria set page', async () => {
    const setId = evaluationCriteriaStore.value.find((c) => c.parent_id !== null)!.evaluation_criteria_set_id;
    const wrapper = await open(EvaluationCriteriaSetDetail, `/record/${setId}`);
    expect(wrapper.findAll('.hierarchy-lead-cell')).toHaveLength(getSetCriteriaOrdered(setId).length);
    wrapper.unmount();
  });
});
