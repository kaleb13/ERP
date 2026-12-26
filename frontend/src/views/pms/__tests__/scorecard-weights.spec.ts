import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { nextTick } from 'vue';
import { absoluteWeight, findWeightGaps, scorecardWeightGaps, scorecardWeightLabel } from '../scorecardWeights';
import {
  formatMeasureTargetSummary,
  scorecardMeasureRowsStore,
  scorecardMeasuresStore,
  scorecardsStore
} from '../scorecardData';
import { measuresStore } from '../d1/measuresData';
import ScorecardDetail from '../ScorecardDetail.vue';

const objectives = [
  { key: 'A', parent: null, name: 'A', weight: 60 },
  { key: 'B', parent: null, name: 'B', weight: 40 }
];

describe('scorecard weights', () => {
  it('totals each group by the framework rule', () => {
    const points = [
      { objective: 'A', weight: 35 },
      { objective: 'A', weight: 25 },
      { objective: 'B', weight: 40 }
    ];
    const total = { on: true, mode: 'share_of_total' as const, total: 100 };
    const parent = { ...total, mode: 'share_of_parent' as const };
    expect(findWeightGaps(total, objectives, points)).toEqual([]);
    expect(findWeightGaps(parent, objectives, points).map((g) => [g.objective, g.total])).toEqual([
      ['A', 60],
      ['B', 40]
    ]);
    expect(findWeightGaps({ ...parent, on: false }, objectives, [])).toEqual([]);
    expect(absoluteWeight(parent, 50, 35, 2)).toBe(17.5);
    expect(absoluteWeight(total, 14.4, 24, 2)).toBe(14.4);
    expect(absoluteWeight({ ...parent, on: false }, '', 100, 4)).toBe(25);
  });

  it('keeps the sample scorecards balanced', () => {
    for (const { id } of scorecardsStore.value) expect([id, scorecardWeightGaps(id)]).toEqual([id, []]);
    expect(scorecardWeightLabel(1)).toBe('100%');
    expect(scorecardWeightLabel(6)).toBe('Equal');
  });

  it('shows the measure currency and never drops required evidence', () => {
    const shown = { ...scorecardMeasuresStore.value[0], unit: 'currency', currency_id: 'USD', target_value: 1500, target_text: null, range_min: null, range_max: null, target_operator: null };
    expect(formatMeasureTargetSummary(shown as any)).toBe('USD 1,500');
    const strict = measuresStore.value.find((m) => m.requires_evidence)!;
    const row = scorecardMeasureRowsStore.value.find((m) => m.measure_id === strict.id)!;
    row.requires_evidence = false;
    expect(scorecardMeasuresStore.value.find((m) => m.id === row.id)!.requires_evidence).toBe(true);
  });

  it('saves the adequacy result the approver picked', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/pms/scorecards/:id', component: ScorecardDetail },
        { path: '/:rest(.*)*', component: { template: '<div />' } }
      ]
    });
    await router.push('/pms/scorecards/4');
    const wrapper = mount(ScorecardDetail, { global: { plugins: [router] } });
    const page = (wrapper.vm.$ as any).setupState;
    const card = scorecardsStore.value.find((s) => s.id === 4)!;
    page.resolution = 'approve';
    await nextTick();
    expect(wrapper.text()).toContain('Plan Adequacy');
    await page.submitDecision();
    expect(card.scorecard_state).toBe('submitted');
    page.adequacy = 'over_capacity';
    await page.submitDecision();
    expect(card.scorecard_state).toBe('submitted');
    page.adequacyNote = 'Two targets need a second examiner.';
    await page.submitDecision();
    expect([card.scorecard_state, card.plan_adequacy, card.adequacy_note]).toEqual([
      'approved',
      'over_capacity',
      'Two targets need a second examiner.'
    ]);
    wrapper.unmount();
  });
});
