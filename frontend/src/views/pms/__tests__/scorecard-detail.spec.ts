import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { nextTick } from 'vue';
import { getScorecardMeasures, getScorecardObjectives, scorecardsStore } from '../scorecardData';
import { buildObjectiveRows, orderMeasures } from '../scorecardObjectiveTree';
import ScorecardDetail from '../ScorecardDetail.vue';

async function openCard(id: number) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/pms/scorecards/:id', component: ScorecardDetail },
      { path: '/:rest(.*)*', component: { template: '<div />' } }
    ]
  });
  await router.push(`/pms/scorecards/${id}`);
  const wrapper = mount(ScorecardDetail, { global: { plugins: [router] } });
  return { wrapper, page: (wrapper.vm.$ as any).setupState };
}

describe('scorecard detail page', () => {
  it('lists every objective and measure exactly once', () => {
    for (const { id } of scorecardsStore.value) {
      const rows = buildObjectiveRows(getScorecardObjectives(id), new Set());
      const ids = (list: Array<{ id: number }>) => list.map((x) => x.id).sort((a, b) => a - b);
      expect(ids(rows.map((r) => r.objective))).toEqual(ids(getScorecardObjectives(id)));
      expect(ids(orderMeasures(rows, getScorecardMeasures(id)))).toEqual(ids(getScorecardMeasures(id)));
    }
  });

  it('closes and reopens a parent objective', async () => {
    const { wrapper, page } = await openCard(7);
    page.detailTab = 'objectives';
    await nextTick();
    const rows = () => wrapper.findAll('.objectives-table tbody tr').length;
    const before = rows();
    await wrapper.find('.tree-toggle').trigger('click');
    expect(rows()).toBe(before - 2);
    expect(page.showObjectiveDrawer).toBe(false);
    await wrapper.find('.tree-toggle').trigger('click');
    expect(rows()).toBe(before);
    wrapper.unmount();
  });

  it('shows the create form tabs in order, and opens each one on every sample', async () => {
    const order = ['Details', 'Perspectives', 'Objectives', 'Measures', 'Standards'];
    for (const card of scorecardsStore.value) {
      const { wrapper, page } = await openCard(card.id);
      const labels = page.detailTabs.map((t: { label: string }) => t.label);
      expect(labels).toEqual(order.filter((l) => labels.includes(l)));
      expect(labels).toEqual(expect.arrayContaining(['Details', 'Objectives', 'Measures']));
      for (const tab of page.detailTabs) {
        page.detailTab = tab.id;
        await nextTick();
        const words = wrapper.findAll('.section-title, .erp-table th, .kv-label').map((e) => e.text());
        expect(words.join('|')).not.toMatch(/Cascad|Dictionary|Rollup Sources|Bucket|Placed/);
      }
      const objective = getScorecardObjectives(card.id)[0];
      const measure = getScorecardMeasures(card.id)[0];
      if (objective) page.openObjectiveDrawer(objective);
      await nextTick();
      if (measure) page.openMeasureDrawer(measure);
      await nextTick();
      wrapper.unmount();
    }
  }, 30000);
});
